/**
 * Plain-words versions of sign-in errors (§9.1). Supabase and Google speak
 * in codes; students should read what to do next.
 */
export const SCHOOL_BLOCKED = "school_blocked";

export function friendlyAuthError(raw: string | null | undefined): string {
  const m = (raw ?? "").toLowerCase();
  if (!m) return "";
  if (m === SCHOOL_BLOCKED || /admin_policy|org_internal|access_denied.*(admin|domain|organi[sz]ation)|blocked by your admin/.test(m)) {
    return "Your school account blocked this sign-in. Use a personal email, or ask your school IT to allow StudyRavenAI.";
  }
  if (/expired/.test(m)) return "That code has expired. Send a new one.";
  if (/invalid.*(otp|token|code)|token.*invalid|otp.*invalid/.test(m)) return "That code isn't right. Check the latest email we sent and try again.";
  if (/rate limit|too many|security purposes|only request this after/.test(m)) return "Too many tries. Wait a minute, then try again.";
  if (/invalid login credentials/.test(m)) return "That email and password don't match. Try again, or use an email code instead.";
  if (/email not confirmed/.test(m)) return "Confirm your email first, or sign in with an email code instead.";
  if (/signups? not allowed|signup.*disabled/.test(m)) return "New sign-ups are paused right now. Try again later.";
  if (/disallowed_useragent/.test(m)) return "Google sign-in doesn't work inside this app. Open the page in Chrome or Safari, or use an email code.";
  if (/network|fetch|failed to fetch/.test(m)) return "We couldn't reach the server. Check your connection and try again.";
  if (/access_denied|cancel/.test(m)) return "Google sign-in was cancelled. Try again, or use an email code.";
  return "Something went wrong signing you in. Try again, or use an email code.";
}

/** True when an OAuth error from Google looks like a school (Workspace) block. */
export function isSchoolBlock(error: string | null, description: string | null): boolean {
  const text = `${error ?? ""} ${description ?? ""}`.toLowerCase();
  return /admin_policy_enforced|org_internal|blocked by your admin|organi[sz]ation.*(policy|blocked)|domain.*not allowed/.test(text);
}
