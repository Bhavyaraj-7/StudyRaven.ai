import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const Body = z.object({
  source: z.string().max(60),
  medium: z.string().max(40).nullish(),
  campaign: z.string().max(60).nullish(),
  landing: z.string().max(120).nullish(),
  at: z.string().max(40).nullish(),
});

/** Saves where a signed-in student first came from, once (never overwritten). */
export async function POST(req: Request) {
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  if (!user) return NextResponse.json({ saved: false }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ saved: false }, { status: 400 });
  const { error } = await supabaseAdmin()
    .from("profiles")
    .update({ acquisition: parsed.data })
    .eq("id", user.id)
    .is("acquisition", null);
  return NextResponse.json({ saved: !error });
}
