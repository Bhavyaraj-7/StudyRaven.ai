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
export async function loadAnalytics(sinceIso: string) {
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

  const [staff, profiles, acquisition, subs, mocks, everMocked, drills, tasks, retries, wonBack, views, parents, flags, runs] = await Promise.all([
    all<{ user_id: string }>("staff_roles", (a, b) => admin.from("staff_roles").select("user_id").order("user_id").range(a, b)),
    all<{ id: string; created_at: string; grade: number | null }>("profiles", (a, b) => admin.from("profiles").select("id, created_at, grade").order("id").range(a, b)),
    // Separate read: this column only exists once 20261201_analytics.sql has
    // run, and its absence mustn't blank every student number.
    all<{ id: string; acquisition: Student["acquisition"] }>("profiles.acquisition", (a, b) =>
      admin.from("profiles").select("id, acquisition").not("acquisition", "is", null).order("id").range(a, b),
    ),
    all<Sub>("subscriptions", (a, b) => admin.from("subscriptions").select("user_id, plan, status, billing_cycle, created_at").order("user_id").range(a, b)),
    all<{ user_id: string; taken_at: string; score: number | null; max_score: number | null }>("mock_tests", (a, b) =>
      admin.from("mock_tests").select("user_id, taken_at, score, max_score").gte("taken_at", sinceIso).order("id").range(a, b),
    ),
    all<{ user_id: string }>("mock_tests (all time)", (a, b) => admin.from("mock_tests").select("user_id").order("id").range(a, b)),
    all<{ user_id: string; drill_date: string }>("drills", (a, b) => admin.from("drills").select("user_id, drill_date").gte("drill_date", sinceDay).order("id").range(a, b)),
    all<{ user_id: string; created_at: string }>("tasks", (a, b) => admin.from("tasks").select("user_id, created_at").gte("created_at", sinceIso).order("id").range(a, b)),
    all<{ user_id: string; last_attempt_at: string }>("mistakes (retries)", (a, b) =>
      admin.from("mistakes").select("user_id, last_attempt_at").gte("last_attempt_at", sinceIso).order("id").range(a, b),
    ),
    all<{ user_id: string; marks_lost: number | null }>("mistakes (won back)", (a, b) =>
      admin.from("mistakes").select("user_id, marks_lost").not("won_back_at", "is", null).order("id").range(a, b),
    ),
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

  return {
    students,
    subs: real(subs, (s) => s.user_id),
    mocks: real(mocks, (m) => m.user_id),
    everMocked: real(everMocked, (m) => m.user_id),
    drills: real(drills, (d) => d.user_id),
    tasks: real(tasks, (t) => t.user_id),
    retries: real(retries, (r) => r.user_id),
    wonBack: real(wonBack, (m) => m.user_id),
    views,
    parents: real(parents, (p) => p.student_id),
    flags,
    runs,
    teamExcluded: team.size,
    checks,
  };
}
