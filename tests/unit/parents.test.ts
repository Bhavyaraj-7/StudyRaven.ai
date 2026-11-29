import { describe, expect, it } from "vitest";
import {
  MAX_PARENTS,
  RESEND_AFTER_MS,
  cleanEmail,
  inviteDecision,
  inviteEmail,
  nextStatus,
  signLink,
  verifyLink,
  weeklyEmail,
  weeklySummary,
} from "../../lib/parents";

const ID = "3f2b8c1e-9a4d-4b7e-8c21-5d6f7a8b9c0d";
const SECRET = "test-secret";

describe("parent links", () => {
  it("verifies a genuine link and returns its row id", () => {
    expect(verifyLink(signLink(ID, SECRET), SECRET)).toBe(ID);
  });
  it("rejects a tampered signature, a different secret and junk", () => {
    const link = signLink(ID, SECRET);
    expect(verifyLink(link.slice(0, -1) + (link.endsWith("A") ? "B" : "A"), SECRET)).toBeNull();
    expect(verifyLink(link, "other-secret")).toBeNull();
    expect(verifyLink("not-a-link", SECRET)).toBeNull();
    expect(verifyLink(`${ID}.`, SECRET)).toBeNull();
  });
  it("can't be moved to another row", () => {
    const [, sig] = signLink(ID, SECRET).split(".");
    expect(verifyLink(`3f2b8c1e-9a4d-4b7e-8c21-000000000000.${sig}`, SECRET)).toBeNull();
  });
});

describe("invite rules", () => {
  const now = Date.parse("2026-11-29T12:00:00Z");
  it("allows a first invite and caps the number of parents", () => {
    expect(inviteDecision(null, 0, now)).toEqual({ ok: true, resend: false });
    expect(inviteDecision(null, MAX_PARENTS, now).ok).toBe(false);
  });
  it("only resends an unanswered invite after three days", () => {
    const fresh = { status: "invited" as const, invited_at: new Date(now - 3600_000).toISOString() };
    const old = { status: "invited" as const, invited_at: new Date(now - RESEND_AFTER_MS - 1).toISOString() };
    expect(inviteDecision(fresh, 1, now).ok).toBe(false);
    expect(inviteDecision(old, 1, now)).toEqual({ ok: true, resend: true });
  });
  it("never re-invites someone who said no or stopped", () => {
    for (const status of ["declined", "stopped", "active"] as const) {
      expect(inviteDecision({ status, invited_at: "2026-01-01T00:00:00Z" }, 1, now).ok).toBe(false);
    }
  });
  it("normalises and checks email addresses", () => {
    expect(cleanEmail("  Mum@Example.COM ")).toBe("mum@example.com");
    expect(cleanEmail("not an email")).toBeNull();
    expect(cleanEmail(42)).toBeNull();
  });
});

describe("parent answers", () => {
  it("moves between states only in ways that make sense", () => {
    expect(nextStatus("invited", "agree")).toBe("active");
    expect(nextStatus("invited", "decline")).toBe("declined");
    expect(nextStatus("active", "stop")).toBe("stopped");
    expect(nextStatus("stopped", "agree")).toBe("active");
    expect(nextStatus("declined", "agree")).toBe("active");
    expect(nextStatus("active", "agree")).toBeNull();
    expect(nextStatus("active", "decline")).toBeNull();
    expect(nextStatus("invited", "stop")).toBeNull();
  });
});

describe("weekly summary", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  it("counts only the last seven days and reports real numbers", () => {
    const s = weeklySummary({
      now,
      mocks: [
        { score: 30, max_score: 40, taken_at: "2026-11-27T10:00:00Z" },
        { score: 20, max_score: 40, taken_at: "2026-11-25T10:00:00Z" },
        { score: 40, max_score: 40, taken_at: "2026-11-10T10:00:00Z" },
      ],
      tasks: [
        { status: "done", due_date: "2026-11-26T00:00:00Z" },
        { status: "pending", due_date: "2026-11-28T00:00:00Z" },
        { status: "done", due_date: "2026-11-01T00:00:00Z" },
      ],
      drillDates: ["2026-11-29", "2026-11-28", "2026-11-27", "2026-11-20"],
      subjects: [
        { name: "Physics", exam_date: "2027-05-12" },
        { name: "Chemistry", exam_date: "2026-12-09" },
        { name: "Old", exam_date: "2026-06-01" },
      ],
    });
    expect(s).toEqual({
      mocks: 2,
      averagePercent: 63,
      tasksDue: 2,
      tasksDone: 1,
      streak: 3,
      nextExam: { subject: "Chemistry", days: 10 },
    });
  });
  it("says nothing happened rather than inventing numbers", () => {
    const s = weeklySummary({ now, mocks: [], tasks: [], drillDates: [], subjects: [] });
    expect(s).toEqual({ mocks: 0, averagePercent: null, tasksDue: 0, tasksDone: 0, streak: 0, nextExam: null });
    const { html } = weeklyEmail({ studentFirst: "Aarav", summary: s, manageLink: "https://x/parent?token=t", supportEmail: "help@x" });
    expect(html).toContain("None this week");
    expect(html).toContain("not grades or predictions");
    expect(html).toContain("Stop these emails");
  });
});

describe("emails", () => {
  it("escape the student's name", () => {
    const { html } = inviteEmail({ studentFirst: "<img src=x onerror=alert(1)>", link: "https://x", supportEmail: "help@x" });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
  it("promise the parent sees no answers", () => {
    const { html } = inviteEmail({ studentFirst: "Aarav", link: "https://x", supportEmail: "help@x" });
    expect(html).toMatch(/not<\/strong> see their answers, essays or chats/);
  });
});
