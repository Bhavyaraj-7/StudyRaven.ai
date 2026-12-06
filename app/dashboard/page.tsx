import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Mail,
  GraduationCap,
  CalendarDays,
  CheckCircle2,
  ListTodo,
} from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import { supabaseServer } from "@/lib/supabase-server";
import { daysUntil, greeting } from "@/lib/utils";
import WeekPlan from "@/components/dashboard/WeekPlan";
import DailyDrill from "@/components/dashboard/DailyDrill";
import TodayPlan from "@/components/dashboard/TodayPlan";
import { buildToday } from "@/lib/today";
import { nextToTry, type PastPaper } from "@/lib/papers";
import { activityByDay, currentStreak, istDay } from "@/lib/study-log";
import CrewSays from "@/components/crew/CrewSays";
import { crewLine } from "@/lib/crew";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: { google?: string; imported?: string };
}) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) redirect("/login");

  const now = new Date();
  const todayIst = istDay(now);
  const todayStart = new Date(Date.parse(`${todayIst}T00:00:00+05:30`)).toISOString();
  const since = new Date(now.getTime() - 62 * 86_400_000).toISOString();
  const [{ data: profile }, { data: subjects }, { data: tasks }, due, retried, drills, sessions, mocks, papers] = await Promise.all([
    sb.from("profiles").select("name, grade, gmail_connected, classroom_connected").eq("id", user.id).maybeSingle(),
    sb.from("subjects").select("id, name, exam_date").eq("user_id", user.id),
    sb
      .from("tasks")
      .select("id, title, due_date")
      .eq("user_id", user.id)
      .neq("status", "done")
      .order("due_date", { ascending: true })
      .limit(3),
    // Today plan. Each read is optional: a table that doesn't exist yet
    // (migration not run) just leaves its item out.
    // Same queue as the Win back page, so Home and /fix agree on what's due.
    sb.from("mistakes").select("marks_lost, won_back_at").eq("user_id", user.id).eq("fixed", false).lte("next_review_at", now.toISOString()),
    sb.from("mistakes").select("id").eq("user_id", user.id).gte("last_attempt_at", todayStart),
    sb.from("drills").select("drill_date").eq("user_id", user.id).gte("drill_date", since.slice(0, 10)),
    sb.from("study_sessions").select("minutes, subject_name, kind, ended_at").eq("user_id", user.id).gte("ended_at", since),
    sb.from("mock_tests").select("taken_at").eq("user_id", user.id).gte("taken_at", since),
    sb.from("past_papers").select("id, subject_name, year, series, paper, score, max_score, done_on").eq("user_id", user.id),
  ]);

  const firstName = (profile?.name || "").trim().split(/\s+/)[0];

  const nextExam = (subjects ?? [])
    .filter((s) => s.exam_date)
    .sort((a, b) => (a.exam_date! > b.exam_date! ? 1 : -1))[0];
  const examDays = nextExam ? daysUntil(nextExam.exam_date) : null;

  const googleNotice = notice(searchParams?.google, searchParams?.imported);

  const ok = <T,>(r: { data: T[] | null; error: unknown }) => (r.error ? [] : (r.data ?? []));
  const dueRows = ok(due) as { marks_lost: number; won_back_at: string | null }[];
  const sessionRows = ok(sessions) as { minutes: number; subject_name: string | null; kind: "focus" | "manual"; ended_at: string }[];
  const drillDays = (ok(drills) as { drill_date: string }[]).map((d) => d.drill_date);
  const paperRows = ok(papers) as PastPaper[];
  const activity = activityByDay({ sessions: sessionRows, mocks: (ok(mocks) as { taken_at: string }[]).map((m) => m.taken_at), drills: drillDays, papers: paperRows.map((p) => p.done_on) });
  const today = buildToday({
    due: { count: dueRows.length, marks: dueRows.reduce((n, m) => n + (m.won_back_at ? 0 : (m.marks_lost ?? 0)), 0) },
    attemptsToday: ok(retried).length,
    // Drills are saved under the UTC date (app/api/drill).
    drillToday: drillDays.includes(now.toISOString().slice(0, 10)),
    focusMinutesToday: sessionRows.filter((x) => x.kind === "focus" && istDay(x.ended_at) === todayIst).reduce((n, x) => n + x.minutes, 0),
    paperToday: paperRows.some((p) => p.done_on === todayIst),
    nextExam: nextExam && examDays !== null && examDays >= 0 ? { subject: nextExam.name, days: examDays } : null,
    nextPaper: nextExam ? nextToTry(paperRows, nextExam.name, now) : null,
  });
  // A ticked item is studying today even when its date is stored in UTC
  // (drills), so the streak chip never contradicts the ticks.
  const activeToday = (activity.get(todayIst)?.items ?? 0) > 0 || today.done > 0;
  const streak = Math.max(currentStreak(activity, now), activeToday ? 1 : 0);

  return (
    <AppLayout title="Home">
      <h2 className="text-h2">
        {greeting()}
        {firstName ? `, ${firstName}` : ""}. How&apos;s it going?
      </h2>
      <CrewSays name="rook" pose="wave" line={crewLine("rook", "greet", new Date().getDate())} size={64} className="mt-3" />

      {googleNotice && (
        <div className="mt-4 rounded-lg border border-grayline bg-graylite/60 px-4 py-3 text-sm text-graytext">
          {googleNotice}
        </div>
      )}

      {/* The first thing a student sees is what to do today, not setup chores. */}
      <TodayPlan {...today} streak={streak} activeToday={activeToday} />

      <section className="mt-8" aria-label="At a glance">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-grayline bg-paper p-5 flex flex-col">
            <div className="flex items-center gap-2 font-semibold">
              <ListTodo className="w-4 h-4" />
              Due next
            </div>
            {tasks && tasks.length > 0 ? (
              <ul className="mt-3 space-y-2.5 flex-1">
                {tasks.map((t) => {
                  const d = daysUntil(t.due_date);
                  return (
                    <li key={t.id} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-graytext min-w-0 truncate">{t.title}</span>
                      <span
                        className={
                          d !== null && d <= 2
                            ? "shrink-0 text-xs font-semibold"
                            : "shrink-0 text-xs text-graymute"
                        }
                      >
                        {d === null ? "—" : d < 0 ? "overdue" : d === 0 ? "today" : d === 1 ? "tomorrow" : `${d} days`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-graymute flex-1">
                Nothing due. Add tasks from Schedule, or connect Classroom below.
              </p>
            )}
            <Link
              href="/schedule"
              className="mt-3 text-sm font-medium underline underline-offset-2 hover:text-graytext"
            >
              View schedule
            </Link>
          </div>

          <div id="drill" className="flex scroll-mt-24 flex-col [&>*]:flex-1">
            <DailyDrill />
          </div>

          <div className="rounded-2xl border border-grayline bg-paper p-5 flex flex-col">
            <div className="flex items-center gap-2 font-semibold">
              <CalendarDays className="w-4 h-4" />
              Next exam
            </div>
            {nextExam ? (
              <div className="mt-3 flex-1">
                <div className="text-4xl font-semibold tabular-nums">{examDays ?? "—"}</div>
                <div className="text-sm text-graymute mt-1">
                  days until {nextExam.name}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-graymute flex-1">
                Add exam dates to your subjects to start the countdown.
              </p>
            )}
            <Link
              href="/subjects"
              className="mt-3 text-sm font-medium underline underline-offset-2 hover:text-graytext"
            >
              {nextExam ? "All subjects" : "Add exam dates"}
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold mb-3">Your subjects</h2>
        <div className="flex flex-wrap gap-2">
          {(subjects ?? []).length === 0 && (
            <Link
              href="/subjects"
              className="text-sm text-graytext underline"
            >
              Add your subjects →
            </Link>
          )}
          {(subjects ?? []).map((s) => (
            <Link
              key={s.id}
              href="/subjects"
              className="rounded-full border border-grayline px-3 py-1.5 text-sm bg-paper hover:border-graytext"
            >
              {s.name}
            </Link>
          ))}
          {(subjects ?? []).length > 0 && (
            <Link
              href="/subjects"
              className="rounded-full border border-dashed border-grayline px-3 py-1.5 text-sm text-graytext hover:border-graytext hover:text-ink"
            >
              + Manage
            </Link>
          )}
        </div>
      </section>

      <WeekPlan userId={user.id} />

      {/* Setup row — demoted below the fold once the real content exists. */}
      <section className="mt-10" aria-label="Connections">
        <h2 className="text-xl font-semibold mb-3">Connections</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card
            icon={<Mail className="w-5 h-5" />}
            title="Connect Gmail"
            badge={profile?.gmail_connected ? undefined : "Beta"}
            sub={
              profile?.gmail_connected
                ? "Connected — deadlines auto-import"
                : "Auto-import deadlines. New accounts get access within a day of requesting."
            }
            href={profile?.gmail_connected ? undefined : "/api/auth/google?service=gmail"}
            cta={profile?.gmail_connected ? undefined : "Request access & connect"}
            done={!!profile?.gmail_connected}
          />
          <Card
            icon={<GraduationCap className="w-5 h-5" />}
            title="Connect Classroom"
            badge={profile?.classroom_connected ? undefined : "Beta"}
            sub={
              profile?.classroom_connected
                ? "Connected — assignments synced"
                : "Sync assignments. New accounts get access within a day of requesting."
            }
            href={profile?.classroom_connected ? undefined : "/api/auth/google?service=classroom"}
            cta={profile?.classroom_connected ? undefined : "Request access & connect"}
            done={!!profile?.classroom_connected}
          />
        </div>
      </section>
    </AppLayout>
  );
}

function notice(google?: string, imported?: string): string | null {
  if (!google) return null;
  if (google === "missing_keys")
    return "Google connection isn't configured yet — GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET need to be added to the server first.";
  if (google === "denied")
    return "Google connection was cancelled. You can try again anytime.";
  if (google.startsWith("connected_")) {
    const svc = google.replace("connected_", "") === "gmail" ? "Gmail" : "Classroom";
    const n = Number(imported ?? 0);
    return `${svc} connected${n ? ` — imported ${n} task${n === 1 ? "" : "s"} into your list` : ""}.`;
  }
  if (google === "error")
    return "Something went wrong connecting Google. Please try again.";
  return null;
}

function Card({
  icon,
  title,
  badge,
  sub,
  href,
  cta,
  done,
}: {
  icon: React.ReactNode;
  title: string;
  badge?: string;
  sub: string;
  href?: string;
  cta?: string;
  done?: boolean;
}) {
  const inner = (
    <div className="rounded-xl border border-grayline bg-paper p-5 hover:border-graytext transition h-full">
      <div className="flex items-center justify-between">
        <div className="text-graytext">{icon}</div>
        {done && <CheckCircle2 className="w-5 h-5 text-accent" />}
      </div>
      <div className="mt-4 font-semibold flex items-center gap-2">
        {title}
        {badge && (
          <span className="text-xs border border-grayline rounded px-1.5 py-0.5 text-graymute font-normal">
            {badge}
          </span>
        )}
      </div>
      <div className="text-sm text-graymute mt-1">{sub}</div>
      {cta && (
        <div className="mt-3 text-sm font-medium underline">{cta}</div>
      )}
    </div>
  );
  if (!href) return inner;
  // API routes need a full navigation, not client-side routing.
  return href.startsWith("/api/") ? (
    <a href={href}>{inner}</a>
  ) : (
    <Link href={href}>{inner}</Link>
  );
}
