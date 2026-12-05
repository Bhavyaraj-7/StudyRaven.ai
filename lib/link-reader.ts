/**
 * Studio "from a link": turns a public web page into clean text with Jina
 * Reader (r.jina.ai), so Studio can build notes, flashcards or a quiz from it.
 * Only the link is sent to Jina, never anything about the student. Works
 * without a key at a low rate limit; JINA_API_KEY (optional) raises it.
 */

const READER = "https://r.jina.ai/";
export const LINK_TEXT_LIMIT = 30000;

export type LinkCheck = { ok: true; url: string } | { ok: false; error: string };

/** Accepts "example.com/page" or a full http(s) link to a public site. */
export function checkLink(raw: string): LinkCheck {
  const s = raw.trim();
  if (!s) return { ok: false, error: "Paste a link first." };
  if (s.length > 2000) return { ok: false, error: "That link is too long." };
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
  } catch {
    return { ok: false, error: "That doesn't look like a web link." };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    return { ok: false, error: "Use a link that starts with https://" };
  }
  const host = u.hostname.toLowerCase();
  const isPrivate =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.startsWith("[") ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    !host.includes(".");
  if (isPrivate) return { ok: false, error: "Use a link to a public web page." };
  if (u.username || u.password) return { ok: false, error: "Use a link without a login in it." };
  u.hash = "";
  return { ok: true, url: u.toString() };
}

/** Jina returns "Title: …", "URL Source: …" and then "Markdown Content:". */
export function parseReader(raw: string): { title: string; text: string } {
  const title = raw.match(/^Title:[ \t]*(.*)$/m)?.[1]?.trim() ?? "";
  const marker = "Markdown Content:";
  const at = raw.indexOf(marker);
  const text = (at >= 0 ? raw.slice(at + marker.length) : raw)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links keep their words
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { title, text: text.slice(0, LINK_TEXT_LIMIT) };
}

export class LinkReadError extends Error {
  constructor(public readonly kind: "busy" | "unreadable") {
    super(kind);
  }
}

export async function readLink(url: string): Promise<{ title: string; text: string }> {
  const headers: Record<string, string> = { Accept: "text/plain" };
  const key = process.env.JINA_API_KEY;
  if (key) headers.Authorization = `Bearer ${key}`;
  let res: Response;
  try {
    res = await fetch(READER + url, { headers, cache: "no-store", signal: AbortSignal.timeout(25000) });
  } catch {
    throw new LinkReadError("unreadable");
  }
  if (res.status === 429) throw new LinkReadError("busy");
  if (!res.ok) throw new LinkReadError("unreadable");
  return parseReader(await res.text());
}
