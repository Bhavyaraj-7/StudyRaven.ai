// Motion: "system" (default) follows the device's reduce-motion setting;
// "full" and "reduced" are the student's explicit choice, saved in
// localStorage. THEME_SCRIPT (lib/theme.ts) copies the choice onto
// <html data-motion> before first paint, and the CSS in app/globals.css
// reads that attribute, so CSS and JavaScript always agree.
//
// Why "full" exists: Windows turns on reduce-motion for everyone who has
// switched off "Animation effects", often for speed rather than comfort.
// Those students can ask for the animations back here.

export type MotionPref = "system" | "full" | "reduced";

export const MOTION_KEY = "sr-motion";

export function getMotionPref(): MotionPref {
  try {
    const m = window.localStorage.getItem(MOTION_KEY);
    return m === "full" || m === "reduced" ? m : "system";
  } catch {
    return "system";
  }
}

/** Apply a choice to <html data-motion> for this page view. */
export function applyMotionPref(pref: MotionPref): void {
  if (pref === "system") delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion = pref;
}

export function setMotionPref(pref: MotionPref): void {
  try {
    if (pref === "system") window.localStorage.removeItem(MOTION_KEY);
    else window.localStorage.setItem(MOTION_KEY, pref);
  } catch {
    // storage blocked: the choice lasts for this page view only
  }
  applyMotionPref(pref);
}

/**
 * Should this browser skip animations right now? The one check every
 * component uses instead of calling matchMedia itself.
 */
export function reduceMotion(): boolean {
  if (typeof window === "undefined") return true;
  const pref = document.documentElement.dataset.motion;
  if (pref === "full") return false;
  if (pref === "reduced") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
