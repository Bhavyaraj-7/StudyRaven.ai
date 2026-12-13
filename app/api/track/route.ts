import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { cleanPath, isBot, VISIT_NEW, VISIT_RETURN } from "@/lib/analytics/source";

export const dynamic = "force-dynamic";

/**
 * One anonymous page view: page + source, nothing about the person. The
 * first page of a browser session also counts one visit (new or returning
 * browser) under a marker path, so visits and page views stay separate.
 * Always 204.
 */
export async function POST(req: Request) {
  const ok = new NextResponse(null, { status: 204 });
  if (isBot(req.headers.get("user-agent"))) return ok;
  const body = await req.json().catch(() => null);
  const path = typeof body?.path === "string" ? cleanPath(body.path) : null;
  const source = typeof body?.source === "string" ? body.source.replace(/[^a-z0-9_.:-]/gi, "").slice(0, 60) : "";
  if (!path || !source) return ok;
  const visit = body?.visit === "new" ? VISIT_NEW : body?.visit === "return" ? VISIT_RETURN : null;
  const admin = supabaseAdmin();
  const count = (p: string) =>
    admin.rpc("track_page_view", { p_path: p, p_source: source }).then(
      () => undefined,
      () => undefined,
    );
  await Promise.all(visit ? [count(path), count(visit)] : [count(path)]);
  return ok;
}
