/** The one public address (lib/site.ts SITE.url). */
const SITE_URL = "https://www.studyravenai.com";

/** Production vercel.app hostnames that should send visitors to SITE_URL. */
const VERCEL_HOSTS = ["study-raven.vercel.app"];

/** First path segments that are never indexed (signed-in app, sign-in, staff, parent links). */
const PRIVATE_SECTIONS = [
  "dashboard", "subjects", "studio", "papers", "marks", "mocks", "snap", "fix", "flashcards", "focus",
  "tracker", "log", "stats", "college", "schedule", "settings", "profile", "onboarding", "consent",
  "parent", "review", "admin", "dev", "login", "signup", "forgot-password", "reset-password", "auth",
  "welcome",
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }] },
  // Baseline security headers (master prompt §14). A full script-src CSP
  // needs per-request nonces for Next's inline scripts; that's a later step.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          // camera=(self) is for Snap & Mark (photo marking) later.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        ],
      },
      // Pages behind a login, sign-in pages and staff pages never belong in
      // search results, even if a crawler reaches them through a link.
      {
        source: `/:section(${PRIVATE_SECTIONS.join("|")})/:rest*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  async redirects() {
    return [
      // /college-guide was a dead public path (404); send it to the college
      // section on the landing page.
      { source: "/college-guide", destination: "/#college", permanent: true },
      // The production deployment's vercel.app address shows the same pages
      // as studyravenai.com. One address per page, so search engines don't
      // split the site in two. Preview deployments use other hostnames and
      // are not affected.
      ...VERCEL_HOSTS.map((value) => ({
        source: "/:path*",
        has: [{ type: "host", value }],
        destination: `${SITE_URL}/:path*`,
        permanent: true,
      })),
    ];
  },
  // While FLAG_ACCURACY_PAGE is off, /accuracy is a plain 404. The page
  // can't do this itself: a notFound() from a statically built page is
  // served without the site's styles (a white page in dark mode). Flags
  // are read at build time anyway, so this matches the page.
  async rewrites() {
    const on = ["1", "true"].includes((process.env.FLAG_ACCURACY_PAGE || "").trim().toLowerCase());
    return { beforeFiles: on ? [] : [{ source: "/accuracy", destination: "/_not-found-accuracy" }] };
  },
};
module.exports = nextConfig;


