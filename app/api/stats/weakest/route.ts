import { NextResponse } from "next/server";
import { youtubeEnabled } from "@/lib/youtube";
import { consumeQuota, quotaResponse } from "@/lib/rate-limit";
import { aiErrorResponse } from "@/lib/ai/errors";
import { supabaseServer } from "@/lib/supabase-server";
import { groqJson } from "@/lib/groq";

export const maxDuration = 60;

const SYSTEM = `Analyze a student's mock test history and return their weakest topics as JSON:
{ "weakest": [ { "topic": string, "reason": string, "fix": string } ] }
Pick the 3-5 weakest topics by aggregated performance. Each "fix" is one actionable sentence.`;

export async function GET() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const quota = await consumeQuota(user.id, "insight");
  if (!quota.ok) return quotaResponse(quota);

  const { data: mocks } = await sb
    .from("mock_tests")
    .select("score, max_score, topic_breakdown, feedback, taken_at")
    .eq("user_id", user.id)
    .order("taken_at", { ascending: false })
    .limit(20);

  if (!mocks || mocks.length === 0) {
    return NextResponse.json({ weakest: [], videos: youtubeEnabled() });
  }

  try {
    const json = await groqJson(SYSTEM, JSON.stringify(mocks), {
      temperature: 0.3,
      maxTokens: 800,
    });
    return NextResponse.json({ ...(json as object), videos: youtubeEnabled() });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
