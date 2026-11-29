import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { staffUser } from "@/lib/accuracy/auth";
import { ScriptsImport, answerRows, firstError } from "@/lib/accuracy/import";

export const dynamic = "force-dynamic";

/** Admin: add anonymised, consented scripts (one student's answers each) to a paper. */
export async function POST(req: Request) {
  const me = await staffUser("admin");
  if (!me) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = ScriptsImport.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const { paper_id, scripts } = parsed.data;

  const admin = supabaseAdmin();
  const { data: questions, error } = await admin.from("accuracy_questions").select("id, number").eq("paper_id", paper_id);
  if (error || !questions?.length) return NextResponse.json({ error: "That paper has no questions." }, { status: 400 });
  const byNumber = new Map(questions.map((q) => [q.number as number, q.id as string]));

  const { data: saved, error: sErr } = await admin
    .from("accuracy_scripts")
    .insert(scripts.map((s) => ({ paper_id, label: s.label, consent_confirmed: true, in_sample: s.in_sample, created_by: me.id })))
    .select("id, label");
  if (sErr || !saved) {
    return NextResponse.json(
      { error: sErr?.code === "23505" ? "One of those script codes is already on this paper." : "Couldn't save the scripts." },
      { status: sErr?.code === "23505" ? 409 : 500 },
    );
  }

  const { rows, errors } = answerRows(saved, scripts, byNumber);
  if (errors.length) {
    await admin.from("accuracy_scripts").delete().in("id", saved.map((s) => s.id));
    return NextResponse.json({ error: errors[0] }, { status: 400 });
  }
  const { error: aErr } = await admin.from("accuracy_answers").insert(rows);
  if (aErr) {
    await admin.from("accuracy_scripts").delete().in("id", saved.map((s) => s.id));
    return NextResponse.json({ error: "Couldn't save the answers." }, { status: 500 });
  }
  return NextResponse.json({ scripts: saved.length, answers: rows.length });
}
