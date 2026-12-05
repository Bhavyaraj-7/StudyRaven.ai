import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

const TABLES = { task: "tasks", cards: "flashcards", session: "study_sessions" } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/sidekick/undo { kind, ids }: takes back something Rook just
 * saved. Deletes only the student's own rows (their session, row-level
 * security, and the user_id check), at most 10 at a time.
 */
export async function POST(req: Request) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { kind?: unknown; ids?: unknown };
  const table = typeof body.kind === "string" && body.kind in TABLES ? TABLES[body.kind as keyof typeof TABLES] : null;
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string" && UUID.test(id)).slice(0, 10) : [];
  if (!table || ids.length === 0) return NextResponse.json({ error: "Nothing to undo." }, { status: 400 });

  const { error } = await sb.from(table).delete().eq("user_id", user.id).in("id", ids);
  if (error) {
    console.error("[sidekick:undo]", error.message);
    return NextResponse.json({ error: "Couldn't undo just now. Try again in a moment." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
