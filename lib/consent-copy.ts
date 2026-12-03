/**
 * Parental consent: the wording and rules both the browser and the server
 * use. No secrets and no Node APIs here (lib/consent.ts has the signing).
 */
export const CONSENT_VERSION = "2026-11-30";
/** A student can send the request again after this long. */
export const RESEND_AFTER_MS = 10 * 60_000;

export type ConsentStatus = "pending" | "granted" | "declined" | "withdrawn" | "adult";

/** Statuses that let a student use the app. */
export const consentOk = (s: ConsentStatus | null | undefined) => s === "granted" || s === "adult";

/** Grade 12 is the only grade where a student may plausibly be 18. */
export const mayDeclareAdult = (grade: number | null | undefined) => grade === null || grade === undefined || grade >= 12;

export const COLLECTS = [
  "Their name, email address, grade, country, subjects and exam dates",
  "The answers they type into mock tests and study tools",
  "Their study activity: mocks, drills, plans, flashcards and focus sessions",
  "Payment records if a Pro plan is bought (cards are handled by Razorpay, never by us)",
];
export const USES = [
  "To mark their answers against mark schemes and plan their revision",
  "To email them reminders and results (they can turn these off)",
  "To keep the service working and safe",
];
export const NEVER = [
  "No advertising, and no selling or renting of data",
  "No tracking across other websites and no behavioural profiling",
  "No sharing with their school or other students",
];
