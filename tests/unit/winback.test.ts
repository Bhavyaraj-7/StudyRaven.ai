import { describe, expect, it, vi } from "vitest";
import { GAPS_DAYS, afterAttempt, targetMarks, whenNext } from "@/lib/winback";

vi.mock("@/lib/supabase-server", () => ({ supabaseAdmin: () => ({}) }));
vi.mock("@/lib/subscription", () => ({ isProUser: async () => false }));
const { DAILY_LIMITS } = await import("@/lib/rate-limit");

const now = new Date("2026-11-30T10:00:00Z");
const days = (iso: string | null) => (iso ? Math.round((Date.parse(iso) - now.getTime()) / 86_400_000) : null);
const fresh = { review_step: 0, won_back_at: null, marks_lost: 2, max_marks: 3 };

describe("win back your marks", () => {
  it("needs the question's full marks, or the marks lost for older entries", () => {
    expect(targetMarks({ marks_lost: 2, max_marks: 3 })).toBe(3);
    expect(targetMarks({ marks_lost: 2, max_marks: null })).toBe(2);
    expect(targetMarks({ marks_lost: 0, max_marks: null })).toBe(1);
  });

  it("walks the 1, 3, 7, 21 day gaps and is mastered after the last", () => {
    expect(GAPS_DAYS).toEqual([1, 3, 7, 21]);
    let state = { ...fresh };
    const gaps: (number | null)[] = [];
    for (let i = 0; i < 4; i++) {
      const o = afterAttempt(state, 3, now);
      gaps.push(days(o.next_review_at));
      state = { ...state, review_step: o.review_step, won_back_at: state.won_back_at ?? now.toISOString() };
      if (i === 3) expect(o.fixed).toBe(true);
    }
    expect(gaps).toEqual([3, 7, 21, null]);
  });

  it("counts a mistake as won back only the first time", () => {
    expect(afterAttempt(fresh, 3, now).firstWin).toBe(true);
    expect(afterAttempt({ ...fresh, review_step: 1, won_back_at: "2026-11-20T00:00:00Z" }, 3, now).firstWin).toBe(false);
  });

  it("brings a miss back tomorrow from the start", () => {
    const o = afterAttempt({ ...fresh, review_step: 2 }, 2, now);
    expect(o).toMatchObject({ review_step: 0, fixed: false, firstWin: false });
    expect(days(o.next_review_at)).toBe(1);
  });

  it("says when it's back in plain words", () => {
    expect(whenNext(null, now)).toBe("Mastered");
    expect(whenNext(new Date(now.getTime() + 86_400_000).toISOString(), now)).toBe("tomorrow");
    expect(whenNext(new Date(now.getTime() + 7 * 86_400_000).toISOString(), now)).toBe("in 7 days");
  });

  it("gives free students three retries a day", () => {
    expect(DAILY_LIMITS.winback.free).toBe(3);
    expect(DAILY_LIMITS.winback.pro).toBeGreaterThan(3);
  });
});
