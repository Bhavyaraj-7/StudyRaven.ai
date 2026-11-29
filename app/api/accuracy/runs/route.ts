import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase-server";
import { staffUser } from "@/lib/accuracy/auth";
import { subjectKey } from "@/lib/accuracy/gate";
import { computeSubjectRun, runRow } from "@/lib/accuracy/runs";
import { DEFAULT_BAR } from "@/lib/accuracy/metrics";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });

/** Admin: every run, newest first. */
export async function GET() {
  if (!(await staffUser("admin"))) return notFound();
  const { data, error } = await supabaseAdmin().from("accuracy_runs").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "setup_required" }, { status: 503 });
  return NextResponse.json({ runs: data ?? [], bar: DEFAULT_BAR });
}

/** Admin: compare AI and teacher marks for a subject and save the result (unpublished). */
export async function POST(req: Request) {
  const me = await staffUser("admin");
  if (!me) return notFound();
  const parsed = z.object({ subject_key: z.string().trim().min(1).max(120) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a subject." }, { status: 400 });
  const key = subjectKey(parsed.data.subject_key);

  const computed = await computeSubjectRun(key);
  if (!computed) return NextResponse.json({ error: "No papers for that subject yet." }, { status: 404 });
  const { data, error } = await supabaseAdmin()
    .from("accuracy_runs")
    .insert(runRow({ key, label: computed.label }, computed.result, DEFAULT_BAR, me.id))
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: "Couldn't save the run." }, { status: 500 });
  return NextResponse.json({ run: data, reasons: computed.result.reasons });
}

/**
 * Admin: publish or unpublish a run. Only runs with at least one fully
 * marked script can be published, so the page never shows an empty number.
 */
export async function PATCH(req: Request) {
  if (!(await staffUser("admin"))) return notFound();
  const parsed = z.object({ id: z.string().uuid(), published: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a run." }, { status: 400 });
  const admin = supabaseAdmin();
  const { data: run } = await admin.from("accuracy_runs").select("scripts").eq("id", parsed.data.id).maybeSingle();
  if (!run) return NextResponse.json({ error: "No such run." }, { status: 404 });
  if (parsed.data.published && run.scripts < 1) return NextResponse.json({ error: "Nothing measured in this run yet." }, { status: 400 });
  const { error } = await admin.from("accuracy_runs").update({ published: parsed.data.published }).eq("id", parsed.data.id);
  if (error) return NextResponse.json({ error: "Couldn't update the run." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
