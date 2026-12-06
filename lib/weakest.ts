// Weakest-topics analysis on Stats (app/api/stats/weakest).

export type Weak = { topic: string; reason: string; fix: string };
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Up to 5 topics, each with a name; anything else from the AI is dropped. */
export function cleanWeakest(raw: unknown): Weak[] {
  const list = (raw as { weakest?: unknown } | null)?.weakest;
  if (!Array.isArray(list)) return [];
  return list
    .map((w) => ({ topic: text(w?.topic, 120), reason: text(w?.reason, 400), fix: text(w?.fix, 400) }))
    .filter((w) => w.topic)
    .slice(0, 5);
}

const KEY = "sr-weakest";

/** The last analysis kept on this device, with the mocks fingerprint it was made from. */
export function readSavedWeakest(): { fp: string; weakest: Weak[] } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as { fp?: unknown; weakest?: unknown } | null;
    return typeof raw?.fp === "string" ? { fp: raw.fp, weakest: cleanWeakest(raw) } : null;
  } catch {
    return null;
  }
}

export function saveWeakest(fp: string, weakest: Weak[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ fp, weakest }));
  } catch {
    // Not kept: the next visit asks again.
  }
}
