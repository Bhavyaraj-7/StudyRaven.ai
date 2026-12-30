import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MetadataRoute } from "next";
import { flag } from "@/lib/flags";
import { PAGE_UPDATED, absoluteUrl, legalUpdated } from "@/lib/seo";

type Entry = MetadataRoute.Sitemap[number];

function legal(name: "privacy" | "terms" | "refunds"): string | undefined {
  try {
    return legalUpdated(readFileSync(join(process.cwd(), "content", "legal", `${name}.md`), "utf8"));
  } catch {
    return undefined;
  }
}

/**
 * Public pages that should appear in search, each with the date its content
 * really last changed (not the build time, which tells Google nothing).
 * Sign-in pages, the welcome film and everything behind a login stay out.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: [string, number, Entry["changeFrequency"], string | undefined][] = [
    ["/", 1, "weekly", PAGE_UPDATED["/"]],
    ["/about", 0.8, "monthly", PAGE_UPDATED["/about"]],
    ["/faq", 0.8, "monthly", PAGE_UPDATED["/faq"]],
    ["/contact", 0.5, "yearly", PAGE_UPDATED["/contact"]],
    ["/privacy", 0.3, "yearly", legal("privacy")],
    ["/terms", 0.3, "yearly", legal("terms")],
    ["/refunds", 0.3, "yearly", legal("refunds")],
  ];
  if (flag("FLAG_ACCURACY_PAGE")) pages.splice(3, 0, ["/accuracy", 0.7, "weekly", PAGE_UPDATED["/accuracy"]]);
  return pages.map(([path, priority, changeFrequency, updated]) => ({
    url: absoluteUrl(path),
    ...(updated ? { lastModified: updated } : {}),
    changeFrequency,
    priority,
  }));
}
