import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { cleanPath, isBot } from "@/lib/analytics/source";

export const dynamic = "force-dynamic";

/** One anonymous visit: page + source, nothing about the person. Always 204. */
export async function POST(req: Request) {
  const ok = new NextResponse(null, { status: 204 });
  if (isBot(req.headers.get("user-agent"))) return ok;
  const body = await req.json().catch(() => null);
  const path = typeof body?.path === "string" ? cleanPath(body.path) : null;
  const source = typeof body?.source === "string" ? body.source.replace(/[^a-z0-9_.:-]/gi, "").slice(0, 60) : "";
  if (!path || !source) return ok;
  await supabaseAdmin().rpc("track_page_view", { p_path: path, p_source: source }).then(
    () => undefined,
    () => undefined,
  );
  return ok;
}
