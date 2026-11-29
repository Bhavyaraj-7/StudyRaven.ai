/**
 * Win back your marks: spaced retries of every dropped mark. Pure rules,
 * unit-tested; routes in app/api/winback.
 *
 * Gaps between reviews, in days. A mistake first comes back a day after the
 * mock. Earning the marks moves it to the next gap; missing them starts it
 * again tomorrow. Earning them at the last gap means it's mastered.
 */
export const GAPS_DAYS = [1, 3, 7, 21] as const;
const DAY = 86_400_000;

export interface MistakeState {
  review_step: number;
  won_back_at: string | null;
  marks_lost: number;
  max_marks: number | null;
}

/** The marks a retry must earn: the question's total if known, else the marks lost. */
export function targetMarks(m: Pick<MistakeState, "marks_lost" | "max_marks">): number {
  return Math.max(1, m.max_marks ?? m.marks_lost);
}

export interface Outcome {
  review_step: number;
  next_review_at: string | null;
  fixed: boolean;
  /** True the first time this mistake is won back: the counter goes up. */
  firstWin: boolean;
}

export function afterAttempt(m: MistakeState, earned: number, now: Date): Outcome {
  const won = earned >= targetMarks(m);
  if (!won) {
    return { review_step: 0, next_review_at: new Date(now.getTime() + GAPS_DAYS[0] * DAY).toISOString(), fixed: false, firstWin: false };
  }
  const step = Math.min(m.review_step, GAPS_DAYS.length - 1) + 1;
  const mastered = step >= GAPS_DAYS.length;
  return {
    review_step: step,
    next_review_at: mastered ? null : new Date(now.getTime() + GAPS_DAYS[step] * DAY).toISOString(),
    fixed: mastered,
    firstWin: m.won_back_at === null,
  };
}

/** Plain-words timing for the student ("tomorrow", "in 3 days"). */
export function whenNext(nextIso: string | null, now: Date): string {
  if (!nextIso) return "Mastered";
  const days = Math.round((new Date(nextIso).getTime() - now.getTime()) / DAY);
  if (days <= 0) return "today";
  return days === 1 ? "tomorrow" : `in ${days} days`;
}
