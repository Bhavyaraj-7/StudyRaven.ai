import { NextResponse } from "next/server";
import { youtubeEnabled } from "@/lib/youtube";
import { consumeQuota, quotaResponse, refundQuota } from "@/lib/rate-limit";
import { aiErrorResponse } from "@/lib/ai/errors";
import { supabaseServer } from "@/lib/supabase-server";
import { groqJson } from "@/lib/groq";
import { cleanWeakest } from "@/lib/weakest";

export const maxDuration = 60;

const SYSTEM = `Analyze a student's mock test history and return their weakest topics as JSON:
{ "weakest": [ { "topic": string, "reason": string, "fix": string } ] }
Pick the 3-5 weakest topics by aggregated performance. Each "fix" is one actionable sentence.`;

/**
 * The analysis only changes when a mock is added, so the page sends back
 * the fingerprint of the mocks it last saw (?have=) and gets "same" without
 * an AI call or using a try.
 */
export async function GET(req: Request) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: mocks } = await sb
    .from("mock_tests")
    .select("score, max_score, topic_breakdown, feedback, taken_at")
    .eq("user_id", user.id)
    .order("taken_at", { ascending: false })
    .limit(20);

  const videos = youtubeEnabled();
  if (!mocks || mocks.length === 0) return NextResponse.json({ weakest: [], videos });

  const fp = `${user.id.slice(0, 8)}:${mocks.length}:${mocks[0].taken_at ?? ""}`;
  if (new URL(req.url).searchParams.get("have") === fp) return NextResponse.json({ same: true, fp, videos });

  const quota = await consumeQuota(user.id, "insight");
  if (!quota.ok) return quotaResponse(quota);

  try {
    const json = await groqJson(SYSTEM, JSON.stringify(mocks), {
      temperature: 0.3,
      maxTokens: 800,
    });
    return NextResponse.json({ weakest: cleanWeakest(json), videos, fp });
  } catch (e) {
    await refundQuota(quota, e);
    return aiErrorResponse(e);
  }
}
