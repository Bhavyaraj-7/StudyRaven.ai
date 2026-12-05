import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-server";
import { staffUser } from "@/lib/accuracy/auth";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

/** Reviewers: marks students flagged as wrong, oldest first. No student names or ids are sent. */
export async function GET() {
  if (!(await staffUser("reviewer"))) return notFound();
  const { data, error } = await supabaseAdmin()
    .from("mark_flags")
    .select("id, question_no, question, scheme, answer, marks_awarded, max_marks, note, status, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(50);
  if (error) return NextResponse.json({ error: "setup_required" }, { status: 503 });
  return NextResponse.json({ flags: data ?? [] });
}

/** Reviewers: "upheld" (the mark was right) or "changed" (the student was right). */
export async function PATCH(req: Request) {
  if (!(await staffUser("reviewer"))) return notFound();
  const parsed = z.object({ id: z.string().uuid(), status: z.enum(["upheld", "changed"]) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose an outcome." }, { status: 400 });
  const { error } = await supabaseAdmin().from("mark_flags").update({ status: parsed.data.status }).eq("id", parsed.data.id).eq("status", "open");
  if (error) return NextResponse.json({ error: "Couldn't save that." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
