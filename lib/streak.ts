/**
 * Days in a row with a drill, counting back from today (or from yesterday,
 * so a day not played yet doesn't zero the streak). Dates are YYYY-MM-DD.
 */
export function streakFrom(dates: string[], now: Date = new Date()): number {
  const day = 86_400_000;
  const today = new Date(now.toISOString().slice(0, 10)).getTime();
  const set = new Set(dates);
  let cursor = set.has(new Date(today).toISOString().slice(0, 10)) ? today : today - day;
  let n = 0;
  while (set.has(new Date(cursor).toISOString().slice(0, 10))) {
    n += 1;
    cursor -= day;
  }
  return n;
}
