import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { sendRawEmail } from "@/lib/resend";
import { SITE } from "@/lib/site";
import { REPORTS_PER_RUN, REPORT_EVERY_MS, firstNameOf, linkSecret, signLink, weeklyEmail, weeklySummary } from "@/lib/parents";

export const runtime = "nodejs";
// Live data only: cached reads could double-send or miss a parent.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

/**
 * Daily job (vercel.json): sends each agreed parent their summary once a
 * week, at most REPORTS_PER_RUN a day to stay inside Resend's free plan.
 * Vercel sends "Authorization: Bearer $CRON_SECRET"; without the secret set
 * this route refuses to run.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const linkKey = linkSecret();
  if (!linkKey) return NextResponse.json({ error: "no link secret" }, { status: 503 });
  const admin = supabaseAdmin();
  const now = new Date();
  const dueBefore = new Date(now.getTime() - REPORT_EVERY_MS).toISOString();
  const { data: links, error } = await admin
    .from("parent_links")
    .select("id, student_id, parent_email, responded_at, last_report_at")
    .eq("status", "active")
    .or(`last_report_at.lt.${dueBefore},and(last_report_at.is.null,responded_at.lt.${dueBefore})`)
    .order("last_report_at", { ascending: true, nullsFirst: true })
    .limit(REPORTS_PER_RUN);
  if (error) return NextResponse.json({ error: "parent_links unavailable" }, { status: 503 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? SITE.url;
  const since = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  let sent = 0;
  let failed = 0;

  for (const link of links ?? []) {
    try {
      const id = link.student_id;
      const [profile, mocks, tasks, drills, subjects] = await Promise.all([
        admin.from("profiles").select("name").eq("id", id).maybeSingle(),
        admin.from("mock_tests").select("score, max_score, taken_at").eq("user_id", id).gte("taken_at", since),
        admin.from("tasks").select("status, due_date").eq("user_id", id).gte("due_date", since),
        admin.from("drills").select("drill_date").eq("user_id", id).order("drill_date", { ascending: false }).limit(60),
        admin.from("subjects").select("name, exam_date").eq("user_id", id),
      ]);
      const summary = weeklySummary({
        now,
        mocks: (mocks.data ?? []).map((m) => ({ score: Number(m.score), max_score: Number(m.max_score), taken_at: m.taken_at })),
        tasks: tasks.data ?? [],
        drillDates: (drills.data ?? []).map((d) => d.drill_date as string),
        subjects: subjects.data ?? [],
      });

      const message = weeklyEmail({
        studentFirst: firstNameOf(profile.data?.name),
        summary,
        manageLink: `${appUrl}/parent?token=${signLink(link.id, linkKey)}`,
        supportEmail: SITE.contactEmail,
      });
      await sendRawEmail({ to: link.parent_email, ...message });
      await admin.from("parent_links").update({ last_report_at: now.toISOString() }).eq("id", link.id);
      sent++;
    } catch (e) {
      failed++;
      console.error("parent weekly report failed for link", link.id, e);
    }
  }
  return NextResponse.json({ due: links?.length ?? 0, sent, failed });
}
