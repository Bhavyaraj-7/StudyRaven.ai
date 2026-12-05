import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase-server";
import { DELETE_CONFIRMATION, PAPERS_BUCKET } from "@/lib/account-data";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

/**
 * Settings › Delete my account. Removes the student's uploaded files, then
 * the auth user; every table holding their data cascades from it. Refused
 * while Pro is active so nobody is charged for an account that's gone
 * (payments aren't touched here: they cancel first in Settings › Plan).
 */
export async function POST(req: Request) {
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== DELETE_CONFIRMATION) {
    return NextResponse.json({ error: `Type ${DELETE_CONFIRMATION} to confirm.` }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const { data: sub } = await admin.from("subscriptions").select("plan, status").eq("user_id", user.id).maybeSingle();
  if (sub?.plan === "pro" && sub?.status === "active") {
    return NextResponse.json(
      { error: "Cancel Pro first (Settings › Plan), then delete your account. You won't be charged again." },
      { status: 409 },
    );
  }

  // Uploaded papers live under papers/<user id>/.
  const { data: files } = await admin.storage.from(PAPERS_BUCKET).list(user.id, { limit: 1000 });
  if (Array.isArray(files) && files.length) {
    const { error: rmError } = await admin.storage.from(PAPERS_BUCKET).remove(files.map((f) => `${user.id}/${f.name}`));
    if (rmError) return NextResponse.json({ error: "Couldn't remove your uploaded files. Try again." }, { status: 500 });
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: "Couldn't delete your account. Email us and we'll do it." }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
