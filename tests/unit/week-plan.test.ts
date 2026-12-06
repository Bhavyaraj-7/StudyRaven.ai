import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanPlan, readSavedPlan, savePlan, PLAN_DAYS } from "@/lib/week-plan";
import { cleanWeakest } from "@/lib/weakest";

describe("cleanPlan", () => {
  it("keeps good days and tidies tasks", () => {
    expect(
      cleanPlan([
        { day: " Mon ", tasks: [{ title: "  Solve 10   circuit questions ", subject: "Physics", minutes: "40" }] },
        { day: "Tue", tasks: [{ title: "Moles recall", minutes: 900 }, { title: "Organic", subject: "Chemistry", minutes: 1 }, { title: "" }] },
      ]),
    ).toEqual([
      { day: "Mon", tasks: [{ title: "Solve 10 circuit questions", subject: "Physics", minutes: 40 }] },
      {
        day: "Tue",
        tasks: [
          { title: "Moles recall", subject: "", minutes: 240 },
          { title: "Organic", subject: "Chemistry", minutes: 5 },
        ],
      },
    ]);
  });

  it("defaults missing minutes and drops days with nothing usable", () => {
    expect(cleanPlan([{ day: "Wed", tasks: [{ title: "Essay plan", minutes: "lots" }] }])?.[0].tasks[0].minutes).toBe(30);
    expect(cleanPlan([{ day: "Thu", tasks: [] }, { tasks: [{ title: "No day" }] }, null, "Fri"])).toBeNull();
    expect(cleanPlan({ plan: [] })).toBeNull();
    expect(cleanPlan(undefined)).toBeNull();
  });

  it("caps a plan at 7 days of 6 tasks", () => {
    const day = (d: number) => ({ day: `Day ${d}`, tasks: Array.from({ length: 9 }, (_, i) => ({ title: `Task ${i}`, minutes: 30 })) });
    const p = cleanPlan(Array.from({ length: 10 }, (_, d) => day(d)))!;
    expect(p).toHaveLength(7);
    expect(p[0].tasks).toHaveLength(6);
  });
});

describe("saved plans", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const plan = [{ day: "Mon", tasks: [{ title: "Past paper 2", subject: "Maths", minutes: 45 }] }];
  const now = Date.parse("2026-12-06T10:00:00Z");

  it("keeps a plan for a week, per student", () => {
    savePlan("u1", plan, now);
    expect(readSavedPlan("u1", now + 3 * 86_400_000)?.plan).toEqual(plan);
    expect(readSavedPlan("u2", now)).toBeNull();
    expect(readSavedPlan("u1", now + PLAN_DAYS * 86_400_000 + 1)).toBeNull();
  });

  it("ignores broken or tampered storage", () => {
    store.set("sr-week-plan:u1", "{not json");
    expect(readSavedPlan("u1", now)).toBeNull();
    store.set("sr-week-plan:u1", JSON.stringify({ plan: "x", made: new Date(now).toISOString() }));
    expect(readSavedPlan("u1", now)).toBeNull();
    store.set("sr-week-plan:u1", JSON.stringify({ plan, made: "2099-01-01T00:00:00Z" }));
    expect(readSavedPlan("u1", now)).toBeNull();
  });

  it("still returns the plan when storage is unavailable", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(savePlan("u1", plan, now).plan).toEqual(plan);
    expect(readSavedPlan("u1", now)).toBeNull();
  });
});


describe("cleanWeakest", () => {
  it("keeps up to five named topics and drops junk", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ topic: `T${i}`, reason: "r", fix: "f" }));
    expect(cleanWeakest({ weakest: many })).toHaveLength(5);
    expect(cleanWeakest({ weakest: [{ topic: "  Moles ", reason: 3, fix: "Redo Q4" }, { reason: "no topic" }, null] })).toEqual([
      { topic: "Moles", reason: "", fix: "Redo Q4" },
    ]);
    expect(cleanWeakest({ weakest: "x" })).toEqual([]);
    expect(cleanWeakest(null)).toEqual([]);
  });
});
