import { describe, expect, it } from "vitest";
import { byCampaign, bySource, change, cohorts, daily, dayRange, funnel, istDay, mrrEstimate, weeklyActive, type Student, type Sub } from "../../lib/analytics/metrics";

const now = new Date("2026-12-02T06:00:00Z"); // a Wednesday in IST

describe("admin metrics", () => {
  it("counts per IST day, with zero days kept", () => {
    expect(istDay("2026-11-30T20:00:00Z")).toBe("2026-12-01"); // 1:30am IST
    const range = dayRange(now, 3);
    expect(range).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(daily(["2026-11-30T20:00:00Z", "2026-12-01T05:00:00Z"], range).map((d) => d.value)).toEqual([0, 2, 0]);
  });
  it("estimates monthly revenue from active Pro plans only", () => {
    const subs: Sub[] = [
      { user_id: "a", plan: "pro", status: "active", billing_cycle: "monthly", created_at: "" },
      { user_id: "b", plan: "pro", status: "active", billing_cycle: "yearly", created_at: "" },
      { user_id: "c", plan: "pro", status: "cancelled", billing_cycle: "monthly", created_at: "" },
    ];
    expect(mrrEstimate(subs)).toBe(Math.round(299 + 2499 / 12));
  });
  it("works out the step-to-step funnel", () => {
    const f = funnel([{ label: "Visits", value: 1000 }, { label: "Sign-ups", value: 50 }, { label: "Pro", value: 5 }]);
    expect(f.map((s) => s.fromPrevious)).toEqual([null, 0.05, 0.1]);
    expect(funnel([{ label: "a", value: 0 }, { label: "b", value: 0 }])[1].fromPrevious).toBeNull();
  });
  it("credits sign-ups and Pro to the first source and campaign", () => {
    const students: Student[] = [
      { id: "1", created_at: "", grade: 10, acquisition: { source: "chatgpt" } },
      { id: "2", created_at: "", grade: 10, acquisition: { source: "chatgpt", campaign: "diwali" } },
      { id: "3", created_at: "", grade: null, acquisition: null },
    ];
    const subs: Sub[] = [{ user_id: "2", plan: "pro", status: "active", billing_cycle: "monthly", created_at: "" }];
    expect(bySource(students, subs)[0]).toMatchObject({ source: "chatgpt", label: "ChatGPT", group: "AI assistants", signups: 2, pro: 1 });
    expect(bySource(students, subs)[1]).toMatchObject({ label: "Not recorded", signups: 1 });
    expect(byCampaign(students, subs)).toEqual([{ campaign: "diwali", signups: 1, pro: 1 }]);
  });
  it("counts weekly actives and cohort retention without inventing future weeks", () => {
    const students: Student[] = [
      { id: "a", created_at: "2026-11-23T05:00:00Z", grade: 10, acquisition: null },
      { id: "b", created_at: "2026-11-24T05:00:00Z", grade: 10, acquisition: null },
    ];
    const activity = [
      { user_id: "a", at: "2026-11-23T06:00:00Z" },
      { user_id: "b", at: "2026-11-25T06:00:00Z" },
      { user_id: "a", at: "2026-12-01T06:00:00Z" },
    ];
    expect(weeklyActive(activity, 2, now)).toEqual([
      { week: "2026-11-23", value: 2 },
      { week: "2026-11-30", value: 1 },
    ]);
    const [c] = cohorts(students, activity, 3, now);
    expect(c).toEqual({ week: "2026-11-23", size: 2, retained: [1, 0.5, null] });
  });
  it("reports change only when there is a base", () => {
    expect(change(15, 10)).toBe(0.5);
    expect(change(3, 0)).toBeNull();
  });
});
