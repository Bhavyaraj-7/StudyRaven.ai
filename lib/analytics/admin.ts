import "server-only";
import { notFound } from "next/navigation";
import { staffUser } from "@/lib/accuracy/auth";
import { loadAnalytics } from "./load";
import {
  byCampaign,
  byGroup,
  bySource,
  change,
  cohorts,
  cumulative,
  daily,
  dailyActive,
  dayRange,
  funnel,
  groupAverage,
  histogram,
  isPro,
  istDay,
  median,
  mrrEstimate,
  sumDaily,
  weekHourGrid,
  weeklyActive,
  weeklyCount,
  weekOneRetention,
  type Bucket,
} from "./metrics";
import { searchConsole } from "./search-console";
import { groupOf, isVisitRow, labelOf, VISIT_NEW } from "./source";

export const RANGES = [7, 30, 90];
const DAY = 86_400_000;
const IST_OFFSET = 5.5 * 3600_000;

// How many things an active student did this period.
const DEPTH: Bucket[] = [
  { label: "1", min: 1, max: 2 },
  { label: "2–3", min: 2, max: 4 },
  { label: "4–9", min: 4, max: 10 },
  { label: "10–24", min: 10, max: 25 },
  { label: "25+", min: 25, max: Infinity },
];
const SCORES: Bucket[] = [
  { label: "0–19%", min: 0, max: 20 },
  { label: "20–39%", min: 20, max: 40 },
  { label: "40–59%", min: 40, max: 60 },
  { label: "60–79%", min: 60, max: 80 },
  { label: "80–100%", min: 80, max: Infinity },
];

/** "physics " and "Physics" are the same subject on the chart. */
const subjectKey = (name: string | undefined) => {
  const k = (name ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  return k ? k[0].toUpperCase() + k.slice(1) : "No subject";
};

export type AdminReport = Awaited<ReturnType<typeof adminReport>>;

/**
 * Everything the admin pages show, computed once per request from real
 * tables. Admins in staff_roles only: anyone else gets a 404, so the
 * dashboard's existence isn't advertised. Search Console is only called on
 * the pages that show it.
 */
export async function adminReport(daysParam: string | undefined, opts: { seo?: boolean; names?: boolean } = {}) {
  if (!(await staffUser("admin"))) notFound();
  const days = RANGES.includes(Number(daysParam)) ? Number(daysParam) : 30;
  const now = new Date();
  const range = dayRange(now, days);
  // The period starts at midnight IST on its first day, so the totals match
  // the per-day charts (which use IST calendar days).
  const since = new Date(Date.parse(range[0]) - IST_OFFSET);
  const prevSince = new Date(since.getTime() - days * DAY);
  // Cohorts look back 8 weeks from the start of this week: up to 62 days.
  const loadFrom = new Date(Math.min(prevSince.getTime(), now.getTime() - 63 * DAY));

  const [d, seo] = await Promise.all([
    loadAnalytics(loadFrom.toISOString(), { names: opts.names }),
    opts.seo ? searchConsole(range[0], range[range.length - 1]) : Promise.resolve(null),
  ]);

  const inRange = (iso: string | null | undefined, from: Date, to = now) =>
    !!iso && Date.parse(iso) >= from.getTime() && Date.parse(iso) < to.getTime();
  const newStudents = d.students.filter((s) => s.created_at && inRange(s.created_at, since));
  const prevStudents = d.students.filter((s) => s.created_at && inRange(s.created_at, prevSince, since));
  // page_views_daily holds page views, plus one marker row per visit (see
  // VISIT_NEW in ./source). Visits were only counted from the day that
  // shipped; before any exist, fall back to page views and say so.
  const pageRows = d.views.filter((v) => !isVisitRow(v.path));
  const visitRows = d.views.filter((v) => isVisitRow(v.path));
  const visitBasis: "visits" | "page views" = visitRows.length ? "visits" : "page views";
  const visitsFrom = visitRows.length ? visitRows.reduce((m, v) => (v.day < m ? v.day : m), visitRows[0].day) : null;
  const base = visitBasis === "visits" ? visitRows : pageRows;
  const viewsNow = base.filter((v) => v.day >= range[0]);
  const viewsPrev = base.filter((v) => v.day < range[0] && v.day >= istDay(prevSince));
  const pagesNow = pageRows.filter((v) => v.day >= range[0]);
  const visits = viewsNow.reduce((s, v) => s + v.views, 0);
  const prevVisits = viewsPrev.reduce((s, v) => s + v.views, 0);
  const newVisitors = visitRows.filter((v) => v.day >= range[0] && v.path === VISIT_NEW).reduce((s, v) => s + v.views, 0);
  const proSubs = d.subs.filter(isPro);
  const proIds = new Set(proSubs.map((s) => s.user_id));
  const mocked = new Set(d.everMocked.map((m) => m.user_id));
  const newPro = proSubs.filter((s) => s.created_at && inRange(s.created_at, since)).length;
  const prevNewPro = proSubs.filter((s) => s.created_at && inRange(s.created_at, prevSince, since)).length;
  const mocksNow = d.mocks.filter((m) => inRange(m.taken_at, since));
  const mocksPrev = d.mocks.filter((m) => inRange(m.taken_at, prevSince, since));

  const steps = funnel([
    visitBasis === "visits" ? { label: "New visitors", value: newVisitors } : { label: "Page views", value: visits },
    { label: "Sign-ups", value: newStudents.length },
    { label: "Finished onboarding", value: newStudents.filter((s) => s.grade).length },
    { label: "Took a mock", value: newStudents.filter((s) => mocked.has(s.id)).length },
    { label: "Went Pro", value: newStudents.filter((s) => proIds.has(s.id)).length },
  ]);

  const sources = bySource(newStudents, d.subs);
  const visitsBySource = new Map<string, number>();
  for (const v of viewsNow) visitsBySource.set(v.source, (visitsBySource.get(v.source) ?? 0) + v.views);
  const aiSources = [...visitsBySource.entries()]
    .filter(([s]) => groupOf(s) === "AI assistants")
    .sort((a, b) => b[1] - a[1])
    .map(([source, value]) => ({ source, label: labelOf(source), value }));
  const aiPrev = viewsPrev.filter((v) => groupOf(v.source) === "AI assistants").reduce((n, v) => n + v.views, 0);
  const searchVisits = viewsNow.filter((v) => groupOf(v.source) === "Search").reduce((n, v) => n + v.views, 0);
  const searchPrev = viewsPrev.filter((v) => groupOf(v.source) === "Search").reduce((n, v) => n + v.views, 0);
  const pages = new Map<string, number>();
  for (const v of pagesNow) pages.set(v.path, (pages.get(v.path) ?? 0) + v.views);
  const aiLanding = new Map<string, number>();
  for (const v of pagesNow) if (groupOf(v.source) === "AI assistants") aiLanding.set(v.path, (aiLanding.get(v.path) ?? 0) + v.views);

  const activity = [
    ...d.mocks.map((m) => ({ user_id: m.user_id, at: m.taken_at })),
    ...d.drills.map((x) => ({ user_id: x.user_id, at: `${x.drill_date}T06:00:00Z` })),
    ...d.tasks.map((t) => ({ user_id: t.user_id, at: t.created_at })),
    ...d.retries.map((r) => ({ user_id: r.user_id, at: r.last_attempt_at })),
    ...d.sessions.map((x) => ({ user_id: x.user_id, at: x.ended_at })),
  ].filter((a) => typeof a.at === "string" && !Number.isNaN(Date.parse(a.at)));
  const weeks = weeklyActive(activity, Math.min(12, Math.ceil(days / 7) + 1), now);
  const activeNow = new Set(activity.filter((a) => inRange(a.at, since)).map((a) => a.user_id)).size;
  const activePrev = new Set(activity.filter((a) => inRange(a.at, prevSince, since)).map((a) => a.user_id)).size;

  const grades = new Map<string, number>();
  for (const s of newStudents) {
    const g = s.grade ? `Grade ${s.grade}` : "Not set";
    grades.set(g, (grades.get(g) ?? 0) + 1);
  }

  const mrr = mrrEstimate(d.subs);
  const scored = mocksNow.filter((m) => (m.max_score ?? 0) > 0 && m.score !== null);
  const pctOf = (m: { score: number | null; max_score: number | null }) => (m.score as number) / (m.max_score as number);

  // ---- Deeper analysis ----
  const now30 = (iso: string | null | undefined) => inRange(iso, since);
  const actNow = activity.filter((a) => now30(a.at));
  const dau = dailyActive(actNow, range);
  const avgDau = dau.reduce((n, x) => n + x.value, 0) / Math.max(1, dau.length);
  const perStudent = new Map<string, number>();
  for (const a of actNow) perStudent.set(a.user_id, (perStudent.get(a.user_id) ?? 0) + 1);
  const drillsNow = d.drills.filter((x) => now30(x.created_at));
  const tasksNow = d.tasks.filter((t) => now30(t.created_at));
  const retriesNow = d.retries.filter((r) => now30(r.last_attempt_at));
  const sessionsNow = d.sessions.filter((x) => now30(x.ended_at));
  const studyMinutes = sessionsNow.reduce((n, x) => n + (x.minutes ?? 0), 0);
  const minutesByDay = new Map<string, number>();
  for (const x of sessionsNow) minutesByDay.set(istDay(x.ended_at), (minutesByDay.get(istDay(x.ended_at)) ?? 0) + (x.minutes ?? 0));

  const firstMock = new Map<string, string>();
  for (const m of d.everMocked) {
    const f = firstMock.get(m.user_id);
    if (m.taken_at && (!f || m.taken_at < f)) firstMock.set(m.user_id, m.taken_at);
  }
  const activated = newStudents.filter((s) => firstMock.has(s.id)).length;
  const toFirstMock = newStudents
    .map((s) => (firstMock.has(s.id) ? (Date.parse(firstMock.get(s.id)!) - Date.parse(s.created_at)) / DAY : NaN))
    .filter((x) => Number.isFinite(x) && x >= 0);
  const cohortList = cohorts(d.students.filter((s) => s.created_at), activity, 8, now);
  const before = d.students.filter((s) => s.created_at && Date.parse(s.created_at) < since.getTime()).length;
  const curricula = new Map<string, number>();
  for (const s of d.students) curricula.set(s.curriculum || "Not set", (curricula.get(s.curriculum || "Not set") ?? 0) + 1);
  const wonBackByDay = new Map<string, number>();
  for (const m of d.wonBack) if (now30(m.won_back_at)) wonBackByDay.set(istDay(m.won_back_at!), (wonBackByDay.get(istDay(m.won_back_at!)) ?? 0) + (m.marks_lost ?? 0));

  // ---- Students page only (names are never loaded otherwise) ----
  const directory = opts.names
    ? (() => {
        const mocksBy = new Map<string, { n: number; sum: number; scored: number; last: string }>();
        for (const m of d.everMocked) {
          const g = mocksBy.get(m.user_id) ?? { n: 0, sum: 0, scored: 0, last: "" };
          g.n++;
          if ((m.max_score ?? 0) > 0 && m.score !== null) {
            g.sum += pctOf(m);
            g.scored++;
          }
          if (m.taken_at > g.last) g.last = m.taken_at;
          mocksBy.set(m.user_id, g);
        }
        const lastBy = new Map<string, string>();
        for (const a of activity) if (a.at > (lastBy.get(a.user_id) ?? "")) lastBy.set(a.user_id, a.at);
        const wonBy = new Map<string, number>();
        for (const m of d.wonBack) wonBy.set(m.user_id, (wonBy.get(m.user_id) ?? 0) + (m.marks_lost ?? 0));
        return d.students.map((s) => {
          const mk = mocksBy.get(s.id);
          const last = [lastBy.get(s.id) ?? "", mk?.last ?? ""].sort().pop() || null;
          const src = s.acquisition?.source;
          return {
            name: s.name?.trim() || "(no name yet)",
            grade: s.grade,
            curriculum: s.curriculum ?? null,
            joined: s.created_at,
            source: src ? labelOf(src) : "Not recorded",
            pro: proIds.has(s.id),
            mocks: mk?.n ?? 0,
            avgScore: mk && mk.scored ? mk.sum / mk.scored : null,
            lastActive: last,
            wonBack: wonBy.get(s.id) ?? 0,
          };
        });
      })()
    : [];

  return {
    days,
    range,
    hasViews: d.views.length > 0,
    visitBasis,
    /** "Visits" once visit counting has started, "Page views" before. */
    visitLabel: visitBasis === "visits" ? "Visits" : "Page views",
    visitsFrom,
    checks: d.checks,
    teamExcluded: d.teamExcluded,
    seo,
    kpis: {
      visits,
      visitsDelta: change(visits, prevVisits),
      newVisitors,
      pageViews: pagesNow.reduce((s, v) => s + v.views, 0),
      newStudents: newStudents.length,
      newStudentsDelta: change(newStudents.length, prevStudents.length),
      allStudents: d.students.length,
      pro: proSubs.length,
      newPro,
      newProDelta: change(newPro, prevNewPro),
      proShare: d.students.length ? proSubs.length / d.students.length : null,
      mrr,
      arr: mrr * 12,
      active: activeNow,
      activeDelta: change(activeNow, activePrev),
      mocks: mocksNow.length,
      mocksDelta: change(mocksNow.length, mocksPrev.length),
      avgScore: scored.length ? scored.reduce((n, m) => n + pctOf(m), 0) / scored.length : null,
      activation: newStudents.length ? activated / newStudents.length : null,
      daysToFirstMock: median(toFirstMock),
      weekOneRetention: weekOneRetention(cohortList),
      stickiness: activeNow ? avgDau / activeNow : null,
      avgDau,
      mocksPerActive: activeNow ? mocksNow.length / activeNow : null,
      studyMinutes,
    },
    daily: {
      signups: daily(newStudents.map((s) => s.created_at), range),
      visits: sumDaily(viewsNow, range),
      mocks: daily(mocksNow.map((m) => m.taken_at), range),
      ai: sumDaily(viewsNow.filter((v) => groupOf(v.source) === "AI assistants"), range),
      search: sumDaily(viewsNow.filter((v) => groupOf(v.source) === "Search"), range),
    },
    steps,
    grades: [...grades.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
    marketing: {
      sources,
      groupsBySignup: byGroup(sources.map((s) => ({ group: s.group, value: s.signups }))),
      groupsByVisit: byGroup([...visitsBySource.entries()].map(([source, value]) => ({ group: groupOf(source), value }))),
      campaigns: byCampaign(newStudents, d.subs),
    },
    aeo: {
      sources: aiSources,
      visits: aiSources.reduce((n, s) => n + s.value, 0),
      delta: change(aiSources.reduce((n, s) => n + s.value, 0), aiPrev),
      signups: sources.filter((s) => s.group === "AI assistants").reduce((n, s) => n + s.signups, 0),
      landing: [...aiLanding.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([label, value]) => ({ label, value })),
    },
    search: { visits: searchVisits, delta: change(searchVisits, searchPrev) },
    engagement: {
      weeks,
      cohorts: cohortList,
      dau,
      depth: histogram([...perStudent.values()], DEPTH),
      when: weekHourGrid([
        ...mocksNow.map((m) => m.taken_at),
        ...drillsNow.map((x) => x.created_at),
        ...tasksNow.map((t) => t.created_at),
        ...retriesNow.map((r) => r.last_attempt_at),
        ...sessionsNow.map((x) => x.ended_at),
      ]),
      mix: [
        { label: "Mocks marked", value: mocksNow.length },
        { label: "Daily drills", value: drillsNow.length },
        { label: "Tasks added", value: tasksNow.length },
        { label: "Win back retries", value: retriesNow.length },
        { label: "Study sessions", value: sessionsNow.length },
      ].sort((a, b) => b.value - a.value),
      minutes: range.map((day) => ({ day, value: minutesByDay.get(day) ?? 0 })),
    },
    growth: {
      total: cumulative(daily(newStudents.map((s) => s.created_at), range), before),
      weekly: weeklyCount(
        d.students.map((s) => s.created_at).filter(Boolean),
        Math.min(12, Math.ceil(days / 7) + 1),
        now,
      ),
      curricula: [...curricula.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })),
    },
    product: {
      scores: histogram(scored.map((m) => pctOf(m) * 100), SCORES),
      bySubject: groupAverage(scored.map((m) => ({ key: subjectKey(m.subject_id ? d.subjectNames.get(m.subject_id) : undefined), value: pctOf(m) }))).slice(0, 10),
      winback: funnel([
        { label: "Mistakes saved", value: d.mistakes.length },
        { label: "Retried at least once", value: d.mistakes.filter((m) => (m.attempts ?? 0) > 0).length },
        { label: "Won back for good", value: d.wonBack.length },
      ]),
      wonBackDaily: range.map((day) => ({ day, value: wonBackByDay.get(day) ?? 0 })),
    },
    directory,
    health: {
      wonBack: d.wonBack.reduce((n, m) => n + (m.marks_lost ?? 0), 0),
      parentsActive: d.parents.filter((p) => p.status === "active").length,
      parentsInvited: d.parents.length,
      openFlags: d.flags.filter((f) => f.status === "open").length,
      passingSubjects: d.runs.filter((r) => r.published && r.passed).length,
    },
    pages: [...pages.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([label, value]) => ({ label, value })),
  };
}
