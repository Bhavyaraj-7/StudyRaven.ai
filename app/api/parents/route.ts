import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase-server";
import { sendRawEmail } from "@/lib/resend";
import { SITE } from "@/lib/site";
import { cleanEmail, cleanName, firstNameOf, inviteDecision, inviteEmail, linkSecret, signLink, type ParentStatus } from "@/lib/parents";

export const runtime = "nodejs";
// Live data only: cached reads could double-send or miss a parent.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const SETUP = { error: "Parent summaries aren't switched on yet. Try again soon." };
const COLUMNS = "id, parent_email, parent_name, status, invited_at, responded_at, last_report_at";

async function currentUser() {
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  return user;
}

/** The signed-in student's parent links. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const { data, error } = await supabaseAdmin().from("parent_links").select(COLUMNS).eq("student_id", user.id).order("invited_at");
  if (error) return NextResponse.json(SETUP, { status: 503 });
  return NextResponse.json({ links: data ?? [] });
}

/** Invite a parent or guardian (or resend an unanswered invite). */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const email = cleanEmail(body.email);
  if (!email) return NextResponse.json({ error: "Enter your parent's email address." }, { status: 400 });
  if (email === user.email?.toLowerCase()) {
    return NextResponse.json({ error: "Use your parent's or guardian's address, not your own." }, { status: 400 });
  }
  const name = cleanName(body.name);

  const admin = supabaseAdmin();
  const { data: links, error } = await admin.from("parent_links").select("id, parent_email, status, invited_at").eq("student_id", user.id);
  if (error) return NextResponse.json(SETUP, { status: 503 });

  const existing = links?.find((l) => l.parent_email === email) ?? null;
  const decision = inviteDecision(existing as { status: ParentStatus; invited_at: string } | null, links?.length ?? 0);
  if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

  const secret = linkSecret();
  if (!secret) return NextResponse.json(SETUP, { status: 503 });
  const now = new Date().toISOString();
  const write = existing
    ? admin.from("parent_links").update({ invited_at: now }).eq("id", existing.id).select(COLUMNS).single()
    : admin.from("parent_links").insert({ student_id: user.id, parent_email: email, parent_name: name }).select(COLUMNS).single();
  const { data: link, error: writeError } = await write;
  if (writeError || !link) return NextResponse.json({ error: "Couldn't save the invite. Try again." }, { status: 500 });

  const { data: profile } = await admin.from("profiles").select("name").eq("id", user.id).maybeSingle();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? SITE.url;
  const message = inviteEmail({
    studentFirst: firstNameOf(profile?.name),
    link: `${appUrl}/parent?token=${signLink(link.id, secret)}`,
    supportEmail: SITE.contactEmail,
  });
  try {
    await sendRawEmail({ to: email, ...message });
  } catch {
    // Don't leave an invite nobody received; a new one can be sent at once.
    if (!existing) await admin.from("parent_links").delete().eq("id", link.id);
    return NextResponse.json({ error: "Couldn't send the email just now. Try again in a minute." }, { status: 502 });
  }
  return NextResponse.json({ link, resent: decision.resend });
}

/** Remove a parent: deletes the link and their email address. */
export async function DELETE(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing link." }, { status: 400 });
  const { error } = await supabaseAdmin().from("parent_links").delete().eq("id", id).eq("student_id", user.id);
  if (error) return NextResponse.json({ error: "Couldn't remove it. Try again." }, { status: 500 });
  return NextResponse.json({ removed: true });
}
