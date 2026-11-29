import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/** At most this many flags a day per student, to keep the review queue honest. */
const FLAGS_PER_DAY = 20;

const Body = z.object({
  mock_test_id: z.string().uuid().nullish(),
  q: z.coerce.number().int().nullish(),
  question: z.string().trim().min(1).max(4_000),
  scheme: z.string().max(4_000).nullish(),
  answer: z.string().max(6_000).nullish(),
  marks: z.coerce.number().min(0).max(50),
  max: z.coerce.number().min(0).max(50),
  note: z.string().trim().max(500).nullish(),
});

/** "Flag this mark": a student thinks a mark is wrong. A reviewer checks it. */
export async function POST(req: Request) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "That flag was incomplete. Reload and try again." }, { status: 400 });
  const f = parsed.data;

  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count, error: countError } = await sb
    .from("mark_flags")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since);
  if (countError) {
    return NextResponse.json({ error: "Flagging isn't switched on yet. Email us about the mark instead." }, { status: 503 });
  }
  if ((count ?? 0) >= FLAGS_PER_DAY) {
    return NextResponse.json({ error: "You've flagged a lot today. Email us if more marks look wrong." }, { status: 429 });
  }

  const { error } = await sb.from("mark_flags").insert({
    user_id: user.id,
    mock_test_id: f.mock_test_id ?? null,
    question_no: f.q ?? null,
    question: f.question,
    scheme: f.scheme ?? null,
    answer: f.answer ?? null,
    marks_awarded: f.marks,
    max_marks: f.max,
    note: f.note || null,
  });
  if (error) return NextResponse.json({ error: "Couldn't save the flag. Try again." }, { status: 500 });
  return NextResponse.json({ flagged: true });
}
