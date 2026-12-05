import { describe, expect, it } from "vitest";
import { cleanPaper, coverage, nextToTry, percentOf, summary, trend, type PastPaper } from "../../lib/papers";

const p = (o: Partial<PastPaper>): PastPaper => ({ id: Math.random().toString(), subject_name: "Physics", year: 2024, series: "may_jun", paper: "42", score: null, max_score: null, done_on: "2026-11-01", ...o });

describe("cleanPaper", () => {
  const base = { subject_name: "Physics", year: "2024", series: "oct_nov", paper: "42", score: "", max_score: "" };
  it("accepts a paper without a score", () => {
    const r = cleanPaper(base, 2026);
    expect(r.ok && r.paper).toMatchObject({ subject_name: "Physics", year: 2024, series: "oct_nov", paper: "42", score: null, max_score: null });
  });
  it("needs both score and total, and score ≤ total", () => {
    expect(cleanPaper({ ...base, score: "30" }, 2026)).toEqual({ ok: false, error: expect.stringMatching(/both/) });
    expect(cleanPaper({ ...base, score: "90", max_score: "80" }, 2026)).toEqual({ ok: false, error: expect.stringMatching(/more than the total/) });
    expect(cleanPaper({ ...base, score: "60", max_score: "80" }, 2026).ok).toBe(true);
  });
  it("rejects future years, unknown series and empty fields", () => {
    expect(cleanPaper({ ...base, year: "2031" }, 2026).ok).toBe(false);
    expect(cleanPaper({ ...base, series: "jan" }, 2026).ok).toBe(false);
    expect(cleanPaper({ ...base, paper: "  " }, 2026).ok).toBe(false);
    expect(cleanPaper({ ...base, subject_name: "" }, 2026).ok).toBe(false);
  });
});

describe("tracker maths", () => {
  const papers = [
    p({ year: 2025, series: "oct_nov", score: 50, max_score: 80, done_on: "2026-10-01" }),
    p({ year: 2025, series: "oct_nov", paper: "41", score: 70, max_score: 80, done_on: "2026-10-05" }),
    p({ year: 2025, series: "may_jun", done_on: "2026-10-03" }),
    p({ subject_name: "Chemistry", year: 2025, series: "oct_nov", score: 20, max_score: 40, done_on: "2026-10-02" }),
  ];
  it("percent is clamped and null without a score", () => {
    expect(percentOf({ score: 30, max_score: 40 })).toBe(0.75);
    expect(percentOf({ score: null, max_score: 40 })).toBeNull();
  });
  it("coverage keeps the best score per cell, newest year first", () => {
    const grid = coverage(papers, "Physics", [2024, 2025]);
    expect(grid.map((r) => r.year)).toEqual([2025, 2024]);
    const octNov = grid[0].cells.find((c) => c.series === "oct_nov")!;
    expect(octNov.papers).toHaveLength(2);
    expect(octNov.best).toBe(0.875);
    expect(grid[0].cells.find((c) => c.series === "may_jun")!.best).toBeNull();
    expect(grid[1].cells.every((c) => c.papers.length === 0)).toBe(true);
  });
  it("suggests the newest series not yet logged", () => {
    const now = new Date("2026-11-30T10:00:00Z");
    expect(nextToTry(papers, "Physics", now)).toEqual({ year: 2025, series: "feb_mar" });
    expect(nextToTry([], "Physics", now)).toEqual({ year: 2025, series: "oct_nov" });
  });
  it("trend is in the order done, scored papers only", () => {
    expect(trend(papers, "Physics").map((t) => t.value)).toEqual([0.625, 0.875]);
  });
  it("summary counts papers and subjects", () => {
    expect(summary(papers)).toEqual({ count: 4, subjects: 2, average: (0.625 + 0.875 + 0.5) / 3 });
  });
});
