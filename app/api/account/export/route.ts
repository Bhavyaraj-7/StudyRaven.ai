import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase-server";
import { PAPERS_BUCKET, USER_TABLES, exportFilename, redact } from "@/lib/account-data";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 60;

/** Settings › Download my data: every row we hold for the signed-in student, as one JSON file. */
export async function GET() {
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  const admin = supabaseAdmin();
  const tables: Record<string, unknown[]> = {};
  const skipped: string[] = [];
  for (const { table, column } of USER_TABLES) {
    const { data, error } = await admin.from(table).select("*").eq(column, user.id).limit(10_000);
    if (error) {
      skipped.push(table);
      continue;
    }
    tables[table] = (data ?? []).map((row) => redact(row as Record<string, unknown>));
  }

  const { data: files } = await admin.storage.from(PAPERS_BUCKET).list(user.id, { limit: 1000 });

  const body = {
    exported_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      sign_in_methods: (user.identities ?? []).map((i) => i.provider),
    },
    tables,
    uploaded_files: (Array.isArray(files) ? files : []).map((f) => ({ name: f.name, size: f.metadata?.size ?? null, created_at: f.created_at })),
    note: "Secrets such as Google access tokens are left out on purpose. Email us to ask about anything else.",
    ...(skipped.length ? { not_included: skipped } : {}),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFilename()}"`,
      "Cache-Control": "no-store",
    },
  });
}
