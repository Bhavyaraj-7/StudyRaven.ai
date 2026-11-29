import { supabaseAdmin } from "@/lib/supabase-server";
import { DEFAULT_BAR, computeAccuracy, type AccuracyResult, type Bar, type GradeBoundary, type MarkedAnswer } from "./metrics";

// Builds an accuracy run for one subject from real marks. Only consented
// scripts count. Runs are saved unpublished; an admin publishes them.

interface RawAnswer {
  id: string;
  script_id: string;
  script: { consent_confirmed: boolean; paper_id: string } | null;
  question: { id: string; max_marks: number } | null;
  marks: { marker_type: "ai" | "teacher"; marks_awarded: number }[] | null;
}

export function toMarkedAnswers(raw: RawAnswer[]): MarkedAnswer[] {
  return raw
    .filter((a) => a.script?.consent_confirmed && a.question)
    .map((a) => {
      const marks = a.marks ?? [];
      const ai = marks.find((m) => m.marker_type === "ai");
      return {
        scriptId: a.script_id,
        questionId: a.question!.id,
        maxMarks: a.question!.max_marks,
        ai: ai ? Number(ai.marks_awarded) : null,
        teachers: marks.filter((m) => m.marker_type === "teacher").map((m) => Number(m.marks_awarded)),
      };
    });
}

export const METHOD =
  "Teachers marked anonymised answers blind, without seeing the AI's mark or each other's. The AI marked the same answers. " +
  "A script counts only when every answer has an AI mark and at least one teacher mark; where two teachers marked, their average is used. " +
  "Grades use StudyRavenAI's own estimated boundaries for each paper, not official ones.";

export function runRow(subject: { key: string; label: string }, r: AccuracyResult, bar: Bar, userId: string) {
  return {
    subject_key: subject.key,
    subject_label: subject.label,
    scripts: r.scripts,
    answers: r.answers,
    question_exact: r.questionExact,
    question_within_1: r.questionWithin1,
    total_mae: r.totalMae,
    grade_exact: r.gradeExact,
    grade_within_1: r.gradeWithin1,
    teacher_agreement_within_1: r.teacherAgreementWithin1,
    bar,
    passed: r.passed,
    method: METHOD,
    published: false,
    created_by: userId,
  };
}

export async function computeSubjectRun(subjectKey: string, bar: Bar = DEFAULT_BAR) {
  const admin = supabaseAdmin();
  const { data: papers, error } = await admin
    .from("accuracy_papers")
    .select("id, subject_label, grade_boundaries")
    .eq("subject_key", subjectKey);
  if (error) throw new Error(error.message);
  if (!papers?.length) return null;

  const ids = papers.map((p) => p.id);
  const { data: answers, error: aErr } = await admin
    .from("accuracy_answers")
    .select(
      "id, script_id, script:accuracy_scripts!inner(consent_confirmed, paper_id), question:accuracy_questions!inner(id, max_marks, paper_id), marks:accuracy_marks(marker_type, marks_awarded)",
    )
    .in("question.paper_id", ids)
    .limit(20_000);
  if (aErr) throw new Error(aErr.message);

  const raw = (answers ?? []) as unknown as RawAnswer[];
  const paperOfScript = new Map(raw.filter((a) => a.script).map((a) => [a.script_id, a.script!.paper_id]));
  const boundsOfPaper = new Map(papers.map((p) => [p.id, (p.grade_boundaries ?? []) as GradeBoundary[]]));
  const result = computeAccuracy(toMarkedAnswers(raw), (scriptId) => boundsOfPaper.get(paperOfScript.get(scriptId) ?? "") ?? [], bar);
  return { label: papers[0].subject_label as string, result };
}
