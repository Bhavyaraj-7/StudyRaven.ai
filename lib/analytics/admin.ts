import "server-only";
import { notFound } from "next/navigation";
import { staffUser } from "@/lib/accuracy/auth";
import { loadAnalytics } from "./load";
import { byCampaign, byGroup, bySource, change, cohorts, daily, dayRange, funnel, isPro, mrrEstimate, sumDaily, weeklyActive } from "./metrics";
import { searchConsole } from "./search-console";
import { groupOf, labelOf } from "./source";

export const RANGES = [7, 30, 90];
const DAY = 86_400_000;

export type AdminReport = Awaited<ReturnType<typeof adminReport>>;

/**
 * Everything the admin pages show, computed once per request from real
 * tables. Admins in staff_roles only: anyone else gets a 404, so the
 * dashboard's existence isn't advertised. Search Console is only called on
 * the pages that show it.
 */
export async function adminReport(daysParam: string | undefined, opts: { seo?: boolean } = {}) {
  if (!(await staffUser("admin"))) notFound();
  const days = RANGES.includes(Number(daysParam)) ? Number(daysParam) : 30;
  const now = new Date();
  const since = new Date(now.getTime() - days * DAY);
  const prevSince = new Date(now.getTime() - 2 * days * DAY);
  const loadFrom = new Date(Math.min(prevSince.getTime(), now.getTime() - 56 * DAY));
  const range = dayRange(now, days);

  const [d, seo] = await Promise.all([
    loadAnalytics(loadFrom.toISOString()),
    opts.seo ? searchConsole(range[0], range[range.length - 1]) : Promise.resolve(null),
  ]);

  const inRange = (iso: string | null | undefined, from: Date, to = now) =>
    !!iso && Date.parse(iso) >= from.getTime() && Date.parse(iso) < to.getTime();
  const newStudents = d.students.filter((s) => s.created_at && inRange(s.created_at, since));
  const prevStudents = d.students.filter((s) => s.created_at && inRange(s.created_at, prevSince, since));
  const viewsNow = d.views.filter((v) => v.day >= range[0]);
  const viewsPrev = d.views.filter((v) => v.day < range[0]);
  const visits = viewsNow.reduce((s, v) => s + v.views, 0);
  const prevVisits = viewsPrev.reduce((s, v) => s + v.views, 0);
  const proSubs = d.subs.filter(isPro);
  const proIds = new Set(proSubs.map((s) => s.user_id));
  const mocked = new Set(d.everMocked.map((m) => m.user_id));
  const newPro = proSubs.filter((s) => s.created_at && inRange(s.created_at, since)).length;
  const prevNewPro = proSubs.filter((s) => s.created_at && inRange(s.created_at, prevSince, since)).length;
  const mocksNow = d.mocks.filter((m) => inRange(m.taken_at, since));
  const mocksPrev = d.mocks.filter((m) => inRange(m.taken_at, prevSince, since));

  const steps = funnel([
    { label: "Visits", value: visits },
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
  for (const v of viewsNow) pages.set(v.path, (pages.get(v.path) ?? 0) + v.views);
  const aiLanding = new Map<string, number>();
  for (const v of viewsNow) if (groupOf(v.source) === "AI assistants") aiLanding.set(v.path, (aiLanding.get(v.path) ?? 0) + v.views);

  const activity = [
    ...d.mocks.map((m) => ({ user_id: m.user_id, at: m.taken_at })),
    ...d.drills.map((x) => ({ user_id: x.user_id, at: `${x.drill_date}T06:00:00Z` })),
    ...d.tasks.map((t) => ({ user_id: t.user_id, at: t.created_at })),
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

  return {
    days,
    range,
    hasViews: d.views.length > 0,
    seo,
    kpis: {
      visits,
      visitsDelta: change(visits, prevVisits),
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
      avgScore: scored.length ? scored.reduce((n, m) => n + (m.score as number) / (m.max_score as number), 0) / scored.length : null,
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
      cohorts: cohorts(d.students.filter((s) => s.created_at), activity, 8, now),
    },
    health: {
      wonBack: d.mistakes.filter((m) => m.won_back_at).reduce((n, m) => n + (m.marks_lost ?? 0), 0),
      parentsActive: d.parents.filter((p) => p.status === "active").length,
      parentsInvited: d.parents.length,
      openFlags: d.flags.filter((f) => f.status === "open").length,
      passingSubjects: d.runs.filter((r) => r.published && r.passed).length,
    },
    pages: [...pages.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([label, value]) => ({ label, value })),
  };
}
