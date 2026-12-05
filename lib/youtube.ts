/**
 * Short explainer videos for a weak topic, from the YouTube Data API v3.
 * Server only: the key never reaches the browser. Only the topic and subject
 * names are sent to Google, never anything about the student. Strict
 * safe-search is always on (most students are under 18).
 *
 * Quota: a search costs 100 of the 10,000 free daily units, so results are
 * cached for a week per topic and shared by every student.
 */

const API_DEFAULT = "https://youtube.googleapis.com/youtube/v3";
const WEEK = 60 * 60 * 24 * 7;

export interface Explainer {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  minutes: number;
  url: string;
}

export function youtubeEnabled(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY);
}

/** "Electricity" + "Physics" -> "Electricity Physics IGCSE explained". */
export function explainerQuery(topic: string, subject?: string | null): string {
  const clean = (s: string) => s.replace(/[^\p{L}\p{N}\s'+\-/().,]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const t = clean(topic);
  const s = subject ? clean(subject) : "";
  const both = s && !t.toLowerCase().includes(s.toLowerCase()) ? `${t} ${s}` : t;
  return `${both} IGCSE explained`;
}

/** ISO 8601 durations like PT7M31S or PT1H2M -> seconds. */
export function isoSeconds(iso: string): number {
  const m = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  const [, d, h, min, s] = m.map((x) => Number(x) || 0);
  return d * 86400 + h * 3600 + min * 60 + s;
}

async function get(path: string, params: Record<string, string>): Promise<unknown> {
  const base = process.env.YOUTUBE_BASE_URL || API_DEFAULT; // override for tests
  const res = await fetch(`${base}/${path}?${new URLSearchParams(params)}`, {
    // Header, not ?key=, so the key never appears in URLs or logs.
    headers: { "X-Goog-Api-Key": process.env.YOUTUBE_API_KEY ?? "", Accept: "application/json" },
    next: { revalidate: WEEK },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`YouTube ${path} ${res.status}`);
  return res.json();
}

interface SearchItem {
  id?: { videoId?: string };
  snippet?: { title?: string; channelTitle?: string; thumbnails?: Record<string, { url?: string }> };
}
interface VideoItem {
  id?: string;
  contentDetails?: { duration?: string };
}

/** Up to `max` videos between 2 and 15 minutes long, best match first. */
export async function findExplainers(topic: string, subject?: string | null, max = 3): Promise<Explainer[]> {
  const search = (await get("search", {
    part: "snippet",
    type: "video",
    q: explainerQuery(topic, subject),
    maxResults: "8",
    safeSearch: "strict",
    relevanceLanguage: "en",
    videoEmbeddable: "true",
    videoDuration: "medium", // 4 to 20 minutes; trimmed to 15 below
  })) as { items?: SearchItem[] };
  const hits = (search.items ?? []).filter((i) => i.id?.videoId && i.snippet?.title);
  if (hits.length === 0) return [];

  const details = (await get("videos", {
    part: "contentDetails",
    id: hits.map((h) => h.id!.videoId!).join(","),
  })) as { items?: VideoItem[] };
  const seconds = new Map((details.items ?? []).map((v) => [v.id, isoSeconds(v.contentDetails?.duration ?? "")]));

  const out: Explainer[] = [];
  for (const h of hits) {
    const id = h.id!.videoId!;
    const secs = seconds.get(id) ?? 0;
    if (secs < 120 || secs > 900) continue; // 2 to 15 minutes
    const thumbs = h.snippet!.thumbnails ?? {};
    out.push({
      id,
      title: decodeEntities(h.snippet!.title!),
      channel: decodeEntities(h.snippet!.channelTitle ?? ""),
      thumbnail: thumbs.medium?.url ?? thumbs.high?.url ?? thumbs.default?.url ?? `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
      minutes: Math.max(1, Math.round(secs / 60)),
      url: `https://www.youtube.com/watch?v=${id}`,
    });
    if (out.length >= max) break;
  }
  return out;
}

/** The API returns titles with HTML entities (&#39; &amp; &quot;). */
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
