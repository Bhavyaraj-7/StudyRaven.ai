import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { DAILY_LIMITS } from "@/lib/rate-limit";
import { isProUser } from "@/lib/subscription";
import { targetMarks } from "@/lib/winback";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/**
 * Today's win-back queue. The mark scheme and the old answer are withheld
 * until the student has tried again, so the retry is real recall.
 */
export async function GET() {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const now = new Date().toISOString();
  const [due, won, mastered, pro] = await Promise.all([
    sb
      .from("mistakes")
      .select("id, subject_name, question, why, marks_lost, max_marks, review_step, attempts, created_at, won_back_at")
      .eq("user_id", user.id)
      .eq("fixed", false)
      .lte("next_review_at", now)
      .order("next_review_at", { ascending: true })
      .limit(20),
    sb.from("mistakes").select("marks_lost").eq("user_id", user.id).not("won_back_at", "is", null),
    sb.from("mistakes").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("fixed", true),
    isProUser(user.id),
  ]);
  if (due.error) return NextResponse.json({ error: "setup_required" }, { status: 503 });

  return NextResponse.json({
    due: (due.data ?? []).map((m) => ({
      id: m.id,
      subject: m.subject_name,
      question: m.question,
      hint: m.why,
      marks_lost: m.marks_lost,
      target: targetMarks(m),
      review_step: m.review_step,
      attempts: m.attempts,
      won: Boolean(m.won_back_at),
    })),
    won_back_marks: (won.data ?? []).reduce((sum, m) => sum + (m.marks_lost ?? 0), 0),
    won_back_questions: won.data?.length ?? 0,
    mastered: mastered.count ?? 0,
    daily_limit: pro ? DAILY_LIMITS.winback.pro : DAILY_LIMITS.winback.free,
    is_pro: pro,
  });
}
