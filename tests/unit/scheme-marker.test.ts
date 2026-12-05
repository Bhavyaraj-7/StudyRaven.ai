import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseAdmin: () => ({}) }));

import { blankMark, cacheKey, clampMarks, mapLimit, markAgainstScheme, type MarkCache, type SchemeMark } from "@/lib/marking/scheme-marker";
import { droppedMarks, schemeFor, totalMarks, type QuestionReceipt } from "@/lib/marking/paper";

const Q = {
  questionText: "State Newton's second law.",
  maxMarks: 2,
  schemeAnswer: "Resultant force is proportional to rate of change of momentum / F = ma; direction of acceleration is the direction of the force",
  answer: "Force equals mass times acceleration, F = ma.",
};

function memoryCache(): MarkCache & { store: Map<string, SchemeMark> } {
  const store = new Map<string, SchemeMark>();
  return { store, get: async (k) => store.get(k) ?? null, set: async (k, v) => void store.set(k, v) };
}

function fakeChat(reply: { marks: number; hit?: string[]; missed?: string[]; why?: string }) {
  return vi.fn(async () => ({
    data: { hit: [], missed: [], why: "", ...reply },
    model: "test-model",
    usage: { promptTokens: 100, completionTokens: 20 },
  })) as never;
}

describe("same answer, same mark", () => {
  it("marks once, then returns the stored verdict without asking the AI again", async () => {
    const cache = memoryCache();
    const chat = fakeChat({ marks: 1, hit: ["F = ma"], missed: ["direction of acceleration"], why: "Didn't give the direction." });
    const first = await markAgainstScheme(Q, { cache, chat });
    const second = await markAgainstScheme({ ...Q, answer: "  Force equals mass times acceleration,\n F = ma. " }, { cache, chat });
    expect((chat as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(1);
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(second.marks).toBe(first.marks);
    expect(second.missed).toEqual(["direction of acceleration"]);
  });

  it("asks at temperature 0", async () => {
    const chat = fakeChat({ marks: 2 });
    await markAgainstScheme(Q, { chat });
    const opts = (chat as unknown as { mock: { calls: unknown[][] } }).mock.calls[0][3] as { temperature: number };
    expect(opts.temperature).toBe(0);
  });

  it("treats a different answer, scheme or letter case as a different fingerprint", () => {
    expect(cacheKey(Q)).not.toBe(cacheKey({ ...Q, answer: "F = ma only" }));
    expect(cacheKey(Q)).not.toBe(cacheKey({ ...Q, schemeAnswer: "F = ma" }));
    expect(cacheKey({ ...Q, answer: "CO" })).not.toBe(cacheKey({ ...Q, answer: "Co" }));
    expect(cacheKey(Q)).toBe(cacheKey({ ...Q, answer: `  ${Q.answer.replace(/ /g, "  ")}\n` }));
  });

  it("never asks the AI about a blank answer", async () => {
    const chat = fakeChat({ marks: 2 });
    const r = await markAgainstScheme({ ...Q, answer: "   " }, { chat });
    expect(r.marks).toBe(0);
    expect(r.why).toBe("No answer was given.");
    expect((chat as unknown as { mock: { calls: unknown[] } }).mock.calls).toHaveLength(0);
    expect(blankMark(Q).missed).toHaveLength(1);
  });

  it("caps and rounds whatever the AI says", async () => {
    expect(clampMarks(7, 2)).toBe(2);
    expect(clampMarks(-1, 2)).toBe(0);
    expect(clampMarks(1.4, 2)).toBe(1);
    expect(clampMarks(Number.NaN, 2)).toBe(0);
    const r = await markAgainstScheme(Q, { chat: fakeChat({ marks: 9, missed: ["x"], why: "y" }) });
    expect(r).toMatchObject({ marks: 2, missed: [], why: "" });
  });

  it("still marks when the store is unavailable", async () => {
    const broken: MarkCache = { get: async () => { throw new Error("no table"); }, set: async () => { throw new Error("no table"); } };
    const r = await markAgainstScheme(Q, { cache: broken, chat: fakeChat({ marks: 1 }) });
    expect(r.marks).toBe(1);
  });
});

describe("paper totals and the error journal", () => {
  const receipts: QuestionReceipt[] = [
    { q: 1, marks: 2, max: 2, hit: ["a", "b"], missed: [], why: "", cached: false },
    { q: 2, marks: 1, max: 3, hit: ["a"], missed: ["b", "c"], why: "Two steps missing.", cached: true },
    { q: 3, marks: 0, max: 1, hit: [], missed: ["a"], why: "No answer was given.", cached: false },
  ];
  it("adds up the paper from per-question marks", () => expect(totalMarks(receipts)).toBe(3));
  it("journals every question that lost marks, blanks included", () => {
    const dropped = droppedMarks(
      [{ q: 1, text: "Q1", marks: 2 }, { q: 2, text: "Q2", marks: 3 }, { q: 3, text: "Q3", marks: 1 }],
      [{ q: 2, answer: "scheme 2", marks: 3 }],
      { "2": "my answer" },
      receipts,
    );
    expect(dropped.map((d) => [d.question, d.marks_lost, d.your_answer])).toEqual([
      ["Q2", 2, "my answer"],
      ["Q3", 1, ""],
    ]);
    expect(dropped[1].correct_answer).toBe(schemeFor([], 3));
  });
});

describe("mapLimit", () => {
  it("keeps order and never runs more than the limit at once", async () => {
    let running = 0;
    let peak = 0;
    const out = await mapLimit([5, 1, 4, 2, 3], 2, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, n));
      running--;
      return n * 10;
    });
    expect(out).toEqual([50, 10, 40, 20, 30]);
    expect(peak).toBeLessThanOrEqual(2);
  });
});
