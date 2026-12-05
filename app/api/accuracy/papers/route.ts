import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { staffUser } from "@/lib/accuracy/auth";
import { PaperImport, firstError, paperRow } from "@/lib/accuracy/import";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

/** Admin: every paper with how far its marking has got. */
export async function GET() {
  if (!(await staffUser("admin"))) return notFound();
  const admin = supabaseAdmin();
  const [papers, scripts, answers] = await Promise.all([
    admin.from("accuracy_papers").select("id, subject_key, subject_label, title, max_marks, created_at").order("created_at"),
    admin.from("accuracy_scripts").select("paper_id, consent_confirmed"),
    admin.from("accuracy_answers").select("question:accuracy_questions!inner(paper_id), marks:accuracy_marks(marker_type)").limit(20_000),
  ]);
  if (papers.error) return NextResponse.json({ error: "setup_required" }, { status: 503 });

  type A = { question: { paper_id: string } | null; marks: { marker_type: string }[] | null };
  const stats = new Map<string, { scripts: number; answers: number; ai: number; teacher: number }>();
  const get = (id: string) => stats.get(id) ?? stats.set(id, { scripts: 0, answers: 0, ai: 0, teacher: 0 }).get(id)!;
  for (const s of scripts.data ?? []) get(s.paper_id).scripts++;
  for (const a of (answers.data ?? []) as unknown as A[]) {
    if (!a.question) continue;
    const st = get(a.question.paper_id);
    st.answers++;
    if (a.marks?.some((m) => m.marker_type === "ai")) st.ai++;
    if (a.marks?.some((m) => m.marker_type === "teacher")) st.teacher++;
  }
  return NextResponse.json({
    papers: (papers.data ?? []).map((p) => ({ ...p, ...get(p.id) })),
  });
}

/** Admin: add a paper written by the team, with its marking points. */
export async function POST(req: Request) {
  const me = await staffUser("admin");
  if (!me) return notFound();
  const parsed = PaperImport.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });

  const admin = supabaseAdmin();
  const { data: paper, error } = await admin.from("accuracy_papers").insert(paperRow(parsed.data, me.id)).select("id").single();
  if (error || !paper) return NextResponse.json({ error: "Couldn't save the paper." }, { status: 500 });

  const { error: qErr } = await admin.from("accuracy_questions").insert(
    parsed.data.questions.map((q) => ({ paper_id: paper.id, number: q.number, question_text: q.question_text, max_marks: q.max_marks, mark_points: q.mark_points })),
  );
  if (qErr) {
    await admin.from("accuracy_papers").delete().eq("id", paper.id);
    return NextResponse.json({ error: "Couldn't save the questions." }, { status: 500 });
  }
  return NextResponse.json({ id: paper.id, questions: parsed.data.questions.length });
}
