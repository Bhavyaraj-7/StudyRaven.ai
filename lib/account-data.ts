/**
 * Everything a student's account holds (DPDP: export and delete, §1.2).
 * Extend this list whenever a phase adds a table with student data; the
 * export reads it, and deleting the account cascades to every one of them
 * (each references auth.users on delete cascade).
 */
export const USER_TABLES: { table: string; column: string }[] = [
  { table: "profiles", column: "id" },
  { table: "subjects", column: "user_id" },
  { table: "topics", column: "user_id" },
  { table: "tasks", column: "user_id" },
  { table: "notes", column: "user_id" },
  { table: "flashcards", column: "user_id" },
  { table: "drills", column: "user_id" },
  { table: "mock_tests", column: "user_id" },
  { table: "mock_attempts", column: "user_id" },
  { table: "mistakes", column: "user_id" },
  { table: "ai_papers", column: "user_id" },
  { table: "user_papers", column: "user_id" },
  { table: "competitions", column: "user_id" },
  { table: "college_profiles", column: "user_id" },
  { table: "college_applications", column: "user_id" },
  { table: "college_chats", column: "user_id" },
  { table: "google_access_requests", column: "user_id" },
  { table: "generation_usage", column: "user_id" },
  { table: "subscriptions", column: "user_id" },
  { table: "parent_links", column: "student_id" },
  // Added by later migrations; skipped quietly if not run yet.
  { table: "mark_flags", column: "user_id" },
  { table: "api_usage", column: "user_id" },
  { table: "past_papers", column: "user_id" },
  { table: "study_sessions", column: "user_id" },
  { table: "parental_consents", column: "student_id" },
];

export const PAPERS_BUCKET = "papers";

/** Keys never handed out, even to the account owner (they unlock other services). */
const SECRET = /token|secret|password|hash/i;

export function redact<T extends Record<string, unknown>>(row: T): Partial<T> {
  return Object.fromEntries(Object.entries(row).filter(([k]) => !SECRET.test(k))) as Partial<T>;
}

export function exportFilename(now = new Date()): string {
  return `studyravenai-data-${now.toISOString().slice(0, 10)}.json`;
}

/** The exact word a student types to confirm deleting their account. */
export const DELETE_CONFIRMATION = "DELETE";
