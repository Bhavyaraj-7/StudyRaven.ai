import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { flag } from "@/lib/flags";
import { youtubeEnabled } from "@/lib/youtube";
import { istDay } from "@/lib/study-log";
import { availablePages, cleanAction } from "@/lib/sidekick";

/**
 * POST /api/sidekick/act { action }: runs one action the student tapped.
 * The action comes from the browser, so it is checked again here against
 * the student's own subjects, and written with their session (row-level
 * security keeps every row theirs).
 */
export async function POST(req: Request) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { action?: unknown };
  const { data: subjectRows } = await sb.from("subjects").select("id, name").eq("user_id", user.id);
  const subjects = (subjectRows ?? []) as { id: string; name: string }[];
  const idOf = (name: string | null) => (name ? (subjects.find((s) => s.name === name)?.id ?? null) : null);

  const action = cleanAction(body.action, {
    subjects: subjects.map((s) => s.name),
    pages: availablePages(flag("FLAG_SNAP_MARK")),
    videos: youtubeEnabled(),
    today: istDay(new Date()),
  });
  if (!action) return NextResponse.json({ error: "Rook can't do that one. Ask again in a different way." }, { status: 400 });

  const ids = (rows: { id: string }[] | null) => (rows ?? []).map((r) => r.id);
  const fail = (what: string, e: { message: string }) => {
    console.error(`[sidekick:${action.type}]`, e.message);
    return NextResponse.json({ error: `Couldn't ${what} just now. Try again in a moment.` }, { status: 500 });
  };

  switch (action.type) {
    case "add_task": {
      const { data, error } = await sb.from("tasks").insert({
        user_id: user.id,
        title: action.title,
        // Midday India time on the day, so it shows on that date everywhere.
        due_date: action.due ? `${action.due}T12:00:00+05:30` : null,
        subject_id: idOf(action.subject),
        priority: action.priority,
        status: "pending",
      }).select("id");
      if (error) return fail("add the task", error);
      return NextResponse.json({ ok: true, done: "Added to your tasks.", href: "/schedule", undo: { kind: "task", ids: ids(data) } });
    }
    case "flashcards": {
      const subjectId = idOf(action.subject);
      const { data, error } = await sb
        .from("flashcards")
        .insert(action.cards.map((c) => ({ user_id: user.id, subject_id: subjectId, front: c.front, back: c.back })))
        .select("id");
      if (error) return fail("save the cards", error);
      return NextResponse.json({
        ok: true,
        done: `Saved ${action.cards.length} ${action.cards.length === 1 ? "card" : "cards"}.`,
        href: "/flashcards",
        undo: { kind: "cards", ids: ids(data) },
      });
    }
    case "log_study": {
      const { data, error } = await sb.from("study_sessions").insert({
        user_id: user.id,
        minutes: action.minutes,
        subject_id: idOf(action.subject),
        subject_name: action.subject,
        kind: "manual",
        ended_at: new Date().toISOString(),
      }).select("id");
      if (error) return fail("log your time", error);
      return NextResponse.json({ ok: true, done: `Logged ${action.minutes} min.`, href: "/log", undo: { kind: "session", ids: ids(data) } });
    }
    default:
      // "open", "focus", "mock" and "explainer" run in the browser; nothing to write.
      return NextResponse.json({ ok: true, done: "" });
  }
}
