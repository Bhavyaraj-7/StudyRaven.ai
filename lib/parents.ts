import { createHmac, timingSafeEqual } from "node:crypto";
import { streakFrom } from "./streak";

/**
 * Parent weekly report: pure helpers (no database, no network) so every rule
 * here is unit-tested. Routes: app/api/parents/*. Page: app/parent.
 */

/** Bump when the consent wording on /parent changes; stored per parent. */
export const PARENT_CONSENT_VERSION = "2026-11-29";
export const MAX_PARENTS = 2;
/** A student can resend an unanswered invite once every three days. */
export const RESEND_AFTER_MS = 3 * 86_400_000;
/** A parent's first summary comes a week after they agree, then weekly. */
export const REPORT_EVERY_MS = 6.5 * 86_400_000;
/** Resend's free plan allows 100 emails a day; leave room for other mail. */
export const REPORTS_PER_RUN = 50;

export type ParentStatus = "invited" | "active" | "declined" | "stopped";

/**
 * A parent's link is "<row id>.<signature>". The signature is an HMAC of the
 * id, so links can't be guessed or forged, nothing secret sits in the
 * database, every email can carry the same working link, and removing the
 * row is enough to kill it.
 */
function signature(id: string, secret: string): string {
  return createHmac("sha256", secret).update(`parent-link:${id}`).digest("base64url").slice(0, 32);
}

export function signLink(id: string, secret: string): string {
  return `${id}.${signature(id, secret)}`;
}

/** The link's row id if the signature is genuine, else null. */
export function verifyLink(token: string, secret: string): string | null {
  const [id, sig] = token.split(".");
  if (!id || !sig || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const expected = Buffer.from(signature(id, secret));
  const given = Buffer.from(sig);
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

/** Server-only key for parent links. Falls back to the service role key. */
export function linkSecret(): string | null {
  return process.env.PARENT_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null;
}

/** A plausible, normalised email address, or null. */
export function cleanEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return email;
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.replace(/[<>]/g, "").trim().slice(0, 80);
  return name || null;
}

export function firstNameOf(full: string | null | undefined): string {
  return (full ?? "").trim().split(/\s+/)[0] || "Your child";
}

/** May the student send (or resend) an invite to this address right now? */
export function inviteDecision(
  existing: { status: ParentStatus; invited_at: string } | null,
  linkedCount: number,
  now = Date.now(),
): { ok: true; resend: boolean } | { ok: false; error: string } {
  if (!existing) {
    if (linkedCount >= MAX_PARENTS) return { ok: false, error: `You can link up to ${MAX_PARENTS} parents or guardians.` };
    return { ok: true, resend: false };
  }
  if (existing.status === "active") return { ok: false, error: "They already get your weekly summary." };
  if (existing.status === "declined" || existing.status === "stopped") {
    return { ok: false, error: "They chose not to get summaries. They can change that from the link in their email." };
  }
  if (now - new Date(existing.invited_at).getTime() < RESEND_AFTER_MS) {
    return { ok: false, error: "Invite already sent. You can resend it three days after the last one." };
  }
  return { ok: true, resend: true };
}

/** What a parent's answer on /parent does to the link. */
export function nextStatus(current: ParentStatus, action: "agree" | "decline" | "stop"): ParentStatus | null {
  if (action === "agree") return current === "active" ? null : "active";
  if (action === "decline") return current === "invited" ? "declined" : null;
  if (action === "stop") return current === "active" ? "stopped" : null;
  return null;
}

export interface WeeklyInput {
  now: Date;
  mocks: { score: number; max_score: number; taken_at: string }[];
  tasks: { status: string; due_date: string | null }[];
  drillDates: string[];
  subjects: { name: string; exam_date: string | null }[];
}

export interface WeeklySummary {
  mocks: number;
  averagePercent: number | null;
  tasksDue: number;
  tasksDone: number;
  streak: number;
  nextExam: { subject: string; days: number } | null;
}

/** Real numbers only, from the last seven days. Nothing is estimated. */
export function weeklySummary({ now, mocks, tasks, drillDates, subjects }: WeeklyInput): WeeklySummary {
  const since = now.getTime() - 7 * 86_400_000;
  const inWeek = (iso: string | null) => !!iso && new Date(iso).getTime() >= since && new Date(iso).getTime() <= now.getTime();

  const weekMocks = mocks.filter((m) => inWeek(m.taken_at) && m.max_score > 0);
  const averagePercent = weekMocks.length
    ? Math.round((weekMocks.reduce((sum, m) => sum + m.score / m.max_score, 0) / weekMocks.length) * 100)
    : null;

  const due = tasks.filter((t) => inWeek(t.due_date));
  const today = new Date(now.toISOString().slice(0, 10)).getTime();
  const upcoming = subjects
    .filter((s) => s.exam_date && new Date(s.exam_date).getTime() >= today)
    .sort((a, b) => new Date(a.exam_date!).getTime() - new Date(b.exam_date!).getTime())[0];

  return {
    mocks: weekMocks.length,
    averagePercent,
    tasksDue: due.length,
    tasksDone: due.filter((t) => t.status === "done").length,
    streak: streakFrom(drillDates, now),
    nextExam: upcoming
      ? { subject: upcoming.name, days: Math.round((new Date(upcoming.exam_date!).getTime() - today) / 86_400_000) }
      : null,
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Email clients ignore CSS variables, so the palette is spelled out here
// (white, black and the accent blue only).
const INK = "#0A0A0A";
const GRAY = "#52525B";
const LINE = "#E4E4E7";
const BLUE = "#1F4FD8";
const TINT = "#EEF2FF";

export function shell(title: string, body: string, footer: string): string {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#FFFFFF;font-family:Inter,-apple-system,Segoe UI,sans-serif;color:${INK}">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;border:1px solid ${LINE};border-radius:16px">
      <tr><td style="padding:32px">
        <div style="font-weight:700;font-size:18px">StudyRaven<span style="color:${GRAY}">AI</span></div>
        <h1 style="margin:24px 0 12px;font-size:26px;line-height:1.25;font-weight:600">${title}</h1>
        <div style="font-size:16px;line-height:1.6;color:${GRAY}">${body}</div>
      </td></tr>
      <tr><td style="padding:20px 32px;border-top:1px solid ${LINE};font-size:12px;line-height:1.6;color:${GRAY}">${footer}</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

export const button = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;background:${BLUE};color:#FFFFFF;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">${label}</a>`;

export function inviteEmail(opts: { studentFirst: string; link: string; supportEmail: string }) {
  const name = esc(opts.studentFirst);
  return {
    subject: `${opts.studentFirst} invited you to their weekly study summary`,
    html: shell(
      `${name} would like to share their week with you`,
      `<p>${name} uses StudyRavenAI to practise for exams. They invited you to get a short summary once a week: mocks taken, average score, tasks done, study streak and the next exam.</p>
       <p>You will <strong style="color:${INK}">not</strong> see their answers, essays or chats.</p>
       <p style="margin:24px 0">${button(opts.link, "See it and decide")}</p>
       <p>Nothing is sent until you agree, and you can stop at any time.</p>`,
      `If you don't know ${name}, ignore this email and we won't send you summaries. Questions: <a href="mailto:${opts.supportEmail}" style="color:${INK}">${opts.supportEmail}</a>`,
    ),
  };
}

export function weeklyEmail(opts: { studentFirst: string; summary: WeeklySummary; manageLink: string; supportEmail: string }) {
  const { summary: s } = opts;
  const name = esc(opts.studentFirst);
  const row = (label: string, value: string) =>
    `<tr><td style="padding:12px 0;border-top:1px solid ${LINE};color:${GRAY}">${label}</td><td align="right" style="padding:12px 0;border-top:1px solid ${LINE};color:${INK};font-weight:600">${value}</td></tr>`;
  const rows = [
    row("Mock tests taken", s.mocks ? String(s.mocks) : "None this week"),
    row("Average mock score", s.averagePercent === null ? "No mocks yet" : `${s.averagePercent}%`),
    row("Tasks due this week", s.tasksDue ? `${s.tasksDone} of ${s.tasksDue} done` : "None planned"),
    row("Daily drill streak", s.streak === 1 ? "1 day" : `${s.streak} days`),
    row("Next exam", s.nextExam ? `${esc(s.nextExam.subject)} in ${s.nextExam.days} ${s.nextExam.days === 1 ? "day" : "days"}` : "No date set"),
  ].join("");
  const quiet = s.mocks === 0 && s.tasksDone === 0 && s.streak === 0;
  return {
    subject: `${opts.studentFirst}'s week on StudyRavenAI`,
    html: shell(
      `${name}'s week`,
      `<table width="100%" cellpadding="0" cellspacing="0" style="font-size:15px">${rows}</table>
       ${
         quiet
           ? `<p style="margin-top:20px;padding:16px;background:${TINT};border-radius:12px;color:${INK}">A quiet week on StudyRavenAI. They may have revised another way this week.</p>`
           : ""
       }
       <p style="margin-top:20px">These are counts from the app, not grades or predictions.</p>`,
      `You get this because ${name} invited you and you agreed. <a href="${opts.manageLink}" style="color:${INK}">Stop these emails</a> · Questions: <a href="mailto:${opts.supportEmail}" style="color:${INK}">${opts.supportEmail}</a>`,
    ),
  };
}
