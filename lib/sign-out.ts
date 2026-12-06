"use client";

import { supabaseBrowser } from "@/lib/supabase";

// What one student leaves in this browser: Rook's chat, saved plans and
// analyses, drafts and progress. Cleared on sign-out so the next person on
// a shared computer can't see it. Device settings (theme, motion, crew,
// celebrations, welcome film) stay.
const KEYS = ["sr-rook", "sr-weakest", "sr-onboarding-draft", "sr-studio-progress", "sr-mock-paper", "sr-focus-subject"];
const PREFIXES = ["sr-week-plan:", "focus_sessions_"];

/**
 * Removes one student's data from this browser. At sign-in, saved week
 * plans stay: each is stored under its own student's id, so nobody else
 * sees it, and the student signing back in keeps theirs.
 */
export function clearStudentData({ keepPlans = false } = {}): void {
  const prefixes = keepPlans ? PREFIXES.filter((p) => p !== "sr-week-plan:") : PREFIXES;
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      const all = Array.from({ length: store.length }, (_, i) => store.key(i) ?? "");
      for (const k of all) if (KEYS.includes(k) || prefixes.some((p) => k.startsWith(p))) store.removeItem(k);
    } catch {
      // Storage blocked: nothing was saved there either.
    }
  }
}

/**
 * Signs out, clears this student's data from the browser, and loads the
 * next page fresh, so nothing held in memory (like Rook's open chat)
 * carries over to whoever signs in next.
 */
export async function signOutAndClear(to = "/"): Promise<void> {
  await supabaseBrowser().auth.signOut();
  clearStudentData();
  window.location.assign(to);
}
