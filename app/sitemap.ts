import type { MetadataRoute } from "next";
import { flag } from "@/lib/flags";
import { SITE } from "@/lib/site";

/** Public pages only: everything behind a login stays out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
    ["/", 1, "weekly"],
    ["/about", 0.8, "monthly"],
    ["/welcome", 0.6, "monthly"],
    ["/signup", 0.6, "yearly"],
    ["/contact", 0.5, "yearly"],
    ["/privacy", 0.3, "yearly"],
    ["/terms", 0.3, "yearly"],
    ["/refunds", 0.3, "yearly"],
  ];
  if (flag("FLAG_ACCURACY_PAGE")) pages.splice(2, 0, ["/accuracy", 0.7, "weekly"]);
  return pages.map(([path, priority, changeFrequency]) => ({ url: `${SITE.url}${path === "/" ? "" : path}`, lastModified: now, changeFrequency, priority }));
}
