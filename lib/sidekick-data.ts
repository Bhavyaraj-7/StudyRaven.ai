import type { SupabaseClient } from "@supabase/supabase-js";
import { gaps } from "@/lib/progress";
import { activityByDay, currentStreak, istDay, weekStart } from "@/lib/study-log";
import { youtubeEnabled } from "@/lib/youtube";
import type { StudentSnapshot } from "@/lib/sidekick";

/**
 * Reads what Rook may know, with the student's own session (so row-level
 * security applies). Never their name, email or school. A table that isn't
 * there yet (migration not run) just reads as empty.
 */
export async function loadSnapshot(
  sb: SupabaseClient,
  userId: string,
  opts: { isPro: boolean; page: string | null },
): Promise<{ snapshot: StudentSnapshot; subjects: { id: string; name: string }[] }> {
  const now = new Date();
  const today = istDay(now);
  const since = new Date(now.getTime() - 62 * 86_400_000).toISOString();
  const rows = <T>(r: { data: unknown; error: unknown }): T[] => (r.error ? [] : ((r.data ?? []) as T[]));

  const [profile, subjects, tasks, mocks, due, sessions, drills, papers, cards, cardsDue] = await Promise.all([
    sb.from("profiles").select("curriculum, grade").eq("id", userId).maybeSingle(),
    sb.from("subjects").select("id, name, exam_date").eq("user_id", userId).order("exam_date", { ascending: true, nullsFirst: false }),
    sb
      .from("tasks")
      .select("title, due_date, status, subject_id")
      .eq("user_id", userId)
      .neq("status", "done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(8),
    sb.from("mock_tests").select("score, max_score, taken_at, subject_id, topic_breakdown").eq("user_id", userId).order("taken_at", { ascending: false }).limit(20),
    sb.from("mistakes").select("marks_lost").eq("user_id", userId).eq("fixed", false).lte("next_review_at", now.toISOString()),
    sb.from("study_sessions").select("minutes, subject_name, kind, ended_at").eq("user_id", userId).gte("ended_at", since),
    sb.from("drills").select("drill_date").eq("user_id", userId).gte("drill_date", since.slice(0, 10)),
    sb.from("past_papers").select("done_on").eq("user_id", userId).gte("done_on", since.slice(0, 10)),
    sb.from("flashcards").select("id", { count: "exact", head: true }).eq("user_id", userId),
    sb.from("flashcards").select("id", { count: "exact", head: true }).eq("user_id", userId).lte("due_date", today),
  ]);

  const subjectRows = rows<{ id: string; name: string; exam_date: string | null }>(subjects);
  const nameOf = (id: string | null) => subjectRows.find((s) => s.id === id)?.name ?? "General";
  const mockRows = rows<{ score: number; max_score: number; taken_at: string; subject_id: string | null; topic_breakdown: { topic: string; correct: number; total: number }[] | null }>(mocks);
  const sessionRows = rows<{ minutes: number; subject_name: string | null; kind: "focus" | "manual"; ended_at: string }>(sessions);
  const dueRows = rows<{ marks_lost: number }>(due);
  const p = profile.error ? null : (profile.data as { curriculum: string | null; grade: number | null } | null);
  const week = weekStart(now);

  const snapshot: StudentSnapshot = {
    today,
    isPro: opts.isPro,
    curriculum: p?.curriculum ?? null,
    grade: p?.grade ?? null,
    page: opts.page,
    subjects: subjectRows.map((s) => ({ name: s.name, examDate: s.exam_date })),
    tasks: rows<{ title: string; due_date: string | null; status: string; subject_id: string | null }>(tasks).map((t) => ({
      title: t.title,
      due: t.due_date ? istDay(t.due_date) : null,
      subject: t.subject_id ? nameOf(t.subject_id) : null,
      status: t.status,
    })),
    mocks: mockRows.slice(0, 5).map((m) => ({
      subject: nameOf(m.subject_id),
      percent: m.max_score > 0 ? Number(m.score) / Number(m.max_score) : 0,
      day: istDay(m.taken_at),
    })),
    gaps: gaps(mockRows, nameOf, 5)
      .filter((g) => g.status !== "closed" && g.status !== "kept")
      .map((g) => ({ topic: g.topic, subject: g.subject, first: g.first, latest: g.latest })),
    winback: { due: dueRows.length, marks: dueRows.reduce((n, r) => n + (Number(r.marks_lost) || 0), 0) },
    minutesToday: sessionRows.filter((s) => istDay(s.ended_at) === today).reduce((n, s) => n + s.minutes, 0),
    minutesThisWeek: sessionRows.filter((s) => istDay(s.ended_at) >= week).reduce((n, s) => n + s.minutes, 0),
    streak: currentStreak(
      activityByDay({
        sessions: sessionRows,
        mocks: mockRows.map((m) => m.taken_at),
        drills: rows<{ drill_date: string }>(drills).map((d) => d.drill_date),
        papers: rows<{ done_on: string }>(papers).map((x) => x.done_on),
      }),
      now,
    ),
    flashcards: cards.error ? 0 : (cards.count ?? 0),
    cardsDue: cardsDue.error ? 0 : (cardsDue.count ?? 0),
    videos: youtubeEnabled(),
  };

  return { snapshot, subjects: subjectRows.map((s) => ({ id: s.id, name: s.name })) };
}
