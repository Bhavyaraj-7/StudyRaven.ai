import { NextResponse } from "next/server";
import { consumeQuota, quotaResponse, recordTokens, refundQuota } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase-server";
import { z } from "zod";
import { chatJson, type Usage } from "@/lib/ai/client";
import { aiErrorResponse } from "@/lib/ai/errors";
import { escapeHtml, sendLifecycleEmail } from "@/lib/resend";
import { markAgainstScheme, mapLimit, supabaseMarkCache } from "@/lib/marking/scheme-marker";
import { answerFor, droppedMarks, schemeFor, totalMarks, type QuestionReceipt } from "@/lib/marking/paper";
import { GATE_MESSAGE, predictedGradeGate } from "@/lib/accuracy/gate";

export const maxDuration = 60;

// Request: caps stop oversized payloads from becoming oversized AI bills.
const Body = z.object({
  subject_id: z.string().uuid().nullish(),
  subject: z.string().trim().min(1).max(120),
  questions: z
    .array(z.object({ q: z.coerce.number().int(), text: z.string().max(4_000), marks: z.coerce.number().min(0).max(50) }))
    .min(1)
    .max(40),
  mark_scheme: z
    .array(z.object({ q: z.coerce.number().int(), answer: z.string().max(4_000), marks: z.coerce.number().min(0).max(50) }))
    .max(40),
  answers: z.record(z.string(), z.string().max(6_000)),
  attempt_id: z.string().uuid().nullish(),
});

// The overview: feedback, topics and a predicted grade. The marks themselves
// come from the per-question marker above and are never changed here.
const Overview = z.object({
  predicted_grade: z.string().trim().max(3).catch("U"),
  feedback: z.string().max(3_000).catch(""),
  topic_breakdown: z
    .array(
      z.object({
        topic: z.string().max(200),
        correct: z.coerce.number().min(0),
        total: z.coerce.number().min(0),
        comment: z.string().max(500).catch(""),
      }),
    )
    .max(30)
    .catch([]),
});

const OVERVIEW_SYSTEM = `You are an IGCSE examiner writing the overview for a mock that has ALREADY been marked question by question.
Do not re-mark anything and do not change any marks. Using the marks given:
- "feedback": 3-5 sentences: what they did well, the weakest areas, one concrete next step.
- "topic_breakdown": group the questions into topics; "correct" and "total" are the marks earned and available in that topic, taken from the marks given.
- "predicted_grade": "A*" | "A" | "B" | "C" | "D" | "E" | "U" for this paper alone.
Reply as JSON: { "predicted_grade": string, "feedback": string, "topic_breakdown": [ { "topic": string, "correct": number, "total": number, "comment": string } ] }`;

const add = (a: Usage, b: Usage): Usage => ({
  promptTokens: a.promptTokens + b.promptTokens,
  completionTokens: a.completionTokens + b.completionTokens,
});

export async function POST(req: Request) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "That mock couldn't be sent for marking. Reload the page and try again." },
      { status: 400 },
    );
  }
  const { subject_id, subject, questions, mark_scheme, answers, attempt_id } = parsed.data;

  const quota = await consumeQuota(user.id, "marking");
  if (!quota.ok) return quotaResponse(quota);

  try {
    // 1. Every question on its own, at temperature 0, remembered by
    //    fingerprint: the same answer always gets the same mark.
    const cache = supabaseMarkCache();
    let usage: Usage = { promptTokens: 0, completionTokens: 0 };
    const receipts: QuestionReceipt[] = await mapLimit(questions, 4, async (q) => {
      const r = await markAgainstScheme(
        { questionText: q.text, maxMarks: q.marks, schemeAnswer: schemeFor(mark_scheme, q.q), answer: answerFor(answers, q.q) },
        { cache },
      );
      usage = add(usage, r.usage);
      return { q: q.q, marks: r.marks, max: r.max, hit: r.hit, missed: r.missed, why: r.why, cached: r.cached };
    });
    const score = totalMarks(receipts);
    const max_score = questions.reduce((sum, q) => sum + q.marks, 0);

    // 2. The overview. If it fails, the student still gets their marks.
    let overview: z.infer<typeof Overview> = { predicted_grade: "", feedback: "", topic_breakdown: [] };
    try {
      const marked = receipts.map((r) => ({
        q: r.q,
        question: questions.find((x) => x.q === r.q)?.text.slice(0, 600),
        marks: `${r.marks}/${r.max}`,
        missed: r.missed,
      }));
      const res = await chatJson(Overview, OVERVIEW_SYSTEM, `Subject: ${subject}\nTotal: ${score}/${max_score}\n\nMARKED QUESTIONS:\n${JSON.stringify(marked, null, 2)}`, {
        task: "analysis",
      });
      overview = res.data;
      usage = add(usage, res.usage);
    } catch (e) {
      console.error("mock overview failed (marks still returned):", e);
    }
    recordTokens(user.id, "marking", usage);

    // R0 gate: with FLAG_GATE_PREDICTED_GRADES on, a subject shows predicted
    // grades only once its marking has passed the accuracy bar.
    const gate = await predictedGradeGate(subject);
    const predicted_grade = gate.allowed ? overview.predicted_grade || null : null;
    const predicted_grade_note = gate.allowed ? null : GATE_MESSAGE[gate.reason];

    const mistakes = droppedMarks(questions, mark_scheme, answers, receipts);
    const question_marks = receipts.map(({ cached: _cached, ...r }) => r);
    const row = {
      user_id: user.id,
      subject_id: subject_id || null,
      score,
      max_score,
      feedback: overview.feedback,
      predicted_grade,
      topic_breakdown: overview.topic_breakdown,
    };
    // question_marks needs 20261129_consistent_marking.sql; save without it
    // until that has been run.
    let saved = await sb.from("mock_tests").insert({ ...row, question_marks }).select("id").single();
    if (saved.error) saved = await sb.from("mock_tests").insert(row).select("id").single();

    // Error journal: every dropped mark, for review later. Non-fatal.
    if (mistakes.length) {
      const rows = mistakes.slice(0, 30).map((m) => ({ ...m, user_id: user.id, subject_id: subject_id || null, subject_name: subject ?? null }));
      let { error: mErr } = await sb.from("mistakes").insert(rows);
      // max_marks needs 20261130_winback.sql; journal without it until then.
      if (mErr) ({ error: mErr } = await sb.from("mistakes").insert(rows.map(({ max_marks: _max, ...r }) => r)));
      if (mErr) console.error("error journal insert failed:", mErr.message);
    }

    // Results email: fire-and-forget, never blocks the student's result.
    const journalUrl = `${process.env.NEXT_PUBLIC_APP_URL}/stats`;
    sendLifecycleEmail(user.id, {
      subject: `${subject}: ${score}/${max_score}`,
      title: "Your mock is marked",
      body: `
        <p><strong>${escapeHtml(subject)}</strong></p>
        <p style="font-size:32px;font-weight:600;margin:12px 0">${score}<span style="color:#8A8A8A;font-size:18px">/${max_score}</span></p>
        ${overview.feedback ? `<p>${escapeHtml(overview.feedback)}</p>` : ""}
        ${mistakes.length ? `<p style="margin-top:16px"><a href="${journalUrl}" style="color:#0A0A0A;text-decoration:underline">Review the ${mistakes.length} questions where you dropped marks →</a></p>` : ""}
      `,
    }).catch((e) => console.error("mock results email failed:", e));

    // Mark the attempt completed so the abandoned-mock reminder skips it.
    if (attempt_id) {
      await sb
        .from("mock_attempts")
        .update({ completed_at: new Date().toISOString() })
        .eq("id", attempt_id)
        .eq("user_id", user.id);
    }

    return NextResponse.json({
      ...overview,
      predicted_grade,
      predicted_grade_note,
      score,
      max_score,
      mistakes,
      mock_test_id: saved.data?.id ?? null,
      questions: receipts,
    });
  } catch (e) {
    await refundQuota(quota, e);
    return aiErrorResponse(e, {
      busy: "We couldn't mark this: the AI is busy. Your answers are still on this page. Try again in a minute.",
      timeout: "Marking took too long. Your answers are still on this page. Try again in a minute.",
    });
  }
}
