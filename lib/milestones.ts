/**
 * Profile milestones: earned from the student's own activity, never from
 * comparing them with anyone else. Each one is either earned (with the date
 * where we know it) or shows what's still needed.
 */
export interface MilestoneInput {
  mocks: { taken_at: string; score: number; max_score: number }[];
  wonBack: { won_back_at: string; marks_lost: number }[];
  papers: { done_on: string }[];
  studyMinutes: number;
  streak: number;
}

export interface Milestone {
  key: string;
  title: string;
  detail: string;
  earned: boolean;
  date: string | null;
  progress: number; // 0..1
}

const sortAsc = (a: string, b: string) => a.localeCompare(b);

export function milestones(i: MilestoneInput): Milestone[] {
  const mockDates = i.mocks.map((m) => m.taken_at).sort(sortAsc);
  const won = [...i.wonBack].sort((a, b) => sortAsc(a.won_back_at, b.won_back_at));
  let running = 0;
  let tenAt: string | null = null;
  for (const w of won) {
    running += w.marks_lost ?? 0;
    if (!tenAt && running >= 10) tenAt = w.won_back_at;
  }
  const best = i.mocks.find((m) => m.max_score > 0 && m.score / m.max_score >= 0.8);
  const paperDates = i.papers.map((p) => p.done_on).sort(sortAsc);
  const hours = i.studyMinutes / 60;

  const m = (key: string, title: string, detail: string, earned: boolean, date: string | null, progress: number): Milestone => ({
    key,
    title,
    detail,
    earned,
    date: earned ? date : null,
    progress: earned ? 1 : Math.max(0, Math.min(1, progress)),
  });

  return [
    m("first-mock", "First mock marked", "Take one marked mock", mockDates.length > 0, mockDates[0] ?? null, 0),
    m("first-winback", "First mark won back", "Win back a mark you dropped", won.length > 0, won[0]?.won_back_at ?? null, 0),
    m("ten-winback", "10 marks won back", `${Math.min(running, 10)} of 10 so far`, running >= 10, tenAt, running / 10),
    m("eighty", "80% on a mock", "Score 80% or more on any mock", Boolean(best), best?.taken_at ?? null, 0),
    m("first-paper", "First past paper logged", "Log a past paper you sat", paperDates.length > 0, paperDates[0] ? `${paperDates[0]}T12:00:00Z` : null, 0),
    m("week-streak", "7 days in a row", `${Math.min(i.streak, 7)} of 7 days right now`, i.streak >= 7, null, i.streak / 7),
    m("ten-hours", "10 hours studied", `${Math.floor(Math.min(hours, 10))} of 10 hours`, hours >= 10, null, hours / 10),
    m("five-mocks", "5 mocks marked", `${Math.min(mockDates.length, 5)} of 5 so far`, mockDates.length >= 5, mockDates[4] ?? null, mockDates.length / 5),
  ];
}

/** "Cambridge IGCSE" etc. from the onboarding goal note's title, if there is one. */
export function boardFromGoal(title: string | null | undefined): string | null {
  const m = /·\s*(.+)$/.exec(title ?? "");
  return m ? m[1].trim().slice(0, 40) : null;
}

/** The target grade from "Goal: target grade A* · Cambridge IGCSE". */
export function targetFromGoal(title: string | null | undefined): string | null {
  const m = /target grade\s+([^\s·]+)/i.exec(title ?? "");
  return m ? m[1] : null;
}

export const initials = (name: string | null | undefined) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";
