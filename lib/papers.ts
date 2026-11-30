/**
 * Paper tracker: pure helpers (no database) for the past papers a student
 * logs at /tracker. Scores are the student's own marking, so everything
 * here is a percentage or a count; nothing is turned into a grade.
 */
export type Series = "feb_mar" | "may_jun" | "oct_nov" | "other";

export const SERIES: { value: Series; label: string }[] = [
  { value: "feb_mar", label: "Feb/Mar" },
  { value: "may_jun", label: "May/Jun" },
  { value: "oct_nov", label: "Oct/Nov" },
  { value: "other", label: "Other" },
];
/** The three exam series shown in the coverage grid, earliest first. */
export const GRID_SERIES: Series[] = ["feb_mar", "may_jun", "oct_nov"];
export const seriesLabel = (s: Series) => SERIES.find((x) => x.value === s)?.label ?? s;

export interface PastPaper {
  id: string;
  subject_name: string;
  year: number;
  series: Series;
  paper: string;
  score: number | null;
  max_score: number | null;
  done_on: string;
}

export const percentOf = (p: Pick<PastPaper, "score" | "max_score">): number | null =>
  p.score !== null && p.max_score ? Math.min(1, Math.max(0, Number(p.score) / Number(p.max_score))) : null;

export type PaperInput = Omit<PastPaper, "id">;

/** Validate what the form sends. Returns the clean row or a message to show. */
export function cleanPaper(raw: Record<string, unknown>, nowYear = new Date().getFullYear()): { ok: true; paper: PaperInput } | { ok: false; error: string } {
  const subject = typeof raw.subject_name === "string" ? raw.subject_name.trim().slice(0, 80) : "";
  if (!subject) return { ok: false, error: "Pick a subject." };
  const year = Number(raw.year);
  if (!Number.isInteger(year) || year < 2000 || year > nowYear) return { ok: false, error: `Year must be between 2000 and ${nowYear}.` };
  const series = SERIES.some((s) => s.value === raw.series) ? (raw.series as Series) : null;
  if (!series) return { ok: false, error: "Pick the exam series." };
  const paper = typeof raw.paper === "string" ? raw.paper.trim().slice(0, 12) : "";
  if (!paper) return { ok: false, error: "Add the paper number, for example 12 or 2." };
  const num = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));
  const score = num(raw.score);
  const max = num(raw.max_score);
  if ((score === null) !== (max === null)) return { ok: false, error: "Add both your score and the total, or leave both empty." };
  if (score !== null && max !== null) {
    if (!Number.isFinite(score) || !Number.isFinite(max) || score < 0 || max <= 0) return { ok: false, error: "Scores must be positive numbers." };
    if (score > max) return { ok: false, error: "Your score can't be more than the total." };
  }
  const done = typeof raw.done_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.done_on) ? raw.done_on : new Date().toISOString().slice(0, 10);
  return { ok: true, paper: { subject_name: subject, year, series, paper, score, max_score: max, done_on: done } };
}

export interface GridCell {
  series: Series;
  papers: PastPaper[];
  best: number | null;
}

/** Year × series grid for one subject, newest year first. */
export function coverage(papers: PastPaper[], subject: string, years: number[]): { year: number; cells: GridCell[] }[] {
  const mine = papers.filter((p) => p.subject_name === subject);
  return [...years]
    .sort((a, b) => b - a)
    .map((year) => ({
      year,
      cells: GRID_SERIES.map((series) => {
        const here = mine.filter((p) => p.year === year && p.series === series);
        const scores = here.map(percentOf).filter((x): x is number => x !== null);
        return { series, papers: here, best: scores.length ? Math.max(...scores) : null };
      }),
    }));
}

/** The most recent series in the last `span` years with nothing logged for this subject. */
export function nextToTry(papers: PastPaper[], subject: string, now = new Date(), span = 6): { year: number; series: Series } | null {
  const done = new Set(papers.filter((p) => p.subject_name === subject).map((p) => `${p.year}:${p.series}`));
  const newest = now.getFullYear() - 1;
  for (let year = newest; year > newest - span; year--) {
    for (const series of [...GRID_SERIES].reverse()) {
      if (!done.has(`${year}:${series}`)) return { year, series };
    }
  }
  return null;
}

/** Scored papers for one subject in the order they were done (for the trend). */
export function trend(papers: PastPaper[], subject: string): { label: string; value: number }[] {
  return papers
    .filter((p) => p.subject_name === subject && percentOf(p) !== null)
    .sort((a, b) => a.done_on.localeCompare(b.done_on))
    .map((p) => ({ label: `${seriesLabel(p.series)} ${p.year} P${p.paper}`, value: percentOf(p)! }));
}

export function summary(papers: PastPaper[]) {
  const scored = papers.map(percentOf).filter((x): x is number => x !== null);
  return {
    count: papers.length,
    subjects: new Set(papers.map((p) => p.subject_name)).size,
    average: scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null,
  };
}
