import type { SchemeMark } from "./scheme-marker";

/** A paper's questions, scheme and answers, as the mocks page sends them. */
export interface PaperQuestion {
  q: number;
  text: string;
  marks: number;
}
export interface PaperSchemeItem {
  q: number;
  answer: string;
  marks: number;
}

/** What the student sees per question: the receipt. */
export interface QuestionReceipt extends SchemeMark {
  q: number;
  cached: boolean;
}

export interface DroppedMark {
  question: string;
  your_answer: string;
  correct_answer: string;
  topic: null;
  marks_lost: number;
  /** The question's total, so a later retry is marked out of the right number. */
  max_marks: number;
  why: string;
}

const NO_SCHEME = "No mark scheme was given for this question. Mark it against standard IGCSE expectations.";

export function schemeFor(scheme: PaperSchemeItem[], q: number): string {
  return scheme.find((s) => s.q === q)?.answer?.trim() || NO_SCHEME;
}

export function answerFor(answers: Record<string, string>, q: number): string {
  return answers[String(q)] ?? "";
}

/** The score is added up here from per-question marks, never by the AI. */
export function totalMarks(receipts: QuestionReceipt[]): number {
  return receipts.reduce((sum, r) => sum + r.marks, 0);
}

/** One error-journal entry for every question that lost marks, blanks included. */
export function droppedMarks(
  questions: PaperQuestion[],
  scheme: PaperSchemeItem[],
  answers: Record<string, string>,
  receipts: QuestionReceipt[],
): DroppedMark[] {
  return receipts
    .filter((r) => r.marks < r.max)
    .map((r) => {
      const question = questions.find((x) => x.q === r.q);
      return {
        question: (question?.text ?? "").slice(0, 2000),
        your_answer: answerFor(answers, r.q).slice(0, 2000),
        correct_answer: schemeFor(scheme, r.q).slice(0, 2000),
        topic: null,
        marks_lost: r.max - r.marks,
        max_marks: r.max,
        why: r.why.slice(0, 500),
      };
    });
}
