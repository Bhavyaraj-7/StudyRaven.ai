import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { cleanName, linkSecret } from "@/lib/parents";
import { CONSENT_VERSION, nextConsent, verifyConsent, type ConsentStatus } from "@/lib/consent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** A parent's answer from the signed link in their email. No login: the link is the key. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const secret = linkSecret();
  const id = typeof body.token === "string" && secret ? verifyConsent(body.token, secret) : null;
  if (!id) return NextResponse.json({ error: "This link isn't valid. Ask your child to send a new one." }, { status: 404 });
  const action = body.action;
  if (action !== "agree" && action !== "decline" && action !== "withdraw") return NextResponse.json({ error: "Unknown answer." }, { status: 400 });

  const name = cleanName(body.name);
  if (action === "agree") {
    if (!name) return NextResponse.json({ error: "Type your full name to sign." }, { status: 400 });
    if (body.confirm !== true) return NextResponse.json({ error: "Tick the box to confirm you're their parent or legal guardian." }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const { data: row } = await admin.from("parental_consents").select("id, status").eq("id", id).maybeSingle();
  if (!row) return NextResponse.json({ error: "This link isn't valid any more." }, { status: 404 });
  const next = nextConsent(row.status as ConsentStatus, action);
  if (!next) return NextResponse.json({ status: row.status });

  const patch: Record<string, unknown> = { status: next, responded_at: new Date().toISOString() };
  if (action === "agree") Object.assign(patch, { parent_name: name, consent_version: CONSENT_VERSION });
  const { error } = await admin.from("parental_consents").update(patch).eq("id", id);
  if (error) return NextResponse.json({ error: "Couldn't save your answer. Try again." }, { status: 500 });
  return NextResponse.json({ status: next });
}
