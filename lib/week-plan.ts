import type { DayPlan } from "@/types";

/** Longest test schedule sent to the AI (typed or read from a file). */
export const SCHEDULE_MAX = 4000;
/** How long Home keeps showing a plan before making a new one. */
export const PLAN_DAYS = 7;

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * Checks a plan from the AI (or from this device's storage) and tidies it:
 * 1 to 7 days, each with 1 to 6 tasks that have a title. Minutes are kept
 * between 5 and 240 (30 if missing). Returns null if nothing usable is left.
 */
export function cleanPlan(raw: unknown): DayPlan[] | null {
  if (!Array.isArray(raw)) return null;
  const days: DayPlan[] = [];
  for (const d of raw.slice(0, 7)) {
    if (!d || typeof d !== "object") continue;
    const { day, tasks } = d as { day?: unknown; tasks?: unknown };
    const name = clip(day, 24);
    if (!name || !Array.isArray(tasks)) continue;
    const clean = tasks
      .slice(0, 6)
      .map((t) => {
        const { title, subject, minutes } = (t ?? {}) as { title?: unknown; subject?: unknown; minutes?: unknown };
        const n = Math.round(Number(minutes));
        return { title: clip(title, 200), subject: clip(subject, 80), minutes: Number.isFinite(n) ? Math.min(240, Math.max(5, n)) : 30 };
      })
      .filter((t) => t.title.length > 1);
    if (clean.length) days.push({ day: name, tasks: clean });
  }
  return days.length ? days : null;
}

const key = (userId: string) => `sr-week-plan:${userId}`;

/** This student's plan saved on this device, if it's under a week old. */
export function readSavedPlan(userId: string, now = Date.now()): { plan: DayPlan[]; made: string } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key(userId)) ?? "null") as { plan?: unknown; made?: unknown } | null;
    const made = typeof raw?.made === "string" ? Date.parse(raw.made) : NaN;
    if (!Number.isFinite(made) || made > now + 60_000 || now - made > PLAN_DAYS * 86_400_000) return null;
    const plan = cleanPlan(raw?.plan);
    return plan ? { plan, made: raw!.made as string } : null;
  } catch {
    return null;
  }
}

/** Saves a new plan on this device (best effort) and returns it tidied. */
export function savePlan(userId: string, raw: unknown, now = Date.now()): { plan: DayPlan[]; made: string } {
  const plan = cleanPlan(raw) ?? [];
  const made = new Date(now).toISOString();
  try {
    localStorage.setItem(key(userId), JSON.stringify({ plan, made }));
  } catch {
    // Private mode or full storage: the plan still shows, it just isn't kept.
  }
  return { plan, made };
}
