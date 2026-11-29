import { groupOf, labelOf, type Group } from "./source";

/**
 * Admin metrics: pure functions over raw rows, so every number on /admin
 * can be traced and unit-tested. Days are IST calendar days.
 */
export const PRICES_INR = { monthly: 299, yearly: 2499 } as const;
const DAY = 86_400_000;

export const istDay = (iso: string | Date): string => {
  const t = typeof iso === "string" ? Date.parse(iso) : iso.getTime();
  return new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);
};

export function dayRange(to: Date, days: number): string[] {
  const end = Date.parse(istDay(to));
  return Array.from({ length: days }, (_, i) => new Date(end - (days - 1 - i) * DAY).toISOString().slice(0, 10));
}

/** Count per day over the range (missing days are zero). */
export function daily(dates: string[], range: string[]): { day: string; value: number }[] {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(istDay(d), (counts.get(istDay(d)) ?? 0) + 1);
  return range.map((day) => ({ day, value: counts.get(day) ?? 0 }));
}

export function sumDaily(rows: { day: string; views: number }[], range: string[]): { day: string; value: number }[] {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.day, (counts.get(r.day) ?? 0) + r.views);
  return range.map((day) => ({ day, value: counts.get(day) ?? 0 }));
}

export interface Student {
  id: string;
  created_at: string;
  grade: number | null;
  acquisition: { source?: string; campaign?: string | null } | null;
}
export interface Sub {
  user_id: string;
  plan: string;
  status: string;
  billing_cycle: string | null;
  created_at: string;
}

export const isPro = (s: Sub) => s.plan === "pro" && s.status === "active";

/** Monthly revenue estimate from plan prices (yearly spread over 12 months). Not a bank figure. */
export function mrrEstimate(subs: Sub[]): number {
  return Math.round(subs.filter(isPro).reduce((sum, s) => sum + (s.billing_cycle === "yearly" ? PRICES_INR.yearly / 12 : PRICES_INR.monthly), 0));
}

export interface FunnelStep {
  label: string;
  value: number;
  /** Share of the step before (null for the first). */
  fromPrevious: number | null;
}

export function funnel(steps: { label: string; value: number }[]): FunnelStep[] {
  return steps.map((s, i) => ({ ...s, fromPrevious: i === 0 ? null : steps[i - 1].value > 0 ? s.value / steps[i - 1].value : null }));
}

export interface SourceRow {
  source: string;
  label: string;
  group: Group;
  signups: number;
  pro: number;
}

/** Sign-ups and Pro customers by where they first came from. */
export function bySource(students: Student[], subs: Sub[]): SourceRow[] {
  const proIds = new Set(subs.filter(isPro).map((s) => s.user_id));
  const rows = new Map<string, SourceRow>();
  for (const st of students) {
    const source = st.acquisition?.source || "unknown";
    const row = rows.get(source) ?? { source, label: source === "unknown" ? "Not recorded" : labelOf(source), group: source === "unknown" ? "Other" : groupOf(source), signups: 0, pro: 0 };
    row.signups++;
    if (proIds.has(st.id)) row.pro++;
    rows.set(source, row);
  }
  return [...rows.values()].sort((a, b) => b.signups - a.signups);
}

export function byGroup(rows: { group: Group; value: number }[]): { group: Group; value: number }[] {
  const m = new Map<Group, number>();
  for (const r of rows) m.set(r.group, (m.get(r.group) ?? 0) + r.value);
  return [...m.entries()].map(([group, value]) => ({ group, value })).sort((a, b) => b.value - a.value);
}

export function byCampaign(students: Student[], subs: Sub[]): { campaign: string; signups: number; pro: number }[] {
  const proIds = new Set(subs.filter(isPro).map((s) => s.user_id));
  const m = new Map<string, { campaign: string; signups: number; pro: number }>();
  for (const st of students) {
    const c = st.acquisition?.campaign;
    if (!c) continue;
    const row = m.get(c) ?? { campaign: c, signups: 0, pro: 0 };
    row.signups++;
    if (proIds.has(st.id)) row.pro++;
    m.set(c, row);
  }
  return [...m.values()].sort((a, b) => b.signups - a.signups);
}

const weekStart = (iso: string): string => {
  const d = new Date(Date.parse(istDay(iso)));
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(d.getTime() - dow * DAY).toISOString().slice(0, 10);
};

/** Distinct students with any activity (mock, drill, task, retry) per week. */
export function weeklyActive(activity: { user_id: string; at: string }[], weeks: number, now: Date): { week: string; value: number }[] {
  const thisWeek = weekStart(now.toISOString());
  const list = Array.from({ length: weeks }, (_, i) => new Date(Date.parse(thisWeek) - (weeks - 1 - i) * 7 * DAY).toISOString().slice(0, 10));
  const sets = new Map<string, Set<string>>(list.map((w) => [w, new Set()]));
  for (const a of activity) sets.get(weekStart(a.at))?.add(a.user_id);
  return list.map((week) => ({ week, value: sets.get(week)!.size }));
}

export interface Cohort {
  week: string;
  size: number;
  /** Share of the cohort active in week 0, 1, 2… after signing up (null = not reached yet). */
  retained: (number | null)[];
}

/** Weekly sign-up cohorts and the share active in each later week. */
export function cohorts(students: Student[], activity: { user_id: string; at: string }[], weeks: number, now: Date): Cohort[] {
  const thisWeek = Date.parse(weekStart(now.toISOString()));
  const activeWeeks = new Map<string, Set<number>>();
  for (const a of activity) {
    const set = activeWeeks.get(a.user_id) ?? new Set<number>();
    set.add(Date.parse(weekStart(a.at)));
    activeWeeks.set(a.user_id, set);
  }
  const groups = new Map<string, Student[]>();
  for (const st of students) {
    const w = weekStart(st.created_at);
    if (Date.parse(w) < thisWeek - (weeks - 1) * 7 * DAY) continue;
    groups.set(w, [...(groups.get(w) ?? []), st]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, members]) => {
      const start = Date.parse(week);
      const span = Math.round((thisWeek - start) / (7 * DAY));
      const retained = Array.from({ length: weeks }, (_, k) => {
        if (k > span) return null;
        const target = start + k * 7 * DAY;
        const n = members.filter((m) => activeWeeks.get(m.id)?.has(target)).length;
        return n / members.length;
      });
      return { week, size: members.length, retained };
    });
}

/** Change against the previous period of the same length, as a share (null when there's no base). */
export function change(current: number, previous: number): number | null {
  return previous > 0 ? (current - previous) / previous : null;
}
