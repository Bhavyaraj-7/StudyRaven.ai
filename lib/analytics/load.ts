import { supabaseAdmin } from "@/lib/supabase-server";
import type { Student, Sub } from "./metrics";

// Supabase's API returns at most 1,000 rows per request (Settings → API →
// Max rows), whatever .limit() asks for. Read in pages so a big table isn't
// silently cut off at 1,000.
const PAGE = 1000;
const MAX_ROWS = 200_000;

/** How each table read went, shown on /admin so a broken read never looks like a zero. */
export interface TableCheck {
  table: string;
  rows: number;
  error: string | null;
}

type Result<T> = PromiseLike<{ data: T[] | null; error: { message?: string; code?: string } | null }>;

function explain(e: { message?: string; code?: string }): string {
  if (e.code === "42P01" || e.code === "PGRST205") return "Table not created yet: run its migration in Supabase.";
  if (e.code === "42703" || e.code === "PGRST204") return "A column is missing: run the latest migrations in Supabase.";
  return (e.message || "Read failed").slice(0, 160);
}

/**
 * Raw rows for the admin pages, read with the service role. Accounts in
 * staff_roles (the team's own and test accounts) are left out of every
 * student number. A table that can't be read comes back empty and is
 * reported in `checks`.
 */
export async function loadAnalytics(sinceIso: string, opts: { names?: boolean } = {}) {
  const admin = supabaseAdmin();
  const checks: TableCheck[] = [];
  const sinceDay = sinceIso.slice(0, 10);

  async function all<T>(table: string, page: (from: number, to: number) => Result<T>): Promise<T[]> {
    const rows: T[] = [];
    let error: string | null = null;
    try {
      for (let from = 0; from < MAX_ROWS; from += PAGE) {
        const { data, error: e } = await page(from, from + PAGE - 1);
        if (e) {
          error = explain(e);
          break;
        }
        rows.push(...(data ?? []));
        if (!data || data.length < PAGE) break;
      }
    } catch (e) {
      error = ((e as Error).message || "Read failed").slice(0, 160);
    }
    checks.push({ table, rows: rows.length, error });
    return rows;
  }

  const profileCols: string = opts.names ? "id, created_at, grade, curriculum, name" : "id, created_at, grade, curriculum";
  type Mock = { user_id: string; taken_at: string; score: number | null; max_score: number | null; subject_id: string | null };
  type Mistake = { user_id: string; marks_lost: number | null; attempts: number | null; won_back_at: string | null; last_attempt_at: string | null };
  const [staff, profiles, acquisition, subs, allMocks, drills, tasks, mistakes, sessions, subjects, views, parents, flags, runs] = await Promise.all([
    all<{ user_id: string }>("staff_roles", (a, b) => admin.from("staff_roles").select("user_id").order("user_id").range(a, b)),
    // Names are read only for the Students page, never for the charts.
    all<{ id: string; created_at: string; grade: number | null; curriculum: string | null; name?: string }>("profiles", (a, b) =>
      admin
        .from("profiles")
        .select(profileCols)
        .order("id")
        .range(a, b) as unknown as Result<{ id: string; created_at: string; grade: number | null; curriculum: string | null; name?: string }>,
    ),
    // Separate read: this column only exists once 20261201_analytics.sql has
    // run, and its absence mustn't blank every student number.
    all<{ id: string; acquisition: Student["acquisition"] }>("profiles.acquisition", (a, b) =>
      admin.from("profiles").select("id, acquisition").not("acquisition", "is", null).order("id").range(a, b),
    ),
    all<Sub>("subscriptions", (a, b) => admin.from("subscriptions").select("user_id, plan, status, billing_cycle, created_at").order("user_id").range(a, b)),
    all<Mock>("mock_tests", (a, b) => admin.from("mock_tests").select("user_id, taken_at, score, max_score, subject_id").order("id").range(a, b)),
    all<{ user_id: string; drill_date: string; created_at: string }>("drills", (a, b) =>
      admin.from("drills").select("user_id, drill_date, created_at").gte("drill_date", sinceDay).order("id").range(a, b),
    ),
    all<{ user_id: string; created_at: string }>("tasks", (a, b) => admin.from("tasks").select("user_id, created_at").gte("created_at", sinceIso).order("id").range(a, b)),
    all<Mistake>("mistakes", (a, b) => admin.from("mistakes").select("user_id, marks_lost, attempts, won_back_at, last_attempt_at").order("id").range(a, b)),
    all<{ user_id: string; minutes: number; ended_at: string }>("study_sessions", (a, b) =>
      admin.from("study_sessions").select("user_id, minutes, ended_at").gte("ended_at", sinceIso).order("id").range(a, b),
    ),
    all<{ id: string; name: string }>("subjects", (a, b) => admin.from("subjects").select("id, name").order("id").range(a, b)),
    all<{ day: string; path: string; source: string; views: number }>("page_views_daily", (a, b) =>
      admin.from("page_views_daily").select("day, path, source, views").gte("day", sinceDay).order("day").order("path").order("source").range(a, b),
    ),
    all<{ student_id: string; status: string }>("parent_links", (a, b) => admin.from("parent_links").select("student_id, status").order("id").range(a, b)),
    all<{ status: string }>("mark_flags", (a, b) => admin.from("mark_flags").select("status").order("id").range(a, b)),
    all<{ subject_label: string; passed: boolean; published: boolean }>("accuracy_runs", (a, b) =>
      admin.from("accuracy_runs").select("subject_label, passed, published").order("id").range(a, b),
    ),
  ]);

  const team = new Set(staff.map((s) => s.user_id));
  const real = <T,>(rows: T[], id: (r: T) => string) => rows.filter((r) => !team.has(id(r)));
  const acq = new Map(acquisition.map((r) => [r.id, r.acquisition]));
  const students: Student[] = real(profiles, (p) => p.id).map((p) => ({ ...p, acquisition: acq.get(p.id) ?? null }));
  const everMocked = real(allMocks, (m) => m.user_id);
  const ownMistakes = real(mistakes, (m) => m.user_id);
  const since = Date.parse(sinceIso);

  return {
    students,
    subs: real(subs, (s) => s.user_id),
    /** Mocks since the load window starts; everMocked is all time. */
    mocks: everMocked.filter((m) => Date.parse(m.taken_at) >= since),
    everMocked,
    drills: real(drills, (d) => d.user_id),
    tasks: real(tasks, (t) => t.user_id),
    mistakes: ownMistakes,
    retries: ownMistakes.filter((m): m is Mistake & { last_attempt_at: string } => !!m.last_attempt_at && Date.parse(m.last_attempt_at) >= since),
    wonBack: ownMistakes.filter((m) => m.won_back_at),
    sessions: real(sessions, (s) => s.user_id),
    subjectNames: new Map(subjects.map((s) => [s.id, s.name])),
    views,
    parents: real(parents, (p) => p.student_id),
    flags,
    runs,
    teamExcluded: team.size,
    checks,
  };
}
