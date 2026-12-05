import { z } from "zod";

/**
 * Snap and mark: pure rules (no network). A student photographs a question
 * and their handwritten answer, checks what we read, then it's marked
 * against a mark scheme and every lost mark goes into Win back.
 */
export const MAX_PHOTOS = 3;
export const MAX_SCHEME_PHOTOS = 2;
/** Decoded size per photo. The browser shrinks photos well below this first. */
export const MAX_PHOTO_BYTES = 1_500_000;
export const MAX_MARKS = 30;

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

export function cleanPhotos(raw: unknown, max: number, required: boolean): { ok: true; photos: string[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return required ? { ok: false, error: "Add a photo of your answer." } : { ok: true, photos: [] };
  if (!Array.isArray(raw)) return { ok: false, error: "Those photos didn't come through. Try again." };
  if (required && raw.length === 0) return { ok: false, error: "Add a photo of your answer." };
  if (raw.length > max) return { ok: false, error: `Up to ${max} photos at a time.` };
  for (const p of raw) {
    const m = typeof p === "string" ? DATA_URL.exec(p) : null;
    if (!m) return { ok: false, error: "Use a JPG, PNG or WebP photo." };
    if (Math.floor((m[2].length * 3) / 4) > MAX_PHOTO_BYTES) return { ok: false, error: "That photo is too large. Try again: we shrink it first." };
  }
  return { ok: true, photos: raw as string[] };
}

export const ReadReply = z.object({
  question: z.string().max(4_000).catch(""),
  answer: z.string().max(6_000).catch(""),
  scheme: z.string().max(4_000).catch(""),
  marks: z.coerce.number().int().min(1).max(MAX_MARKS).nullable().catch(null),
  unclear: z.array(z.string().max(120)).max(10).catch([]),
});
export type ReadResult = z.infer<typeof ReadReply>;

export const READ_SYSTEM = `You transcribe a student's exam work from photos, exactly as written.
- "question": the printed or written exam question, including its parts and any data given.
- "answer": the student's handwritten answer and working, line by line. Copy it exactly, including mistakes and crossed-out-free text; never correct, complete or improve it.
- "scheme": the official mark scheme text, only if a mark-scheme photo is given; otherwise "".
- "marks": the question's total marks if printed (e.g. [4]), otherwise null.
- "unclear": words or symbols you could not read; write [?] in their place in the answer.
Ignore anything that is not the question, the answer or the mark scheme, including names and school details.
Reply as JSON with exactly these keys.`;

export function readPrompt(answerPhotos: number, schemePhotos: number): string {
  const a = answerPhotos === 1 ? "The first photo is" : `The first ${answerPhotos} photos are`;
  return schemePhotos ? `${a} the question and the student's answer. The last ${schemePhotos === 1 ? "photo is" : `${schemePhotos} photos are`} the official mark scheme.` : `${a} the question and the student's answer. No mark scheme photo was given.`;
}

export const SchemeReply = z.object({ points: z.array(z.string().min(1).max(300)).min(1).max(15) });

export const SCHEME_SYSTEM = `You write a mark scheme for ONE IGCSE or IB exam question, the way an examiner would.
Give one creditworthy point per mark (method and accuracy marks for calculations), short and specific.
Reply as JSON: { "points": ["<point 1>", "<point 2>", ...] }`;

export const schemeText = (points: string[]) => points.map((p, i) => `${i + 1}. ${p.trim()}`).join("\n");

export interface MarkInput {
  subject: string;
  subjectId: string | null;
  question: string;
  answer: string;
  scheme: string;
  maxMarks: number;
}

export function cleanMarkInput(raw: Record<string, unknown>): { ok: true; input: MarkInput } | { ok: false; error: string } {
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const question = str(raw.question, 4_000);
  const answer = str(raw.answer, 6_000);
  if (!question) return { ok: false, error: "Add the question so we know what's being asked." };
  if (!answer) return { ok: false, error: "There's no answer to mark yet." };
  const maxMarks = Number(raw.maxMarks);
  if (!Number.isInteger(maxMarks) || maxMarks < 1 || maxMarks > MAX_MARKS) return { ok: false, error: `Set the question's total marks (1 to ${MAX_MARKS}).` };
  const subjectId = typeof raw.subjectId === "string" && /^[0-9a-f-]{36}$/.test(raw.subjectId) ? raw.subjectId : null;
  return { ok: true, input: { subject: str(raw.subject, 80) || "General", subjectId, question, answer, scheme: str(raw.scheme, 4_000), maxMarks } };
}

/** The Win back row for a snapped answer that lost marks, or null at full marks. */
export function lostMarkRow(input: MarkInput, mark: { marks: number; max: number; why: string }, scheme: string, userId: string) {
  if (mark.marks >= mark.max) return null;
  return {
    user_id: userId,
    subject_id: input.subjectId,
    subject_name: input.subject,
    question: input.question.slice(0, 2000),
    your_answer: input.answer.slice(0, 2000),
    correct_answer: scheme.slice(0, 2000),
    topic: null,
    marks_lost: mark.max - mark.marks,
    max_marks: mark.max,
    why: mark.why.slice(0, 500),
  };
}
