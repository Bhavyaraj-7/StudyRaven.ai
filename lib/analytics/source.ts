/**
 * Where a visit came from, from the referrer and UTM tags only (first-party,
 * no cookies, no IPs). Pure, so the admin numbers are traceable and tested.
 * "AI assistants" (ChatGPT, Perplexity, Gemini, Copilot, Claude) is the
 * answer-engine (AEO) channel.
 */
export type Group = "Search" | "AI assistants" | "Social" | "Messaging" | "Video" | "Email" | "Campaign" | "Direct" | "Other";

const HOSTS: [RegExp, string][] = [
  [/(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$|(^|\.)openai\.com$/, "chatgpt"],
  [/(^|\.)perplexity\.ai$/, "perplexity"],
  [/(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$/, "gemini"],
  [/(^|\.)copilot\.microsoft\.com$/, "copilot"],
  [/(^|\.)claude\.ai$/, "claude"],
  [/(^|\.)mail\.google\.com$|(^|\.)outlook\.(live|office)\.com$|(^|\.)mail\.yahoo\.com$/, "email"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, "facebook"],
  [/(^|\.)whatsapp\.com$|(^|\.)wa\.me$/, "whatsapp"],
  [/(^|\.)t\.me$|(^|\.)telegram\.org$/, "telegram"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "youtube"],
  [/(^|\.)x\.com$|(^|\.)twitter\.com$|(^|\.)t\.co$/, "x"],
  [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/, "linkedin"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)snapchat\.com$/, "snapchat"],
];

export const GROUP_OF: Record<string, Group> = {
  google: "Search",
  bing: "Search",
  duckduckgo: "Search",
  chatgpt: "AI assistants",
  perplexity: "AI assistants",
  gemini: "AI assistants",
  copilot: "AI assistants",
  claude: "AI assistants",
  instagram: "Social",
  facebook: "Social",
  x: "Social",
  linkedin: "Social",
  reddit: "Social",
  snapchat: "Social",
  whatsapp: "Messaging",
  telegram: "Messaging",
  youtube: "Video",
  email: "Email",
  direct: "Direct",
};

export const LABEL: Record<string, string> = {
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  chatgpt: "ChatGPT",
  perplexity: "Perplexity",
  gemini: "Gemini",
  copilot: "Copilot",
  claude: "Claude",
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X (Twitter)",
  linkedin: "LinkedIn",
  reddit: "Reddit",
  snapchat: "Snapchat",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  youtube: "YouTube",
  email: "Email",
  direct: "Direct or unknown",
};

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 30);

/** Source key for a visit. UTM wins (it's deliberate tagging); then the referrer; else direct. */
export function sourceOf(referrer: string, utmSource: string | null, ownHost: string): string {
  if (utmSource && clean(utmSource)) {
    const u = clean(utmSource);
    const known = Object.keys(LABEL).find((k) => u === k || u.startsWith(k));
    return known ?? `utm:${u}`;
  }
  let host = "";
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "direct";
  }
  if (!host || host === ownHost || host.endsWith(`.${ownHost.replace(/^www\./, "")}`) || host === ownHost.replace(/^www\./, "")) return "direct";
  const hit = HOSTS.find(([re]) => re.test(host));
  return hit ? hit[1] : `site:${host.replace(/^www\./, "").slice(0, 40)}`;
}

export function groupOf(source: string): Group {
  if (GROUP_OF[source]) return GROUP_OF[source];
  if (source.startsWith("utm:")) return "Campaign";
  return "Other";
}

export function labelOf(source: string): string {
  if (LABEL[source]) return LABEL[source];
  if (source.startsWith("utm:")) return `Campaign: ${source.slice(4)}`;
  if (source.startsWith("site:")) return source.slice(5);
  return source;
}

/** Visits are counted per path with no query string, ids or tokens. */
export function cleanPath(path: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  const p = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (/^\/(api|_next|admin|dev)(\/|$)/.test(p)) return null;
  return p.slice(0, 120);
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|headless|lighthouse|pingdom|uptime/i;
export function isBot(ua: string | null): boolean {
  return !ua || BOT.test(ua);
}

/**
 * Rows in page_views_daily with these paths count visits (one per browser
 * session), not pages. "new" means this browser hadn't been here before.
 * Real paths always start with "/", so these can't clash with a page.
 */
export const VISIT_NEW = "(visit:new)";
export const VISIT_RETURN = "(visit:return)";
export const isVisitRow = (path: string): boolean => path === VISIT_NEW || path === VISIT_RETURN;
