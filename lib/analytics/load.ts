import { supabaseAdmin } from "@/lib/supabase-server";
import type { Student, Sub } from "./metrics";

const ROWS = 50_000;

/** Raw rows for the admin page, read with the service role. Missing tables come back empty. */
export async function loadAnalytics(sinceIso: string) {
  const admin = supabaseAdmin();
  const safe = async <T>(p: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> => {
    try {
      const { data, error } = await p;
      return error ? [] : (data ?? []);
    } catch {
      return [];
    }
  };
  const sinceDay = sinceIso.slice(0, 10);
  const [students, subs, mocks, drills, tasks, views, mistakes, parents, flags, runs] = await Promise.all([
    safe<Student & { acquisition: Student["acquisition"] }>(admin.from("profiles").select("id, created_at, grade, acquisition").limit(ROWS)),
    safe<Sub>(admin.from("subscriptions").select("user_id, plan, status, billing_cycle, created_at").limit(ROWS)),
    safe<{ user_id: string; taken_at: string; score: number | null; max_score: number | null }>(admin.from("mock_tests").select("user_id, taken_at, score, max_score").gte("taken_at", sinceIso).limit(ROWS)),
    safe<{ user_id: string; drill_date: string }>(admin.from("drills").select("user_id, drill_date").gte("drill_date", sinceDay).limit(ROWS)),
    safe<{ user_id: string; created_at: string }>(admin.from("tasks").select("user_id, created_at").gte("created_at", sinceIso).limit(ROWS)),
    safe<{ day: string; path: string; source: string; views: number }>(admin.from("page_views_daily").select("day, path, source, views").gte("day", sinceDay).limit(ROWS)),
    safe<{ marks_lost: number; won_back_at: string | null; fixed: boolean }>(admin.from("mistakes").select("marks_lost, won_back_at, fixed").limit(ROWS)),
    safe<{ status: string }>(admin.from("parent_links").select("status").limit(ROWS)),
    safe<{ status: string }>(admin.from("mark_flags").select("status").limit(ROWS)),
    safe<{ subject_label: string; passed: boolean; published: boolean }>(admin.from("accuracy_runs").select("subject_label, passed, published").limit(500)),
  ]);
  const everMocked = await safe<{ user_id: string }>(admin.from("mock_tests").select("user_id").limit(ROWS));
  return { students, subs, mocks, drills, tasks, views, mistakes, parents, flags, runs, everMocked };
}
