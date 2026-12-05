import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { checkLink, LinkReadError, readLink } from "@/lib/link-reader";

export const maxDuration = 30;

/** Studio: read a public web page as text, to use as source material. */
export async function POST(req: Request) {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { url?: unknown };
  const link = checkLink(typeof body.url === "string" ? body.url : "");
  if (!link.ok) return NextResponse.json({ error: link.error }, { status: 400 });

  try {
    const { title, text } = await readLink(link.url);
    if (text.length < 200) {
      return NextResponse.json(
        { error: "That page has almost no text to learn from. Try another link, or upload your notes as a file." },
        { status: 422 },
      );
    }
    return NextResponse.json({ url: link.url, title, text });
  } catch (e) {
    const busy = e instanceof LinkReadError && e.kind === "busy";
    return NextResponse.json(
      {
        error: busy
          ? "The page reader is busy. Try again in a minute."
          : "We couldn't read that page. It may need a login or block readers. Try another link.",
      },
      { status: busy ? 503 : 502 },
    );
  }
}
