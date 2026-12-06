import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase-server";
import { consumeQuota, quotaResponse, recordTokens, refundQuota } from "@/lib/rate-limit";
import { aiErrorResponse } from "@/lib/ai/errors";
import { markAgainstScheme, supabaseMarkCache } from "@/lib/marking/scheme-marker";
import { afterAttempt, targetMarks, whenNext } from "@/lib/winback";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

const Body = z.object({ id: z.string().uuid(), answer: z.string().max(6_000) });

/** Retry one dropped mark: marked by the same consistent marker as mocks. */
export async function POST(req: Request) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write an answer first." }, { status: 400 });
  const { id, answer } = parsed.data;
  if (!answer.trim()) return NextResponse.json({ error: "Write an answer first." }, { status: 400 });

  const { data: m, error } = await sb
    .from("mistakes")
    .select("id, question, correct_answer, your_answer, marks_lost, max_marks, review_step, won_back_at, attempts, fixed")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "setup_required" }, { status: 503 });
  if (!m || m.fixed) return NextResponse.json({ error: "That one isn't in your queue any more." }, { status: 404 });

  const quota = await consumeQuota(user.id, "winback");
  if (!quota.ok) return quotaResponse(quota);

  try {
    const target = targetMarks(m);
    const mark = await markAgainstScheme(
      { questionText: m.question, maxMarks: target, schemeAnswer: m.correct_answer ?? "", answer },
      { cache: supabaseMarkCache() },
    );
    recordTokens(user.id, "winback", mark.usage);

    const now = new Date();
    const outcome = afterAttempt(m, mark.marks, now);
    const { error: upErr } = await sb
      .from("mistakes")
      .update({
        review_step: outcome.review_step,
        next_review_at: outcome.next_review_at,
        fixed: outcome.fixed,
        fixed_at: outcome.fixed ? now.toISOString() : null,
        won_back_at: outcome.firstWin ? now.toISOString() : m.won_back_at,
        attempts: (m.attempts ?? 0) + 1,
        last_attempt_at: now.toISOString(),
      })
      .eq("id", m.id)
      .eq("user_id", user.id);
    if (upErr) console.error("win-back update failed:", upErr.message);

    return NextResponse.json({
      receipt: { q: 1, marks: mark.marks, max: mark.max, hit: mark.hit, missed: mark.missed, why: mark.why },
      won: mark.marks >= target,
      first_win: outcome.firstWin,
      marks_won_back: outcome.firstWin ? m.marks_lost : 0,
      mastered: outcome.fixed,
      next: whenNext(outcome.next_review_at, now),
      scheme: m.correct_answer,
      previous_answer: m.your_answer,
    });
  } catch (e) {
    await refundQuota(quota, e);
    return aiErrorResponse(e, {
      busy: "We couldn't mark this: the AI is busy. Your answer is still on the page. Try again in a minute.",
      timeout: "Marking took too long. Your answer is still on the page. Try again in a minute.",
    });
  }
}
