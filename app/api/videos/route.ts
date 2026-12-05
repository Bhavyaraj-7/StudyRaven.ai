import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { consumeQuota, quotaResponse } from "@/lib/rate-limit";
import { findExplainers, youtubeEnabled } from "@/lib/youtube";

/** GET /api/videos?topic=Electricity&subject=Physics: short explainers for a weak topic. */
export async function GET(req: Request) {
  if (!youtubeEnabled()) return NextResponse.json({ enabled: false, videos: [] }, { status: 404 });

  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const topic = (params.get("topic") ?? "").trim();
  const subject = (params.get("subject") ?? "").trim() || null;
  if (topic.length < 2 || topic.length > 120) {
    return NextResponse.json({ error: "Pick a topic first." }, { status: 400 });
  }

  const quota = await consumeQuota(user.id, "videos");
  if (!quota.ok) return quotaResponse(quota);

  try {
    const videos = await findExplainers(topic, subject);
    return NextResponse.json({ enabled: true, videos });
  } catch (e) {
    console.error("[videos]", (e as Error).message);
    return NextResponse.json({ error: "Videos aren't available right now. Try again later." }, { status: 502 });
  }
}
