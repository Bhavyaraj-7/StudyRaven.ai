import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { consumeQuota, quotaResponse, recordTokens, refundQuota } from "@/lib/rate-limit";
import { aiErrorResponse } from "@/lib/ai/errors";
import { chatJson } from "@/lib/ai/client";
import { isProUser } from "@/lib/subscription";
import { flag } from "@/lib/flags";
import { loadSnapshot } from "@/lib/sidekick-data";
import {
  MAX_MESSAGE,
  PAGES,
  ReplySchema,
  availablePages,
  cleanActions,
  cleanHistory,
  cleanSuggestions,
  snapshotText,
  systemPrompt,
  userPrompt,
} from "@/lib/sidekick";

export const maxDuration = 60;

/** POST /api/sidekick { message, history?, page? } → { reply, actions } */
export async function POST(req: Request) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { message?: unknown; history?: unknown; page?: unknown };
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return NextResponse.json({ error: "Type a message for Rook first." }, { status: 400 });
  if (message.length > MAX_MESSAGE) {
    return NextResponse.json({ error: `Keep it under ${MAX_MESSAGE} characters.` }, { status: 400 });
  }
  const page = typeof body.page === "string" && body.page in PAGES ? body.page : null;

  const isPro = await isProUser(user.id);
  const quota = await consumeQuota(user.id, "sidekick", isPro);
  if (!quota.ok) return quotaResponse(quota);

  const { snapshot, subjects } = await loadSnapshot(sb, user.id, { isPro, page });
  const pages = availablePages(flag("FLAG_SNAP_MARK"));

  try {
    const { data, usage } = await chatJson(ReplySchema, systemPrompt(pages), userPrompt(snapshotText(snapshot), cleanHistory(body.history), message), {
      task: "chat",
      temperature: 0.4,
      maxTokens: 1400,
    });
    recordTokens(user.id, "sidekick", usage);
    const actions = cleanActions(data.actions, {
      subjects: subjects.map((s) => s.name),
      pages,
      videos: snapshot.videos,
      today: snapshot.today,
    });
    return NextResponse.json({
      reply: data.reply,
      actions,
      suggestions: cleanSuggestions(data.suggestions),
      left: quota.enforced ? Math.max(0, quota.limit - quota.used) : null,
    });
  } catch (e) {
    await refundQuota(quota, e);
    return aiErrorResponse(e);
  }
}
