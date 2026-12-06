import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { flag } from "@/lib/flags";
import { consumeQuota, quotaResponse, recordTokens, refundQuota } from "@/lib/rate-limit";
import { chatVisionJson } from "@/lib/ai/client";
import { aiErrorResponse } from "@/lib/ai/errors";
import { MAX_PHOTOS, MAX_SCHEME_PHOTOS, READ_SYSTEM, ReadReply, cleanPhotos, readPrompt } from "@/lib/snap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Reads the photos into text the student then checks. The photos are only
 * held in memory for this request: never stored, never logged.
 */
export async function POST(req: Request) {
  if (!flag("FLAG_SNAP_MARK")) return NextResponse.json({ error: "Snap and mark isn't switched on yet." }, { status: 503 });
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const answer = cleanPhotos(body.photos, MAX_PHOTOS, true);
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 400 });
  const scheme = cleanPhotos(body.schemePhotos, MAX_SCHEME_PHOTOS, false);
  if (!scheme.ok) return NextResponse.json({ error: scheme.error }, { status: 400 });

  const quota = await consumeQuota(user.id, "snap");
  if (!quota.ok) return quotaResponse(quota);

  try {
    const { data, usage } = await chatVisionJson(ReadReply, READ_SYSTEM, readPrompt(answer.photos.length, scheme.photos.length), [...answer.photos, ...scheme.photos], { task: "analysis" });
    recordTokens(user.id, "snap", usage);
    if (!data.answer.trim() && !data.question.trim()) {
      return NextResponse.json({ error: "We couldn't read that photo. Try again in good light, flat, with the whole answer in the frame." }, { status: 422 });
    }
    return NextResponse.json({ read: data, left: quota.enforced ? Math.max(0, quota.limit - quota.used) : null });
  } catch (e) {
    await refundQuota(quota, e);
    return aiErrorResponse(e);
  }
}
