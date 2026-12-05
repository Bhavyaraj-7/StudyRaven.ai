import { hoursAndMinutes, istDay } from "./study-log";
import { seriesLabel, type PastPaper } from "./papers";

/**
 * Progress, told as a story: where you started, where you are, every gap
 * before and after, and how you got here. Real numbers only; nothing is
 * estimated or ranked against other students.
 */
export interface MockRow {
  taken_at: string;
  score: number;
  max_score: number;
  subject_id: string | null;
  topic_breakdown?: { topic: string; correct: number; total: number }[] | null;
}

const pctOf = (score: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, score / max)) : null);
const byDate = (a: { taken_at: string }, b: { taken_at: string }) => a.taken_at.localeCompare(b.taken_at);

export interface Point {
  pct: number;
  date: string;
}

/** First and latest mock overall (needs two marked mocks). */
export function beforeAfter(mocks: MockRow[]): { first: Point; latest: Point; change: number } | null {
  const scored = mocks.filter((m) => pctOf(Number(m.score), Number(m.max_score)) !== null).sort(byDate);
  if (scored.length < 2) return null;
  const f = scored[0];
  const l = scored[scored.length - 1];
  const first = { pct: pctOf(Number(f.score), Number(f.max_score))!, date: f.taken_at };
  const latest = { pct: pctOf(Number(l.score), Number(l.max_score))!, date: l.taken_at };
  return { first, latest, change: Math.round((latest.pct - first.pct) * 100) };
}

export type GapStatus = "closed" | "improved" | "kept" | "slipped" | "open";

export interface Gap {
  key: string;
  subject: string;
  topic: string;
  first: number;
  latest: number;
  seen: number;
  status: GapStatus;
}

export function gapStatus(first: number, latest: number, seen: number): GapStatus {
  if (seen < 2) return latest >= 0.8 ? "kept" : "open";
  if (first >= 0.8 && latest >= 0.8) return "kept";
  if (first < 0.8 && latest >= 0.8) return "closed";
  if (latest - first >= 0.1) return "improved";
  if (latest - first <= -0.1) return "slipped";
  return "open";
}

/** Every topic from the mocks' breakdowns: its first and latest score. Biggest gaps first. */
export function gaps(mocks: MockRow[], subjectName: (id: string | null) => string, limit = 8): Gap[] {
  const map = new Map<string, { subject: string; topic: string; first: number; latest: number; seen: number }>();
  for (const m of [...mocks].sort(byDate)) {
    for (const t of m.topic_breakdown ?? []) {
      const p = pctOf(Number(t.correct), Number(t.total));
      if (p === null || !t.topic?.trim()) continue;
      const subject = subjectName(m.subject_id);
      const key = `${subject}::${t.topic.trim().toLowerCase()}`;
      const cur = map.get(key);
      if (cur) {
        cur.latest = p;
        cur.seen += 1;
      } else map.set(key, { subject, topic: t.topic.trim(), first: p, latest: p, seen: 1 });
    }
  }
  const order: Record<GapStatus, number> = { slipped: 0, open: 1, improved: 2, closed: 3, kept: 4 };
  return [...map.entries()]
    .map(([key, g]) => ({ key, ...g, status: gapStatus(g.first, g.latest, g.seen) }))
    .sort((a, b) => order[a.status] - order[b.status] || a.latest - b.latest)
    .slice(0, limit);
}

export interface Event {
  date: string;
  kind: "mock" | "wonback" | "paper";
  title: string;
  detail: string;
}

/** What happened lately, newest first. */
export function timeline(
  input: {
    mocks: MockRow[];
    wonBack: { won_back_at: string; marks_lost: number; subject_name: string | null }[];
    papers: PastPaper[];
  },
  subjectName: (id: string | null) => string,
  limit = 8,
): Event[] {
  const events: Event[] = [
    ...input.mocks.map((m) => ({
      date: m.taken_at,
      kind: "mock" as const,
      title: `${subjectName(m.subject_id)} mock marked`,
      detail: `${Number(m.score)}/${Number(m.max_score)}`,
    })),
    ...input.wonBack.map((w) => ({
      date: w.won_back_at,
      kind: "wonback" as const,
      title: `Won back ${w.marks_lost} ${w.marks_lost === 1 ? "mark" : "marks"}${w.subject_name ? ` in ${w.subject_name}` : ""}`,
      detail: "Win back",
    })),
    ...input.papers.map((p) => ({
      date: `${p.done_on}T12:00:00Z`,
      kind: "paper" as const,
      title: `Logged ${p.subject_name} ${seriesLabel(p.series)} ${p.year} P${p.paper}`,
      detail: p.score !== null && p.max_score ? `${Math.round((Number(p.score) / Number(p.max_score)) * 100)}%` : "No mark",
    })),
  ].filter((e) => !Number.isNaN(Date.parse(e.date)));
  return events.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

/** Change against the period before, as whole points or a percentage; null when there's nothing to compare. */
export function delta(now: number, before: number, kind: "points" | "percent"): { text: string; up: boolean } | null {
  if (kind === "points") {
    const d = Math.round(now - before);
    return d === 0 ? null : { text: `${d > 0 ? "+" : ""}${d} pts`, up: d > 0 };
  }
  if (before <= 0) return null;
  const d = Math.round(((now - before) / before) * 100);
  return d === 0 ? null : { text: `${d > 0 ? "+" : ""}${d}%`, up: d > 0 };
}

export function timeSplit(sessions: { minutes: number; kind: "focus" | "manual"; ended_at: string }[], sinceDay: string) {
  const inRange = sessions.filter((s) => istDay(s.ended_at) >= sinceDay);
  const focus = inRange.filter((s) => s.kind === "focus").reduce((n, s) => n + s.minutes, 0);
  const manual = inRange.filter((s) => s.kind === "manual").reduce((n, s) => n + s.minutes, 0);
  return { focus, manual, total: focus + manual, label: hoursAndMinutes(focus + manual) };
}

/** One honest next step: the weakest open gap, else a first or next mock. */
export interface NextGoal {
  title: string;
  detail: string;
  href: string;
  cta: string;
  /** The gap this goal is about, when there is one. */
  topic?: { name: string; subject: string };
}

export function nextGoal(g: Gap[], hasMocks: boolean): NextGoal {
  const target = g.find((x) => x.status === "slipped" || x.status === "open");
  if (target) {
    return {
      title: `Close the gap in ${target.topic}`,
      detail: `${target.subject}: ${Math.round(target.latest * 100)}% on your latest mock. A short mock on this topic shows if it's sticking.`,
      href: "/mocks",
      cta: "Start a mock",
      topic: { name: target.topic, subject: target.subject },
    };
  }
  if (!hasMocks) return { title: "Take your first mock", detail: "One hour, marked against the mark scheme. Your progress starts from here.", href: "/mocks", cta: "Start a mock" };
  return { title: "Keep your gaps closed", detail: "Every topic you've tested is at 80% or more. A mixed mock checks it stays that way.", href: "/mocks", cta: "Start a mock" };
}
