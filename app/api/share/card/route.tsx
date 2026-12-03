import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { activityByDay, currentStreak, istDay, weekStart } from "@/lib/study-log";
import { CARD_SIZES, cleanName, headline, type CardFormat, type CardNumbers } from "@/lib/share-card";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// next/og can't read the site's CSS variables, so the palette is spelled
// out (white, black and the accent blue only).
const PAPER = "rgb(252, 252, 250)";
const INK = "rgb(11, 11, 12)";
const GRAY = "rgb(82, 82, 91)";
const LINE = "rgb(226, 226, 221)";
const BLUE = "rgb(31, 79, 216)";

async function numbers(userId: string): Promise<{ n: CardNumbers; name: string }> {
  const sb = supabaseServer();
  const since = new Date(Date.now() - 62 * 86_400_000).toISOString();
  const monthStart = `${istDay(new Date()).slice(0, 7)}-01`;
  const safe = async <T,>(p: PromiseLike<{ data: T[] | null; error: unknown }>) => {
    const { data, error } = await p;
    return error ? [] : (data ?? []);
  };
  const [won, sessions, mocks, drills, papers, profile] = await Promise.all([
    safe<{ marks_lost: number; won_back_at: string }>(sb.from("mistakes").select("marks_lost, won_back_at").eq("user_id", userId).not("won_back_at", "is", null)),
    safe<{ minutes: number; subject_name: string | null; kind: "focus" | "manual"; ended_at: string }>(sb.from("study_sessions").select("minutes, subject_name, kind, ended_at").eq("user_id", userId).gte("ended_at", since)),
    safe<{ taken_at: string }>(sb.from("mock_tests").select("taken_at").eq("user_id", userId).gte("taken_at", since)),
    safe<{ drill_date: string }>(sb.from("drills").select("drill_date").eq("user_id", userId).gte("drill_date", since.slice(0, 10))),
    safe<{ done_on: string }>(sb.from("past_papers").select("done_on").eq("user_id", userId).gte("done_on", since.slice(0, 10))),
    sb.from("profiles").select("name").eq("id", userId).maybeSingle(),
  ]);
  const week = weekStart();
  const map = activityByDay({ sessions, mocks: mocks.map((m) => m.taken_at), drills: drills.map((d) => d.drill_date), papers: papers.map((p) => p.done_on) });
  return {
    n: {
      wonBackAll: won.reduce((s, m) => s + (m.marks_lost ?? 0), 0),
      wonBackWeek: won.filter((m) => m.won_back_at && istDay(m.won_back_at) >= week).reduce((s, m) => s + (m.marks_lost ?? 0), 0),
      streak: currentStreak(map),
      mocksMonth: mocks.filter((m) => m.taken_at && istDay(m.taken_at) >= monthStart).length,
    },
    name: cleanName(profile.data?.name as string | undefined),
  };
}

// Inter (SIL Open Font License, public/fonts/Inter-OFL.txt): next/og's
// built-in font has no bold, which made the headline number look thin.
let fonts: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" }[]> | null = null;
function loadFonts(origin: string) {
  fonts ??= Promise.all(
    ([["Inter-Regular.otf", 400], ["Inter-Bold.otf", 700]] as const).map(async ([file, weight]) => {
      const r = await fetch(`${origin}/fonts/${file}`);
      if (!r.ok) throw new Error(`font ${file}: ${r.status}`);
      return { name: "Inter", data: await r.arrayBuffer(), weight, style: "normal" as const };
    }),
  ).catch(() => {
    fonts = null; // try again next time; this card uses the built-in font
    return [];
  });
  return fonts;
}

async function logo(origin: string): Promise<string | null> {
  try {
    const r = await fetch(`${origin}/brand/studyraven-logo-128.png`, { cache: "force-cache" });
    if (!r.ok) return null;
    return `data:image/png;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * The signed-in student's progress card, as a PNG (or, with ?as=json, the
 * numbers behind it). Private: generated per request, never cached or stored.
 */
export async function GET(req: Request) {
  const {
    data: { user },
  } = await supabaseServer().auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const url = new URL(req.url);
  const { n, name } = await numbers(user.id);
  if (url.searchParams.get("as") === "json") return NextResponse.json({ numbers: n, headline: headline(n) });

  const h = headline(n);
  if (!h) return NextResponse.json({ error: "Nothing to share yet." }, { status: 404 });
  const format: CardFormat = url.searchParams.get("format") === "story" ? "story" : "square";
  const size = CARD_SIZES[format];
  const who = url.searchParams.get("name") === "1" && name ? `${name}'s progress` : "My progress";
  const [mark, fontList] = await Promise.all([logo(url.origin), loadFonts(url.origin)]);
  const story = format === "story";
  const facts = [
    // Never repeat the headline as a fact underneath it.
    n.streak > 1 && !h.label.includes("in a row") ? `${n.streak}-day streak` : null,
    n.mocksMonth > 0 && !h.label.includes("mock") ? `${n.mocksMonth} ${n.mocksMonth === 1 ? "mock" : "mocks"} this month` : null,
    n.wonBackAll > n.wonBackWeek && h.label.includes("week") ? `${n.wonBackAll} won back in total` : null,
  ].filter(Boolean) as string[];

  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: PAPER, color: INK, fontFamily: "Inter", padding: story ? "140px 96px" : "88px 88px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          {mark && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mark} width={72} height={72} alt="" />
          )}
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>StudyRavenAI</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 36, color: GRAY }}>{who}</div>
          <div style={{ fontSize: story ? 360 : 300, fontWeight: 800, color: BLUE, letterSpacing: -12, lineHeight: 1 }}>{h.big}</div>
          <div style={{ fontSize: story ? 64 : 58, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.1, maxWidth: 860 }}>{h.label}</div>
          <div style={{ width: 120, height: 8, background: BLUE, borderRadius: 8, marginTop: 40 }} />
          {facts.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 40 }}>
              {facts.map((f) => (
                <div key={f} style={{ display: "flex", fontSize: 38, color: INK }}>
                  {f}
                </div>
              ))}
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, borderTop: `3px solid ${LINE}`, paddingTop: 36 }}>
          <div style={{ fontSize: 34, fontWeight: 600 }}>Marked against the real mark scheme.</div>
          <div style={{ fontSize: 34, color: BLUE }}>studyravenai.com</div>
        </div>
      </div>
    ),
    { ...size, fonts: fontList.length ? fontList : undefined },
  );
  image.headers.set("Cache-Control", "private, no-store");
  return image;
}
