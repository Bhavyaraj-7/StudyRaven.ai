import { describe, expect, it } from "vitest";
import { boardFromGoal, initials, milestones, targetFromGoal } from "../../lib/milestones";

describe("profile milestones", () => {
  const ms = milestones({
    mocks: [
      { taken_at: "2026-10-01T10:00:00Z", score: 20, max_score: 40 },
      { taken_at: "2026-11-01T10:00:00Z", score: 34, max_score: 40 },
    ],
    wonBack: [
      { won_back_at: "2026-11-10T10:00:00Z", marks_lost: 6 },
      { won_back_at: "2026-11-05T10:00:00Z", marks_lost: 2 },
      { won_back_at: "2026-11-20T10:00:00Z", marks_lost: 3 },
    ],
    papers: [],
    studyMinutes: 150,
    streak: 3,
  });
  const get = (k: string) => ms.find((m) => m.key === k)!;
  it("earned milestones carry the date they happened", () => {
    expect(get("first-mock")).toMatchObject({ earned: true, date: "2026-10-01T10:00:00Z" });
    expect(get("first-winback")).toMatchObject({ earned: true, date: "2026-11-05T10:00:00Z" });
    expect(get("ten-winback")).toMatchObject({ earned: true, date: "2026-11-20T10:00:00Z", progress: 1 });
    expect(get("eighty")).toMatchObject({ earned: true, date: "2026-11-01T10:00:00Z" });
  });
  it("unearned ones show what's left, never a fake date", () => {
    expect(get("first-paper")).toMatchObject({ earned: false, date: null });
    expect(get("week-streak")).toMatchObject({ earned: false, detail: "3 of 7 days right now" });
    expect(get("ten-hours")).toMatchObject({ earned: false, detail: "2 of 10 hours", progress: 0.25 });
    expect(get("five-mocks")).toMatchObject({ earned: false, progress: 0.4 });
  });
  it("reads the board and target from the onboarding goal", () => {
    expect(boardFromGoal("Goal: target grade 8 · Pearson Edexcel")).toBe("Pearson Edexcel");
    expect(targetFromGoal("Goal: target grade A* · Cambridge IGCSE")).toBe("A*");
    expect(boardFromGoal(null)).toBeNull();
    expect(initials("Riya Sharma Rao")).toBe("RS");
    expect(initials("")).toBe("?");
  });
});
