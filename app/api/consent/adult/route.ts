import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase-server";
import { CONSENT_VERSION, consentOk, mayDeclareAdult, type ConsentStatus } from "@/lib/consent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/** A student aged 18 or over records that instead of asking a parent. */
export async function POST(req: Request) {
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (body.confirm !== true) return NextResponse.json({ error: "Tick the box to confirm you're 18 or over." }, { status: 400 });

  const admin = supabaseAdmin();
  const { data: profile } = await admin.from("profiles").select("grade").eq("id", user.id).maybeSingle();
  if (!mayDeclareAdult(profile?.grade ?? null)) {
    return NextResponse.json({ error: "For your grade we need a parent's or guardian's permission." }, { status: 403 });
  }
  const { data: existing, error } = await admin.from("parental_consents").select("id, status").eq("student_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Parental consent isn't switched on yet." }, { status: 503 });
  if (existing && consentOk(existing.status as ConsentStatus)) return NextResponse.json({ status: existing.status });
  const row = { status: "adult", parent_email: null, parent_name: null, consent_version: CONSENT_VERSION, responded_at: new Date().toISOString() };
  const { error: writeError } = existing
    ? await admin.from("parental_consents").update(row).eq("id", existing.id)
    : await admin.from("parental_consents").insert({ student_id: user.id, ...row });
  if (writeError) return NextResponse.json({ error: "Couldn't save that. Try again." }, { status: 500 });
  return NextResponse.json({ status: "adult" });
}
