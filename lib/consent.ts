import { createHmac, timingSafeEqual } from "node:crypto";
import { button, shell } from "./parents";
import { COLLECTS, NEVER, RESEND_AFTER_MS, consentOk, type ConsentStatus } from "./consent-copy";

export * from "./consent-copy";

/**
 * Parental consent (master prompt 1b.3; DPDP Act 2023 s.9). Pure rules, no
 * database. A parent answers from a signed link in their email; nothing
 * secret is stored, and deleting the row kills the link.
 */
function signature(id: string, secret: string): string {
  return createHmac("sha256", secret).update(`consent-link:${id}`).digest("base64url").slice(0, 32);
}

export const signConsent = (id: string, secret: string) => `${id}.${signature(id, secret)}`;

export function verifyConsent(token: string, secret: string): string | null {
  const [id, sig] = token.split(".");
  if (!id || !sig || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const expected = Buffer.from(signature(id, secret));
  const given = Buffer.from(sig);
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

/** May the student (re)send a request to this address right now? */
export function requestDecision(
  existing: { status: ConsentStatus; parent_email: string | null; requested_at: string } | null,
  email: string,
  now = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (!existing) return { ok: true };
  if (consentOk(existing.status)) return { ok: false, error: "Consent is already recorded. You're all set." };
  const sameEmail = existing.parent_email === email;
  const wait = RESEND_AFTER_MS - (now - Date.parse(existing.requested_at));
  if (sameEmail && existing.status === "pending" && wait > 0) {
    return { ok: false, error: `Email already sent. You can send it again in ${Math.ceil(wait / 60_000)} min.` };
  }
  return { ok: true };
}

/** What a parent's answer does. null = no change allowed. */
export function nextConsent(current: ConsentStatus, action: "agree" | "decline" | "withdraw"): ConsentStatus | null {
  if (action === "agree") return current === "granted" || current === "adult" ? null : "granted";
  if (action === "decline") return current === "pending" ? "declined" : null;
  if (action === "withdraw") return current === "granted" ? "withdrawn" : null;
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function consentEmail(opts: { studentFirst: string; link: string; supportEmail: string }) {
  const name = esc(opts.studentFirst);
  const li = (items: string[]) => `<ul style="margin:8px 0 16px;padding-left:20px">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
  return {
    subject: `${opts.studentFirst} needs your permission to use StudyRavenAI`,
    html: shell(
      `${name} would like to use StudyRavenAI`,
      `<p>StudyRavenAI is a study app for IGCSE and IB students. Because ${name} is under 18, Indian law asks us to get a parent's or guardian's permission first.</p>
       <p style="margin-bottom:0"><strong style="color:#0A0A0A">What we keep:</strong></p>${li(COLLECTS)}
       <p style="margin-bottom:0"><strong style="color:#0A0A0A">Never:</strong></p>${li(NEVER)}
       <p style="margin:24px 0">${button(opts.link, "Read and decide")}</p>
       <p>You can withdraw permission later from the same link.</p>`,
      `If you aren't ${name}'s parent or guardian, ignore this email and nothing happens. Questions: <a href="mailto:${opts.supportEmail}" style="color:#0A0A0A">${opts.supportEmail}</a>`,
    ),
  };
}
