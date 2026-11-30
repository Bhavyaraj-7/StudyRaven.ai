/**
 * Study log: pure helpers for /log. Days are India days (IST), because
 * that's when our students study. Only real activity counts: finished Focus
 * sessions, time the student added, mocks, drills and logged past papers.
 */
const IST_MS = 5.5 * 3_600_000;
const DAY = 86_400_000;

export const istDay = (d: Date | string): string => new Date(new Date(d).getTime() + IST_MS).toISOString().slice(0, 10);

export interface Session {
  minutes: number;
  subject_name: string | null;
  kind: "focus" | "manual";
  ended_at: string;
}

export interface DayActivity {
  minutes: number;
  items: number;
}

/** Minutes and number of things done, per IST day. */
export function activityByDay(input: { sessions: Session[]; mocks: string[]; drills: string[]; papers: string[] }): Map<string, DayActivity> {
  const map = new Map<string, DayActivity>();
  const add = (day: string, minutes: number) => {
    const cur = map.get(day) ?? { minutes: 0, items: 0 };
    cur.minutes += minutes;
    cur.items += 1;
    map.set(day, cur);
  };
  for (const s of input.sessions) if (s.ended_at) add(istDay(s.ended_at), s.minutes);
  for (const m of input.mocks) if (m) add(istDay(m), 0);
  // Drill and paper dates are already calendar days.
  for (const d of input.drills) if (d) add(d.slice(0, 10), 0);
  for (const p of input.papers) if (p) add(p.slice(0, 10), 0);
  return map;
}

/** 0 = nothing, 1–4 = more. Minutes count most; any activity is at least 1. */
export function level(a: DayActivity | undefined): 0 | 1 | 2 | 3 | 4 {
  if (!a || (a.minutes === 0 && a.items === 0)) return 0;
  if (a.minutes >= 120) return 4;
  if (a.minutes >= 60) return 3;
  if (a.minutes >= 25 || a.items >= 3) return 2;
  return 1;
}

export interface HeatCell {
  day: string;
  level: 0 | 1 | 2 | 3 | 4;
  minutes: number;
  items: number;
  future: boolean;
}

/** `weeks` columns of Monday→Sunday, ending with the current week. */
export function heatmap(map: Map<string, DayActivity>, weeks: number, now = new Date()): HeatCell[][] {
  const today = istDay(now);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const dow = (new Date(todayMs).getUTCDay() + 6) % 7; // Monday = 0
  const start = todayMs - dow * DAY - (weeks - 1) * 7 * DAY;
  const cols: HeatCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(start + (w * 7 + d) * DAY).toISOString().slice(0, 10);
      const a = map.get(day);
      col.push({ day, level: level(a), minutes: a?.minutes ?? 0, items: a?.items ?? 0, future: day > today });
    }
    cols.push(col);
  }
  return cols;
}

/** Days in a row with any activity, ending today (or yesterday, so a streak survives until tonight). */
export function currentStreak(map: Map<string, DayActivity>, now = new Date()): number {
  let cursor = Date.parse(`${istDay(now)}T00:00:00Z`);
  const has = (ms: number) => (map.get(new Date(ms).toISOString().slice(0, 10))?.items ?? 0) > 0;
  if (!has(cursor)) cursor -= DAY;
  let n = 0;
  while (has(cursor)) {
    n++;
    cursor -= DAY;
  }
  return n;
}

/** Monday (IST) of the week containing `now`. */
export function weekStart(now = new Date()): string {
  const ms = Date.parse(`${istDay(now)}T00:00:00Z`);
  const dow = (new Date(ms).getUTCDay() + 6) % 7;
  return new Date(ms - dow * DAY).toISOString().slice(0, 10);
}

export function minutesBySubject(sessions: Session[], sinceDay: string): { label: string; value: number }[] {
  const map = new Map<string, number>();
  for (const s of sessions) {
    if (istDay(s.ended_at) < sinceDay) continue;
    const k = s.subject_name || "No subject";
    map.set(k, (map.get(k) ?? 0) + s.minutes);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
}

export const hoursAndMinutes = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
