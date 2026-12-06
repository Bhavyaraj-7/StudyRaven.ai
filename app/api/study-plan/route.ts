import { NextResponse } from "next/server";
import { z } from "zod";
import { consumeQuota, quotaResponse, recordTokens, refundQuota } from "@/lib/rate-limit";
import { aiErrorResponse } from "@/lib/ai/errors";
import { supabaseServer } from "@/lib/supabase-server";
import { chatJson } from "@/lib/ai/client";
import { topicsForCode } from "@/lib/igcse-topics";
import { cleanPlan, SCHEDULE_MAX } from "@/lib/week-plan";

export const maxDuration = 60;

// Checked (with one repair round in chatJson) so Home never gets a broken plan.
const Reply = z.object({ plan: z.unknown() }).transform((o, ctx) => {
  const plan = cleanPlan(o.plan);
  if (!plan) {
    ctx.addIssue({ code: "custom", message: 'plan must be 7 days like {"day":"Mon","tasks":[{"title","subject","minutes"}]}' });
    return z.NEVER;
  }
  return plan;
});

const SYSTEM = `You are an IGCSE study coach. Generate a balanced 7-day study plan as JSON.
Output JSON shape: { "plan": [ { "day": "Mon", "tasks": [ { "title": string, "subject": string, "minutes": number } ] } ] }

Structure: exactly 7 days, exactly 3 tasks per day, mix subjects across the week.

Task quality rules:
- Every task names a REAL syllabus topic from the provided topic lists — never a bare subject ("Revise algebra" is banned; "Solve 10 simultaneous-equations problems, Ch. 2 exercise style" is right).
- Rotate task types across the week: (a) learn/review a topic with notes, (b) active recall — self-quiz or flashcards on a topic studied 2-3 days earlier, (c) past-paper practice — a specific number of questions on one topic, timed.
- Vary minutes realistically: 25-60 per task, lighter on weekdays, one longer session on the weekend.
- If exam dates are provided, weight the nearest exams heaviest and say why in the title ("Physics exam in 12 days — timed paper 2 practice").
- If a test schedule is provided, prioritize those subjects/topics first.
- Sunday includes one review task covering the week's weakest area.`;

export async function POST(req: Request) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const quota = await consumeQuota(user.id, "planner");
  if (!quota.ok) return quotaResponse(quota);

  const body = await req.json().catch(() => ({}));
  const testSchedule = typeof body?.test_schedule === "string" ? body.test_schedule.trim().slice(0, SCHEDULE_MAX) : "";

  const [{ data: profile }, { data: subjects }, { data: ratedTopics }] =
    await Promise.all([
      sb.from("profiles").select("name, grade, curriculum").eq("id", user.id).maybeSingle(),
      sb.from("subjects").select("id, name, code, exam_date").eq("user_id", user.id),
      // Topic ratings drive prioritisation; table may not exist pre-migration.
      sb
        .from("topics")
        .select("name, rating, subject_id")
        .eq("user_id", user.id)
        .in("rating", ["red", "amber"])
        .then((r) => ({ data: r.error ? null : r.data })),
    ]);

  // Ground every task in the real Cambridge syllabus for the student's codes.
  const topicBlock = (subjects ?? [])
    .map((s) => {
      const topics = topicsForCode(s.code);
      if (!topics.length) return null;
      return `${s.name}: ${topics.slice(0, 12).join("; ")}`;
    })
    .filter(Boolean)
    .join("\n");

  const today = new Date().toISOString().slice(0, 10);

  // Self-rated weak topics take priority over everything except imminent exams.
  const subjectById = new Map((subjects ?? []).map((s) => [s.id, s.name]));
  const weakBlock = (ratedTopics ?? [])
    .map(
      (t) =>
        `${subjectById.get(t.subject_id) ?? "?"}: ${t.name} (${t.rating === "red" ? "shaky" : "needs work"})`,
    )
    .slice(0, 20)
    .join("\n");

  const userMsg = `Student profile:
- Grade ${profile?.grade ?? "10"} ${profile?.curriculum ?? "IGCSE"}
- Today's date: ${today}
- Subjects: ${(subjects ?? []).map((s) => `${s.name}${s.code ? ` (${s.code})` : ""}${s.exam_date ? ` exam ${s.exam_date}` : ""}`).join(", ") || "Mathematics, Physics, Chemistry"}
${topicBlock ? `\nReal syllabus topics per subject (use these EXACT topic names in tasks):\n${topicBlock}` : ""}
${weakBlock ? `\nTopics the student SELF-RATED as weak — at least half of all tasks must target these:\n${weakBlock}` : ""}
${testSchedule ? `- Test schedule provided by student:\n${testSchedule}` : "- No test schedule provided — balance the plan across the subjects above."}

Build a 7-day plan starting today.`;

  try {
    const { data: plan, usage } = await chatJson(Reply, SYSTEM, userMsg, { json: true, temperature: 0.5, maxTokens: 2200 });
    recordTokens(user.id, "planner", usage);
    return NextResponse.json({ plan });
  } catch (e) {
    await refundQuota(quota, e);
    return aiErrorResponse(e);
  }
}
