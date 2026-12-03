import { describe, expect, it } from "vitest";
import { RESEND_AFTER_MS, consentEmail, consentOk, mayDeclareAdult, nextConsent, requestDecision, signConsent, verifyConsent } from "../../lib/consent";
import { signLink } from "../../lib/parents";

const id = "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90";

describe("parental consent", () => {
  it("only granted or an 18+ declaration unlocks the app", () => {
    expect(consentOk("granted")).toBe(true);
    expect(consentOk("adult")).toBe(true);
    for (const s of ["pending", "declined", "withdrawn", null, undefined] as const) expect(consentOk(s)).toBe(false);
  });
  it("only Grade 12 (or an unknown grade) may declare 18+", () => {
    expect(mayDeclareAdult(12)).toBe(true);
    expect(mayDeclareAdult(null)).toBe(true);
    expect(mayDeclareAdult(11)).toBe(false);
    expect(mayDeclareAdult(8)).toBe(false);
  });
  it("links are signed, can't be forged and can't be swapped with parent-summary links", () => {
    const token = signConsent(id, "secret");
    expect(verifyConsent(token, "secret")).toBe(id);
    expect(verifyConsent(token, "other")).toBeNull();
    expect(verifyConsent(`${id}.AAAA`, "secret")).toBeNull();
    expect(verifyConsent(signLink(id, "secret"), "secret")).toBeNull();
    expect(verifyConsent("not-a-token", "secret")).toBeNull();
  });
  it("resending to the same address waits ten minutes; another address goes at once", () => {
    const now = Date.parse("2026-12-03T10:00:00Z");
    const pending = { status: "pending" as const, parent_email: "mum@example.com", requested_at: new Date(now - 60_000).toISOString() };
    expect(requestDecision(null, "mum@example.com", now)).toEqual({ ok: true });
    expect(requestDecision(pending, "mum@example.com", now)).toEqual({ ok: false, error: expect.stringMatching(/in 9 min/) });
    expect(requestDecision(pending, "dad@example.com", now)).toEqual({ ok: true });
    expect(requestDecision({ ...pending, requested_at: new Date(now - RESEND_AFTER_MS).toISOString() }, "mum@example.com", now)).toEqual({ ok: true });
    expect(requestDecision({ ...pending, status: "granted" }, "dad@example.com", now).ok).toBe(false);
  });
  it("parent answers move the status only in allowed ways", () => {
    expect(nextConsent("pending", "agree")).toBe("granted");
    expect(nextConsent("declined", "agree")).toBe("granted");
    expect(nextConsent("withdrawn", "agree")).toBe("granted");
    expect(nextConsent("granted", "agree")).toBeNull();
    expect(nextConsent("pending", "decline")).toBe("declined");
    expect(nextConsent("granted", "decline")).toBeNull();
    expect(nextConsent("granted", "withdraw")).toBe("withdrawn");
    expect(nextConsent("pending", "withdraw")).toBeNull();
  });
  it("the email escapes the student's name and carries the link", () => {
    const m = consentEmail({ studentFirst: "<b>Riya</b>", link: "https://www.studyravenai.com/consent/parent?token=x", supportEmail: "support@studyravenai.com" });
    expect(m.html).not.toContain("<b>Riya</b>");
    expect(m.html).toContain("&lt;b&gt;Riya&lt;/b&gt;");
    expect(m.html).toContain("https://www.studyravenai.com/consent/parent?token=x");
    expect(m.html).toContain("No advertising");
  });
});
