import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Crawlers may read the public site; app, admin and API routes are off limits. */
export default function robots(): MetadataRoute.Robots {
  // Preview deployments are never indexed.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/dev", "/review", "/parent", "/auth/", "/onboarding", "/schools/"],
    },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
