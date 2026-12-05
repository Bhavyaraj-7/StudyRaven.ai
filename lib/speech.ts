/**
 * Read-aloud helpers for the browser's built-in speech (no key, no server:
 * the text never leaves the device).
 */

/** Strips Markdown so it reads naturally: no "hash hash", stars or link URLs. */
export function speakable(md: string): string {
  const lines = md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/(\*\*|__|~~)/g, "")
    .replace(/(^|[\s(])[*_]([^*_\n]+)[*_](?=[\s).,;:!?]|$)/gm, "$1$2")
    .replace(/\|/g, " ")
    .replace(/^\s*:?-{3,}:?\s*$/gm, "")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  // A line break is a pause: end each line with a full stop unless it has one.
  return lines.map((l) => (/[.!?:;]$/.test(l) ? l : `${l}.`)).join(" ");
}

/**
 * Chrome stops long utterances after about 15 seconds, so speech is queued in
 * sentence-sized pieces of at most `max` characters.
 */
export function speechChunks(text: string, max = 220): string[] {
  const sentences = text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]*\s*/g) ?? [];
  const out: string[] = [];
  let cur = "";
  for (const raw of sentences) {
    const s = raw.trim();
    if (!s) continue;
    if (s.length > max) {
      if (cur) out.push(cur), (cur = "");
      let rest = s;
      while (rest.length > max) {
        const cut = rest.lastIndexOf(" ", max);
        const at = cut > max / 2 ? cut : max;
        out.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
      }
      cur = rest;
    } else if ((cur + " " + s).trim().length > max) {
      out.push(cur);
      cur = s;
    } else {
      cur = (cur + " " + s).trim();
    }
  }
  if (cur) out.push(cur);
  return out;
}

/** Cambridge spelling and accent first, then Indian English, then any English. */
export function pickVoice<V extends { lang: string }>(voices: V[]): V | undefined {
  const by = (re: RegExp) => voices.find((v) => re.test(v.lang));
  return by(/^en[-_]GB/i) ?? by(/^en[-_]IN/i) ?? by(/^en\b/i);
}
