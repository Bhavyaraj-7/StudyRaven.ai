import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AppLayout from "@/components/layout/AppLayout";
import ProfileView from "@/components/profile/ProfileView";
import { supabaseServer } from "@/lib/supabase-server";
import { activityByDay, currentStreak } from "@/lib/study-log";
import { boardFromGoal, initials, milestones, targetFromGoal } from "@/lib/milestones";
import { daysUntil } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile — StudyRavenAI" };

export default async function ProfilePage() {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) redirect("/login?redirect=/profile");

  const since = new Date(Date.now() - 62 * 86_400_000).toISOString();
  const [profile, subjects, mocks, won, papers, sessions, drills, goal, parents] = await Promise.all([
    sb.from("profiles").select("name, grade, curriculum, country, created_at").eq("id", user.id).maybeSingle(),
    sb.from("subjects").select("id, name, code, exam_date").eq("user_id", user.id),
    sb.from("mock_tests").select("score, max_score, taken_at, subject_id").eq("user_id", user.id).order("taken_at", { ascending: true }),
    sb.from("mistakes").select("marks_lost, won_back_at").eq("user_id", user.id).not("won_back_at", "is", null),
    sb.from("past_papers").select("done_on").eq("user_id", user.id),
    sb.from("study_sessions").select("minutes, subject_name, kind, ended_at").eq("user_id", user.id),
    sb.from("drills").select("drill_date").eq("user_id", user.id).gte("drill_date", since.slice(0, 10)),
    sb.from("notes").select("title, content").eq("user_id", user.id).ilike("title", "Goal:%").limit(1),
    sb.from("parent_links").select("status").eq("student_id", user.id).eq("status", "active"),
  ]);

  // Every read is optional: a missing table (migration not run) just shows less.
  const ok = <T,>(r: { data: T[] | null; error: unknown }) => (r.error ? [] : (r.data ?? []));
  const p = profile.data;
  const mockRows = ok(mocks) as { score: number; max_score: number; taken_at: string; subject_id: string | null }[];
  const wonRows = ok(won) as { marks_lost: number; won_back_at: string }[];
  const paperRows = ok(papers) as { done_on: string }[];
  const sessionRows = ok(sessions) as { minutes: number; subject_name: string | null; kind: "focus" | "manual"; ended_at: string }[];
  const goalRow = (ok(goal) as { title: string; content: string | null }[])[0];

  const streak = currentStreak(
    activityByDay({
      sessions: sessionRows,
      mocks: mockRows.map((m) => m.taken_at),
      drills: (ok(drills) as { drill_date: string }[]).map((d) => d.drill_date),
      papers: paperRows.map((x) => x.done_on),
    }),
  );
  const minutes = sessionRows.reduce((n, s) => n + s.minutes, 0);
  const board = boardFromGoal(goalRow?.title) ?? (p?.curriculum === "IB" ? "IB Diploma" : p?.curriculum ? "IGCSE" : null);
  const line = [p?.grade ? `Grade ${p.grade}` : null, board, p?.country].filter(Boolean).join(" · ") || user.email || "";
  const goalText = goalRow?.content && !/^Aiming for /.test(goalRow.content) ? goalRow.content.slice(0, 280) : null;

  return (
    <AppLayout title="Profile">
      <ProfileView
        d={{
          initials: initials(p?.name ?? user.email),
          name: p?.name ?? "",
          line,
          since: p?.created_at ? new Date(p.created_at).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : null,
          goal: { target: targetFromGoal(goalRow?.title), text: goalText },
          stats: { streak, wonBack: wonRows.reduce((n, w) => n + (w.marks_lost ?? 0), 0), mocks: mockRows.length, hours: Math.floor(minutes / 60) },
          subjects: (ok(subjects) as { id: string; name: string; code: string | null; exam_date: string | null }[])
            .map((s) => {
              const latest = [...mockRows].reverse().find((m) => m.subject_id === s.id && Number(m.max_score) > 0);
              return { name: s.name, code: s.code, days: s.exam_date ? daysUntil(s.exam_date) : null, latest: latest ? Number(latest.score) / Number(latest.max_score) : null };
            })
            .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999)),
          milestones: milestones({ mocks: mockRows.map((m) => ({ ...m, score: Number(m.score), max_score: Number(m.max_score) })), wonBack: wonRows, papers: paperRows, studyMinutes: minutes, streak }),
          parents: ok(parents).length,
        }}
      />
      <p className="mt-6 text-xs text-graymute">Only you can see this page.</p>
    </AppLayout>
  );
}
