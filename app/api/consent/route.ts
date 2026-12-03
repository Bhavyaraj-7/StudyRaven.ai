import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase-server";
import { sendRawEmail } from "@/lib/resend";
import { SITE } from "@/lib/site";
import { flag } from "@/lib/flags";
import { cleanEmail, cleanName, firstNameOf, linkSecret } from "@/lib/parents";
import { CONSENT_VERSION, consentEmail, mayDeclareAdult, requestDecision, signConsent, type ConsentStatus } from "@/lib/consent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const SETUP = { error: "Parental consent isn't switched on yet." };
const COLUMNS = "id, parent_email, parent_name, status, requested_at, responded_at";

async function currentUser() {
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  return user;
}

/** The signed-in student's consent status. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const admin = supabaseAdmin();
  const [{ data, error }, { data: profile }] = await Promise.all([
    admin.from("parental_consents").select(COLUMNS).eq("student_id", user.id).maybeSingle(),
    admin.from("profiles").select("grade, name").eq("id", user.id).maybeSingle(),
  ]);
  return NextResponse.json({
    required: flag("FLAG_PARENTAL_CONSENT"),
    consent: error ? null : data,
    mayDeclareAdult: mayDeclareAdult(profile?.grade ?? null),
    onboarded: Boolean(profile?.grade),
    hasName: Boolean(profile?.name?.trim()),
  });
}

/** Ask a parent or guardian for consent (or ask again, or ask someone else). */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const email = cleanEmail(body.email);
  if (!email) return NextResponse.json({ error: "Enter your parent's or guardian's email address." }, { status: 400 });
  if (email === user.email?.toLowerCase()) {
    return NextResponse.json({ error: "Use your parent's or guardian's address, not your own." }, { status: 400 });
  }
  const name = cleanName(body.name);
  const studentName = cleanName(body.studentName);
  const secret = linkSecret();
  if (!secret) return NextResponse.json(SETUP, { status: 503 });

  const admin = supabaseAdmin();
  const { data: existing, error } = await admin.from("parental_consents").select(COLUMNS).eq("student_id", user.id).maybeSingle();
  if (error) return NextResponse.json(SETUP, { status: 503 });
  // A new student hasn't told us their name yet; the parent needs it to know who's asking.
  const { data: profile } = await admin.from("profiles").select("name").eq("id", user.id).maybeSingle();
  const known = profile?.name?.trim() || studentName;
  if (!known) return NextResponse.json({ error: "Add your first name so your parent knows who's asking." }, { status: 400 });
  if (!profile?.name?.trim() && studentName) await admin.from("profiles").update({ name: studentName }).eq("id", user.id);

  const decision = requestDecision(existing as { status: ConsentStatus; parent_email: string | null; requested_at: string } | null, email);
  if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

  const row = { parent_email: email, parent_name: name, status: "pending", consent_version: CONSENT_VERSION, requested_at: new Date().toISOString(), responded_at: null };
  const write = existing
    ? admin.from("parental_consents").update(row).eq("id", existing.id).select(COLUMNS).single()
    : admin.from("parental_consents").insert({ student_id: user.id, ...row }).select(COLUMNS).single();
  const { data: consent, error: writeError } = await write;
  if (writeError || !consent) return NextResponse.json({ error: "Couldn't save that. Try again." }, { status: 500 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? SITE.url;
  const message = consentEmail({
    studentFirst: firstNameOf(known),
    link: `${appUrl}/consent/parent?token=${signConsent(consent.id, secret)}`,
    supportEmail: SITE.contactEmail,
  });
  try {
    await sendRawEmail({ to: email, ...message });
  } catch {
    // The request stays, so the student can press Send again at once.
    await admin.from("parental_consents").update({ requested_at: new Date(0).toISOString() }).eq("id", consent.id);
    return NextResponse.json({ error: "Couldn't send the email just now. Try again in a minute." }, { status: 502 });
  }
  return NextResponse.json({ consent });
}
