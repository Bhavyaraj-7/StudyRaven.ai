import { z } from "zod";
import { subjectKey } from "./gate";

// What the team pastes into /admin/accuracy. Pure validation, unit-tested.
// Papers are written by the team in the board's style (never past-paper
// text), and scripts carry anonymous codes only, never names.

const MarkPoint = z.object({
  id: z.string().trim().min(1).max(20),
  text: z.string().trim().min(1).max(600),
  marks: z.number().int().min(1).max(10),
});

const Question = z.object({
  number: z.number().int().min(1).max(200),
  question_text: z.string().trim().min(1).max(4_000),
  max_marks: z.number().int().min(1).max(50),
  mark_points: z.array(MarkPoint).min(1).max(30),
});

export const PaperImport = z
  .object({
    subject_label: z.string().trim().min(1).max(120),
    subject_key: z.string().trim().max(120).optional(),
    title: z.string().trim().min(1).max(200),
    grade_boundaries: z
      .array(z.object({ grade: z.string().trim().min(1).max(3), min: z.number().int().min(0) }))
      .max(12)
      .default([]),
    questions: z.array(Question).min(1).max(100),
  })
  .superRefine((p, ctx) => {
    const numbers = new Set<number>();
    for (const q of p.questions) {
      if (numbers.has(q.number)) ctx.addIssue({ code: "custom", message: `Question ${q.number} appears twice.` });
      numbers.add(q.number);
      const ids = q.mark_points.map((m) => m.id);
      if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: `Question ${q.number} repeats a marking point id.` });
      const available = q.mark_points.reduce((s, m) => s + m.marks, 0);
      if (available < q.max_marks) {
        ctx.addIssue({ code: "custom", message: `Question ${q.number}: marking points add up to ${available}, less than its ${q.max_marks} marks.` });
      }
    }
    const total = p.questions.reduce((s, q) => s + q.max_marks, 0);
    for (const b of p.grade_boundaries) {
      if (b.min > total) ctx.addIssue({ code: "custom", message: `Boundary ${b.grade} (${b.min}) is above the paper total (${total}).` });
    }
  });

export type PaperInput = z.infer<typeof PaperImport>;

export function paperRow(p: PaperInput, userId: string) {
  return {
    subject_key: subjectKey(p.subject_key || p.subject_label.replace(/\(.*?\)/g, "")),
    subject_label: p.subject_label,
    title: p.title,
    max_marks: p.questions.reduce((s, q) => s + q.max_marks, 0),
    grade_boundaries: p.grade_boundaries,
    created_by: userId,
  };
}

/** Anonymous codes like S-014. Anything that could be a name is refused. */
export const SCRIPT_LABEL = /^[A-Z]{1,3}-\d{1,4}$/;

export const ScriptsImport = z.object({
  paper_id: z.string().uuid(),
  scripts: z
    .array(
      z.object({
        label: z.string().trim().regex(SCRIPT_LABEL, "Use an anonymous code like S-014, never a name."),
        // The team must hold written student and parent consent for every script.
        consent_confirmed: z.literal(true, { errorMap: () => ({ message: "Every script needs consent_confirmed: true." }) }),
        in_sample: z.boolean().default(false),
        answers: z.record(z.string(), z.string().max(6_000)),
      }),
    )
    .min(1)
    .max(200),
});

export type ScriptsInput = z.infer<typeof ScriptsImport>;

/** Answer rows for the scripts, keyed to the paper's question ids. Blank answers are kept (they score 0). */
export function answerRows(
  scripts: { id: string; label: string }[],
  input: ScriptsInput["scripts"],
  questionIdByNumber: Map<number, string>,
): { rows: { script_id: string; question_id: string; answer_text: string }[]; errors: string[] } {
  const errors: string[] = [];
  const rows: { script_id: string; question_id: string; answer_text: string }[] = [];
  const idByLabel = new Map(scripts.map((s) => [s.label, s.id]));
  for (const s of input) {
    const scriptId = idByLabel.get(s.label);
    if (!scriptId) continue;
    for (const [num, text] of Object.entries(s.answers)) {
      const questionId = questionIdByNumber.get(Number(num));
      if (!questionId) {
        errors.push(`${s.label}: there is no question ${num} on this paper.`);
        continue;
      }
      rows.push({ script_id: scriptId, question_id: questionId, answer_text: text });
    }
    for (const [num, id] of questionIdByNumber) {
      if (!(String(num) in s.answers)) rows.push({ script_id: scriptId, question_id: id, answer_text: "" });
    }
  }
  return { rows, errors };
}

export function firstError(e: z.ZodError): string {
  const i = e.issues[0];
  const where = i.path.length ? `${i.path.join(".")}: ` : "";
  return `${where}${i.message}`;
}
