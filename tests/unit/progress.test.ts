import { describe, expect, it } from "vitest";
import { beforeAfter, delta, gapStatus, gaps, nextGoal, timeSplit, timeline, type MockRow } from "../../lib/progress";

const name = (id: string | null) => (id === "p" ? "Physics" : id === "c" ? "Chemistry" : "General");
const mocks: MockRow[] = [
  { taken_at: "2026-10-01T10:00:00Z", score: 24, max_score: 40, subject_id: "p", topic_breakdown: [{ topic: "Forces", correct: 2, total: 10 }, { topic: "Waves", correct: 9, total: 10 }] },
  { taken_at: "2026-11-01T10:00:00Z", score: 30, max_score: 40, subject_id: "p", topic_breakdown: [{ topic: "forces ", correct: 6, total: 10 }, { topic: "Waves", correct: 9, total: 10 }] },
  { taken_at: "2026-11-20T10:00:00Z", score: 34, max_score: 40, subject_id: "p", topic_breakdown: [{ topic: "Forces", correct: 9, total: 10 }, { topic: "Energy", correct: 3, total: 10 }] },
];

describe("progress", () => {
  it("before and after needs two mocks and reports the change in points", () => {
    expect(beforeAfter(mocks.slice(0, 1))).toBeNull();
    expect(beforeAfter(mocks)).toEqual({ first: { pct: 0.6, date: "2026-10-01T10:00:00Z" }, latest: { pct: 0.85, date: "2026-11-20T10:00:00Z" }, change: 25 });
  });
  it("gap status: closed, improved, kept, slipped, open", () => {
    expect(gapStatus(0.2, 0.9, 3)).toBe("closed");
    expect(gapStatus(0.4, 0.6, 2)).toBe("improved");
    expect(gapStatus(0.9, 0.85, 2)).toBe("kept");
    expect(gapStatus(0.7, 0.5, 2)).toBe("slipped");
    expect(gapStatus(0.5, 0.55, 2)).toBe("open");
    expect(gapStatus(0.3, 0.3, 1)).toBe("open");
  });
  it("tracks each topic from first to latest, biggest gaps first, case-insensitive", () => {
    const g = gaps(mocks, name);
    expect(g.map((x) => `${x.topic}:${x.status}`)).toEqual(["Energy:open", "Forces:closed", "Waves:kept"]);
    expect(g.find((x) => x.topic === "Forces")).toMatchObject({ first: 0.2, latest: 0.9, seen: 3 });
  });
  it("timeline is newest first across mocks, won-back marks and papers", () => {
    const t = timeline(
      {
        mocks,
        wonBack: [{ won_back_at: "2026-11-25T10:00:00Z", marks_lost: 2, subject_name: "Physics" }],
        papers: [{ id: "x", subject_name: "Chemistry", year: 2025, series: "oct_nov", paper: "42", score: 60, max_score: 80, done_on: "2026-11-22" }],
      },
      name,
    );
    expect(t.map((e) => e.title)).toEqual(["Won back 2 marks in Physics", "Logged Chemistry Oct/Nov 2025 P42", "Physics mock marked", "Physics mock marked", "Physics mock marked"]);
    expect(t[1].detail).toBe("75%");
  });
  it("deltas are honest: nothing to compare gives null", () => {
    expect(delta(72.4, 68.1, "points")).toEqual({ text: "+4 pts", up: true });
    expect(delta(5, 0, "percent")).toBeNull();
    expect(delta(90, 120, "percent")).toEqual({ text: "-25%", up: false });
  });
  it("time splits focus and added time since a day", () => {
    const s = timeSplit([{ minutes: 25, kind: "focus", ended_at: "2026-11-30T08:00:00Z" }, { minutes: 40, kind: "manual", ended_at: "2026-11-30T09:00:00Z" }, { minutes: 50, kind: "manual", ended_at: "2026-10-30T09:00:00Z" }], "2026-11-01");
    expect(s).toEqual({ focus: 25, manual: 40, total: 65, label: "1 h 5 min" });
  });
  it("the next goal is the weakest open gap", () => {
    expect(nextGoal(gaps(mocks, name), true).title).toBe("Close the gap in Energy");
    expect(nextGoal(gaps(mocks, name), true).topic?.name).toBe("Energy");
    expect(nextGoal([], false).topic).toBeUndefined();
    expect(nextGoal([], false).title).toBe("Take your first mock");
  });
});
