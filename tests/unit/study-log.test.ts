import { describe, expect, it } from "vitest";
import { activityByDay, currentStreak, heatmap, hoursAndMinutes, istDay, level, minutesBySubject, weekStart } from "../../lib/study-log";
import { toICS } from "../../lib/ics";

const now = new Date("2026-11-30T12:00:00Z"); // Monday, 17:30 IST

describe("study log", () => {
  it("uses India days", () => {
    expect(istDay("2026-11-29T20:00:00Z")).toBe("2026-11-30"); // 01:30 IST next day
    expect(weekStart(now)).toBe("2026-11-30");
    expect(weekStart(new Date("2026-12-06T10:00:00Z"))).toBe("2026-11-30");
  });
  const map = activityByDay({
    sessions: [
      { minutes: 25, subject_name: "Physics", kind: "focus", ended_at: "2026-11-30T08:00:00Z" },
      { minutes: 50, subject_name: "Physics", kind: "manual", ended_at: "2026-11-29T08:00:00Z" },
      { minutes: 40, subject_name: null, kind: "manual", ended_at: "2026-11-29T09:00:00Z" },
    ],
    mocks: ["2026-11-28T05:00:00Z"],
    drills: ["2026-11-28"],
    papers: ["2026-11-20"],
  });
  it("adds up minutes and things done per day", () => {
    expect(map.get("2026-11-29")).toEqual({ minutes: 90, items: 2 });
    expect(map.get("2026-11-28")).toEqual({ minutes: 0, items: 2 });
  });
  it("levels: any activity shows, minutes make it darker", () => {
    expect(level(undefined)).toBe(0);
    expect(level({ minutes: 0, items: 1 })).toBe(1);
    expect(level({ minutes: 25, items: 1 })).toBe(2);
    expect(level({ minutes: 90, items: 2 })).toBe(3);
    expect(level({ minutes: 150, items: 4 })).toBe(4);
  });
  it("heatmap is Monday-first, ends this week, marks the future", () => {
    const cols = heatmap(map, 12, now);
    expect(cols).toHaveLength(12);
    expect(cols[11][0].day).toBe("2026-11-30");
    expect(cols[11][0].level).toBe(2);
    expect(cols[11][1].future).toBe(true);
    expect(cols[10][6]).toMatchObject({ day: "2026-11-29", level: 3 });
  });
  it("streak counts consecutive days", () => {
    expect(currentStreak(map, now)).toBe(3);
    expect(currentStreak(map, new Date("2026-12-02T12:00:00Z"))).toBe(0);
  });
  it("minutes by subject this week", () => {
    expect(minutesBySubject([{ minutes: 25, subject_name: "Physics", kind: "focus", ended_at: "2026-11-30T08:00:00Z" }, { minutes: 50, subject_name: "Physics", kind: "manual", ended_at: "2026-11-29T08:00:00Z" }], "2026-11-30")).toEqual([{ label: "Physics", value: 25 }]);
    expect(hoursAndMinutes(25)).toBe("25 min");
    expect(hoursAndMinutes(125)).toBe("2 h 5 min");
    expect(hoursAndMinutes(120)).toBe("2 h");
  });
});

describe("calendar file", () => {
  const ics = toICS(
    [
      { uid: "exam-1", title: "Physics exam, paper 4; good luck", date: "2027-05-12", description: "From StudyRavenAI" },
      { uid: "bad", title: "x", date: "soon" },
    ],
    new Date("2026-11-30T12:00:00Z"),
  );
  it("writes all-day events with CRLF and escaped text", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270512\r\nDTEND;VALUE=DATE:20270513");
    expect(ics).toContain("SUMMARY:Physics exam\\, paper 4\; good luck");
    expect(ics).toContain("DTSTAMP:20261130T120000Z");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });
  it("folds long lines at 75 octets", () => {
    const long = toICS([{ uid: "l", title: "A".repeat(200), date: "2027-01-01" }]);
    for (const line of long.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
