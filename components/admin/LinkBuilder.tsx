"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { SITE } from "@/lib/site";

const PAGES = [
  { value: "/", label: "Home" },
  { value: "/signup", label: "Sign up" },
  { value: "/about", label: "About" },
  { value: "/accuracy", label: "Marking accuracy" },
];
const SOURCES = ["whatsapp", "instagram", "youtube", "linkedin", "reddit", "email", "school", "poster"];
const MEDIUMS: Record<string, string> = {
  whatsapp: "message",
  instagram: "social",
  youtube: "video",
  linkedin: "social",
  reddit: "social",
  email: "email",
  school: "referral",
  poster: "offline",
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);

/**
 * Build a tagged link for a post, message or poster, so the sign-ups it
 * brings show up under Marketing › Campaigns. Nothing is saved; it only
 * writes the link.
 */
export default function LinkBuilder() {
  const [page, setPage] = useState("/");
  const [source, setSource] = useState("whatsapp");
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState(false);

  const params = new URLSearchParams({ utm_source: source, utm_medium: MEDIUMS[source] ?? "referral" });
  if (slug(campaign)) params.set("utm_campaign", slug(campaign));
  const link = `${SITE.url}${page}?${params.toString()}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard blocked: the link is selectable below
    }
  }

  const field = "mt-1 w-full rounded-input border-[1.5px] border-control-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-accent";

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium">
          Page
          <select value={page} onChange={(e) => setPage(e.target.value)} className={field}>
            {PAGES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Where you&apos;ll share it
          <select value={source} onChange={(e) => setSource(e.target.value)} className={field}>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Campaign name
          <input value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="december mock week" className={field} />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-input border border-grayline bg-paper-2 p-3">
        <code className="min-w-0 flex-1 break-all text-xs" data-testid="tagged-link">
          {link}
        </code>
        <button
          type="button"
          onClick={copy}
          className="press inline-flex items-center gap-1.5 rounded-pill bg-accent px-3 py-1.5 text-sm font-medium text-on-accent"
        >
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="mt-2 text-xs text-graymute">Visits from this link count under its source; sign-ups count under the campaign name.</p>
    </div>
  );
}
