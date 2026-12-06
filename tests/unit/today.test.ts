import { describe, expect, it } from "vitest";
import { buildToday, type TodayInput } from "../../lib/today";

const base: TodayInput = { due: { count: 0, marks: 0 }, attemptsToday: 0, drillToday: false, focusMinutesToday: 0, paperToday: false, nextExam: null, nextPaper: null };

describe("today plan", () => {
  it("a quiet day: drill and one focus session", () => {
    const t = buildToday(base);
    expect(t.items.map((x) => x.key)).toEqual(["drill", "focus"]);
    expect(t.minutesLeft).toBe(30);
    expect(t.items[1].title).toBe("One 25-minute focus session");
  });
  it("calls a queue of only won-back questions a review", () => {
    const t = buildToday({ ...base, due: { count: 2, marks: 0 } });
    expect(t.items[0]).toMatchObject({ key: "winback", title: "Review 2 questions you won back", done: false });
  });

  it("marks due in Win back come first", () => {
    const t = buildToday({ ...base, due: { count: 2, marks: 5 }, nextExam: { subject: "Physics", days: 90 } });
    expect(t.items[0]).toMatchObject({ key: "winback", title: "Win back 5 marks", detail: "2 questions are due. Retry each once.", minutes: 6, done: false });
    expect(t.items[2].title).toBe("25 minutes of Physics");
  });
  it("caught up on Win back today shows as done", () => {
    const t = buildToday({ ...base, attemptsToday: 1 });
    expect(t.items[0]).toMatchObject({ title: "Win back: all caught up", done: true });
  });
  it("within 30 days of an exam, a past paper replaces the focus session", () => {
    const t = buildToday({ ...base, nextExam: { subject: "Chemistry", days: 9 }, nextPaper: { year: 2025, series: "oct_nov" } });
    expect(t.items.map((x) => x.key)).toEqual(["drill", "paper"]);
    expect(t.items[1]).toMatchObject({ title: "Past paper: Oct/Nov 2025", detail: "Chemistry exam in 9 days. Mark it with the scheme, then log it." });
  });
  it("ticks come from real activity and shrink the minutes left", () => {
    const t = buildToday({ ...base, drillToday: true, focusMinutesToday: 25 });
    expect(t.done).toBe(2);
    expect(t.minutesLeft).toBe(0);
    expect(buildToday({ ...base, focusMinutesToday: 20 }).items[1].done).toBe(false);
  });
});

describe("greeting", () => {
  it("uses India time, not the server's UTC clock", async () => {
    const { greeting } = await import("../../lib/utils");
    expect(greeting(new Date("2026-12-03T02:00:00Z"))).toBe("Good morning"); // 07:30 IST
    expect(greeting(new Date("2026-12-03T08:00:00Z"))).toBe("Good afternoon"); // 13:30 IST
    expect(greeting(new Date("2026-12-03T14:00:00Z"))).toBe("Good evening"); // 19:30 IST
  });
});
