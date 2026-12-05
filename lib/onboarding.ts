import { IGCSE_SUBJECTS } from "./igcse-subjects";
import { IB_SUBJECTS } from "./ib-subjects";

/**
 * Onboarding wizard (master prompt 1b.2): pure rules, unit-tested. Five
 * steps at most, each answerable in seconds; only a first name and one
 * subject are required.
 */
export type BoardId = "cambridge" | "edexcel" | "ib";

export const BOARDS: { id: BoardId; label: string; curriculum: "IGCSE" | "IB"; hint: string }[] = [
  { id: "cambridge", label: "Cambridge IGCSE", curriculum: "IGCSE", hint: "0580, 0625, 0620…" },
  { id: "edexcel", label: "Pearson Edexcel", curriculum: "IGCSE", hint: "4MA1, 4PH1, 4CH1…" },
  { id: "ib", label: "IB Diploma", curriculum: "IB", hint: "HL and SL, six groups" },
];

// Edexcel International GCSE codes for subjects that share a name with the
// Cambridge list. Anything not here is saved without a code; students can
// add it later in Subjects.
const EDEXCEL_CODES: Record<string, string> = {
  Mathematics: "4MA1",
  "English Literature": "4ET1",
  Physics: "4PH1",
  Chemistry: "4CH1",
  Biology: "4BI1",
  "Computer Science": "4CP0",
  "Information & Communication Technology": "4IT1",
  Economics: "4EC1",
  "Business Studies": "4BS1",
  Accounting: "4AC1",
  Geography: "4GE1",
  History: "4HI1",
  French: "4FR1",
  Spanish: "4SP1",
  German: "4GN1",
};

export function subjectsFor(board: BoardId): { name: string; code: string }[] {
  if (board === "ib") return IB_SUBJECTS;
  if (board === "edexcel") return IGCSE_SUBJECTS.map((s) => ({ name: s.name, code: EDEXCEL_CODES[s.name] ?? "" }));
  return IGCSE_SUBJECTS;
}

export const TARGETS: Record<BoardId, string[]> = {
  cambridge: ["A*", "A", "B", "C"],
  edexcel: ["9", "8", "7", "6", "5", "4"],
  ib: ["7", "6", "5", "4"],
};

export const GRADES = [8, 9, 10, 11, 12];
export const MAX_SUBJECTS = 12;
export const STEPS = 5;

export interface Draft {
  name: string;
  grade: number;
  country: string;
  board: BoardId;
  subjects: string[];
  dates: Record<string, string>;
  target: string;
  goal: string;
}

export const EMPTY_DRAFT: Draft = { name: "", grade: 10, country: "India", board: "cambridge", subjects: [], dates: {}, target: "A*", goal: "" };

/** Why the student can't move on from this step yet, or null. */
export function stepError(step: number, d: Draft, today: string): string | null {
  if (step === 1) {
    if (!d.name.trim()) return "Add your first name so we know what to call you.";
    if (d.name.trim().length > 60) return "That name is a bit long. Try your first name.";
    if (!GRADES.includes(d.grade)) return "Pick your grade.";
  }
  if (step === 2 && !BOARDS.some((b) => b.id === d.board)) return "Pick your exam board.";
  if (step === 3) {
    if (d.subjects.length === 0) return "Pick at least one subject.";
    if (d.subjects.length > MAX_SUBJECTS) return `Pick up to ${MAX_SUBJECTS} subjects.`;
  }
  if (step === 4) {
    for (const s of d.subjects) {
      const date = d.dates[s];
      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return `Check the date for ${s}.`;
      if (date && date < today) return `The ${s} exam date is in the past.`;
    }
  }
  if (step === 5 && !TARGETS[d.board].includes(d.target)) return "Pick a target grade.";
  return null;
}

/** Switching board keeps only subjects that exist on the new board, and a valid target. */
export function switchBoard(d: Draft, board: BoardId): Draft {
  const names = new Set(subjectsFor(board).map((s) => s.name));
  const subjects = d.subjects.filter((s) => names.has(s));
  const dates = Object.fromEntries(Object.entries(d.dates).filter(([k]) => names.has(k)));
  const target = TARGETS[board].includes(d.target) ? d.target : TARGETS[board][0];
  return { ...d, board, subjects, dates, target };
}

export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/** The rows the wizard writes when the student finishes. */
export function rowsFor(d: Draft, userId: string) {
  const board = BOARDS.find((b) => b.id === d.board)!;
  const codes = new Map(subjectsFor(d.board).map((s) => [s.name, s.code]));
  return {
    profile: { name: d.name.trim(), grade: d.grade, curriculum: board.curriculum, country: d.country.trim() || null },
    subjects: d.subjects.map((name) => ({ user_id: userId, name, code: codes.get(name) || null, exam_date: d.dates[name] || null })),
    note: { user_id: userId, title: `Goal: target grade ${d.target} · ${board.label}`, content: d.goal.trim() || `Aiming for ${d.target} in every subject.`, type: "summary" },
  };
}

/** Read a saved draft safely: anything malformed falls back to the defaults. */
export function parseDraft(raw: string | null): Draft {
  if (!raw) return EMPTY_DRAFT;
  try {
    const v = JSON.parse(raw) as Partial<Draft>;
    const board = BOARDS.some((b) => b.id === v.board) ? (v.board as BoardId) : "cambridge";
    return {
      ...EMPTY_DRAFT,
      name: typeof v.name === "string" ? v.name.slice(0, 60) : "",
      grade: GRADES.includes(Number(v.grade)) ? Number(v.grade) : 10,
      country: typeof v.country === "string" ? v.country.slice(0, 60) : "India",
      board,
      subjects: Array.isArray(v.subjects) ? v.subjects.filter((s): s is string => typeof s === "string").slice(0, MAX_SUBJECTS) : [],
      dates: v.dates && typeof v.dates === "object" ? (v.dates as Record<string, string>) : {},
      target: typeof v.target === "string" && TARGETS[board].includes(v.target) ? v.target : TARGETS[board][0],
      goal: typeof v.goal === "string" ? v.goal.slice(0, 500) : "",
    };
  } catch {
    return EMPTY_DRAFT;
  }
}
