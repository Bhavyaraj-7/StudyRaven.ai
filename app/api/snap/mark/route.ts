import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { flag } from "@/lib/flags";
import { consumeQuota, quotaResponse, recordTokens, refundQuota } from "@/lib/rate-limit";
import { chatJson } from "@/lib/ai/client";
import { aiErrorResponse } from "@/lib/ai/errors";
import { markAgainstScheme, supabaseMarkCache } from "@/lib/marking/scheme-marker";
import { SCHEME_SYSTEM, SchemeReply, cleanMarkInput, lostMarkRow, schemeText } from "@/lib/snap";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Marks the checked text against the official scheme if the student gave
 * one, or a scheme our AI writes first (and says so). Same answer, same
 * mark: verdicts are cached. Every lost mark goes into Win back.
 */
export async function POST(req: Request) {
  if (!flag("FLAG_SNAP_MARK")) return NextResponse.json({ error: "Snap and mark isn't switched on yet." }, { status: 503 });
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const parsed = cleanMarkInput(await req.json().catch(() => ({})));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const input = parsed.input;

  const quota = await consumeQuota(user.id, "marking");
  if (!quota.ok) return quotaResponse(quota);

  try {
    let scheme = input.scheme;
    const aiScheme = !scheme;
    if (aiScheme) {
      const prompt = `SUBJECT: ${input.subject}\nQUESTION (${input.maxMarks} mark${input.maxMarks === 1 ? "" : "s"}):\n${input.question}`;
      const { data, usage } = await chatJson(SchemeReply, SCHEME_SYSTEM, prompt, { task: "marking", temperature: 0 });
      recordTokens(user.id, "marking", usage);
      scheme = schemeText(data.points.slice(0, Math.max(input.maxMarks + 2, 3)));
    }

    const mark = await markAgainstScheme(
      { questionText: input.question, maxMarks: input.maxMarks, schemeAnswer: scheme, answer: input.answer },
      { cache: supabaseMarkCache() },
    );
    recordTokens(user.id, "marking", mark.usage);

    const row = lostMarkRow(input, mark, scheme, user.id);
    let added = 0;
    if (row) {
      let { error } = await sb.from("mistakes").insert(row);
      // max_marks needs 20261130_winback.sql; keep the item without it until then.
      if (error) ({ error } = await sb.from("mistakes").insert({ ...row, max_marks: undefined }));
      if (!error) added = row.marks_lost;
    }
    return NextResponse.json({
      mark: { marks: mark.marks, max: mark.max, hit: mark.hit, missed: mark.missed, why: mark.why, cached: mark.cached },
      scheme,
      aiScheme,
      addedToWinBack: added,
    });
  } catch (e) {
    await refundQuota(quota, e);
    return aiErrorResponse(e);
  }
}
