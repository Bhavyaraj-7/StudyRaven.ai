import { redirect } from "next/navigation";
import AppLayout from "@/components/layout/AppLayout";
import { supabaseServer } from "@/lib/supabase-server";
import ScoreChart from "@/components/stats/ScoreChart";
import WeakestTopics from "@/components/stats/WeakestTopics";
import WeaknessRadar from "@/components/stats/WeaknessRadar";
import ErrorJournal from "@/components/stats/ErrorJournal";
import ShareProgress from "@/components/stats/ShareProgress";
import { activityByDay, currentStreak, istDay } from "@/lib/study-log";
import ProgressStory, { type Kpi } from "@/components/progress/ProgressStory";
import { youtubeEnabled } from "@/lib/youtube";
import { beforeAfter, delta, gaps, nextGoal, timeSplit, timeline, type MockRow } from "@/lib/progress";
import type { PastPaper } from "@/lib/papers";

export default async function StatsPage() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");

  // Streak: any studying counts (mocks, drills, Focus sessions, time added,
  // past papers), the same rule as the Study log and the share card.
  const since = new Date(Date.now() - 62 * 86_400_000).toISOString();
  const [{ data: profile }, { data: mocks }, { data: subjects }, drills, sessions, papers, wonBack] = await Promise.all([
    sb.from("profiles").select("name").eq("id", user.id).maybeSingle(),
    sb
      .from("mock_tests")
      .select("score, max_score, predicted_grade, taken_at, subject_id, topic_breakdown")
      .eq("user_id", user.id)
      .order("taken_at", { ascending: true }),
    sb.from("subjects").select("id, name, predicted_grade").eq("user_id", user.id),
    sb.from("drills").select("drill_date").eq("user_id", user.id).gte("drill_date", since.slice(0, 10)),
    sb.from("study_sessions").select("minutes, subject_name, kind, ended_at").eq("user_id", user.id).gte("ended_at", since),
    sb.from("past_papers").select("id, subject_name, year, series, paper, score, max_score, done_on").eq("user_id", user.id).order("done_on", { ascending: false }).limit(50),
    sb.from("mistakes").select("marks_lost, won_back_at, subject_name").eq("user_id", user.id).not("won_back_at", "is", null),
  ]);

  const firstName = (profile?.name || "").split(" ")[0];

  const pcts = (mocks ?? []).map((m) => ({
    date: new Date(m.taken_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
    pct: m.max_score ? Math.round((Number(m.score) / Number(m.max_score)) * 100) : 0,
  }));
  const predicted = mocks?.length ? (mocks[mocks.length - 1].predicted_grade as string | null) : null;
  const sessionRows = sessions.error ? [] : ((sessions.data ?? []) as { minutes: number; subject_name: string | null; kind: "focus" | "manual"; ended_at: string }[]);
  const paperRows = papers.error ? [] : ((papers.data ?? []) as PastPaper[]);
  const wonRows = wonBack.error ? [] : ((wonBack.data ?? []) as { marks_lost: number; won_back_at: string; subject_name: string | null }[]);
  const streak = currentStreak(
    activityByDay({
      sessions: sessionRows,
      mocks: (mocks ?? []).map((m) => m.taken_at as string),
      drills: drills.error ? [] : (drills.data ?? []).map((d) => d.drill_date as string),
      papers: paperRows.filter((p) => p.done_on >= since.slice(0, 10)).map((p) => p.done_on),
    }),
  );

  // Progress story: this 30 days against the 30 before.
  const DAY = 86_400_000;
  const now = Date.now();
  const in30 = (iso: string) => now - Date.parse(iso) < 30 * DAY;
  const in60 = (iso: string) => !in30(iso) && now - Date.parse(iso) < 60 * DAY;
  const mockRows = (mocks ?? []) as MockRow[];
  const avgOf = (rows: MockRow[]) => {
    const scored = rows.filter((m) => Number(m.max_score) > 0);
    return scored.length ? (scored.reduce((n, m) => n + Number(m.score) / Number(m.max_score), 0) / scored.length) * 100 : null;
  };
  const avgNow = avgOf(mockRows.filter((m) => in30(m.taken_at)));
  const avgBefore = avgOf(mockRows.filter((m) => in60(m.taken_at)));
  const wonNow = wonRows.filter((w) => in30(w.won_back_at)).reduce((n, w) => n + (w.marks_lost ?? 0), 0);
  const wonBefore = wonRows.filter((w) => in60(w.won_back_at)).reduce((n, w) => n + (w.marks_lost ?? 0), 0);
  const minNow = sessionRows.filter((x) => in30(x.ended_at)).reduce((n, x) => n + x.minutes, 0);
  const minBefore = sessionRows.filter((x) => in60(x.ended_at)).reduce((n, x) => n + x.minutes, 0);
  const kpis: Kpi[] = [
    { label: "Average mock score", value: avgNow, kind: "pct1", delta: avgNow !== null && avgBefore !== null ? delta(avgNow, avgBefore, "points") : null, hint: "Last 30 days" },
    { label: "Marks won back", value: wonNow, kind: "int", delta: delta(wonNow, wonBefore, "percent"), hint: "Last 30 days" },
    { label: "Time studied", value: minNow, kind: "minutes", delta: delta(minNow, minBefore, "percent"), hint: "Focus and time you added, 30 days" },
    { label: "Study streak", value: streak, kind: "int", delta: null, hint: streak === 1 ? "day in a row" : "days in a row" },
  ];
  const nameOf = (id: string | null) => (subjects ?? []).find((s) => s.id === id)?.name ?? "General";
  const topicGaps = gaps(mockRows, nameOf);
  const monthStart = `${istDay(new Date()).slice(0, 7)}-01`;
  const split = timeSplit(sessionRows, monthStart);

  const subjectProgress = (subjects ?? []).map((s) => {
    const subjectMocks = (mocks ?? []).filter((m) => m.subject_id === s.id);
    const subjectAvg = subjectMocks.length
      ? Math.round(
          subjectMocks.reduce(
            (a, b) => a + (b.max_score ? (Number(b.score) / Number(b.max_score)) * 100 : 0),
            0,
          ) / subjectMocks.length,
        )
      : 0;
    return { name: s.name, pct: subjectAvg };
  });

  return (
    <AppLayout title="Stats">
      <h2 className="text-h3 font-semibold">{firstName ? `${firstName}'s progress` : "Your progress"}</h2>
      <p className="mb-6 mt-1 text-graytext">
        {mockRows.length ? `Since your first mock on ${new Date(mockRows[0].taken_at).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}.` : "Your story starts with your first mock."}
      </p>
      <ProgressStory
        kpis={kpis}
        ba={beforeAfter(mockRows)}
        predicted={predicted && predicted !== "U" ? predicted : null}
        gaps={topicGaps}
        time={{ focus: split.focus, manual: split.manual, mocks: mockRows.filter((m) => m.taken_at >= `${monthStart}T00:00:00`).length }}
        events={timeline({ mocks: mockRows, wonBack: wonRows, papers: paperRows }, nameOf)}
        goal={nextGoal(topicGaps, mockRows.length > 0)}
        videos={youtubeEnabled()}
      />

      <ShareProgress />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
        <ScoreChart data={pcts} />
        <WeaknessRadar data={subjectProgress} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <WeakestTopics />
        <ErrorJournal />
      </div>

      <div className="rounded-xl border border-grayline p-5 mt-4">
        <div className="font-semibold mb-3">Subject progress</div>
        {subjectProgress.length === 0 && (
          <div className="text-sm text-graymute">Add subjects to track progress.</div>
        )}
        <div className="space-y-3">
          {subjectProgress.map((s) => (
            <div key={s.name}>
              <div className="flex justify-between text-sm">
                <span>{s.name}</span>
                <span className="text-graymute">{s.pct}%</span>
              </div>
              <div className="h-1.5 bg-graylite rounded mt-1">
                <div className="h-full bg-ink rounded" style={{ width: `${s.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
