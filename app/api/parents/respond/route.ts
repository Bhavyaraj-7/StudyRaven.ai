import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { PARENT_CONSENT_VERSION, linkSecret, nextStatus, verifyLink, type ParentStatus } from "@/lib/parents";

export const runtime = "nodejs";
// Live data only: cached reads could double-send or miss a parent.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** A parent's answer from /parent. The token in their link is the only key. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body.token === "string" ? body.token : "";
  const action = body.action;
  if (!token || !["agree", "decline", "stop"].includes(action)) {
    return NextResponse.json({ error: "That link isn't complete. Open it again from the email." }, { status: 400 });
  }

  const secret = linkSecret();
  const id = secret ? verifyLink(token, secret) : null;
  if (!id) return NextResponse.json({ error: "This link isn't valid any more." }, { status: 404 });
  const admin = supabaseAdmin();
  const { data: link } = await admin.from("parent_links").select("id, status").eq("id", id).maybeSingle();
  if (!link) return NextResponse.json({ error: "This link isn't valid any more." }, { status: 404 });

  const status = nextStatus(link.status as ParentStatus, action);
  if (!status) return NextResponse.json({ status: link.status });

  const { error } = await admin
    .from("parent_links")
    .update({
      status,
      responded_at: new Date().toISOString(),
      ...(status === "active" ? { consent_version: PARENT_CONSENT_VERSION } : {}),
    })
    .eq("id", link.id);
  if (error) return NextResponse.json({ error: "Couldn't save that. Try again." }, { status: 500 });
  return NextResponse.json({ status });
}
