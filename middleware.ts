import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { flag } from "@/lib/flags";
import { consentOk, type ConsentStatus } from "@/lib/consent-copy";

const AUTH_PAGES = ["/login", "/signup", "/forgot-password"];
// Reachable before a parent agrees: the consent page itself; Settings,
// where a student can always export or delete their data; and the staff
// pages, which check staff_roles themselves.
const CONSENT_FREE = ["/consent", "/settings", "/admin", "/review"];

/**
 * Supabase's Next.js integration requires the session to be refreshed on
 * every request that touches auth state — getUser() validates the token
 * and, if it's expired, refreshes it and re-writes the cookie. Skipping
 * this (as a prior version of this file did, to save the network call)
 * breaks correctness: server components can't refresh a stale token
 * themselves, so they bounce to /login while middleware still sees the
 * old cookie and bounces back to /dashboard — an infinite redirect loop.
 * The matcher below keeps this call off the public landing page and
 * static assets so it only runs where it's actually needed.
 */
// Without these keys every signed-in page would crash to a blank screen.
// Say what's missing instead (names only; no values are ever shown).
const SETUP_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Setup needed - StudyRavenAI</title></head>
<body style="font-family:system-ui,sans-serif;max-width:560px;margin:80px auto;padding:0 20px;line-height:1.6">
<h1 style="font-size:24px">StudyRavenAI can't reach its database</h1>
<p>Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code>.env.local</code>. Find both in Supabase: Project Settings, API.</p>
<p>Then stop the server with Ctrl+C and run <code>npm run dev</code> again. Keys are only read when the server starts.</p>
<p>On Vercel: add them under Settings, Environment Variables, and redeploy.</p>
</body></html>`;

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: { headers: req.headers } });

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return new NextResponse(SETUP_PAGE, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        get(name: string) {
          return req.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          req.cookies.set({ name, value, ...options });
          res = NextResponse.next({ request: { headers: req.headers } });
          res.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          req.cookies.set({ name, value: "", ...options });
          res = NextResponse.next({ request: { headers: req.headers } });
          res.cookies.set({ name, value: "", ...options });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = req.nextUrl.pathname;
  const authed = Boolean(user);

  if (AUTH_PAGES.includes(path)) {
    if (authed) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    return res;
  }

  if (!authed) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", path);
    return NextResponse.redirect(url);
  }

  // Parental consent (master prompt 1b.3): off unless FLAG_PARENTAL_CONSENT
  // is on. Then every app page waits for a parent's yes (or a Grade 12
  // student's 18+ declaration). If the table can't be read, nobody is
  // locked out.
  if (flag("FLAG_PARENTAL_CONSENT") && !CONSENT_FREE.some((p) => path === p || path.startsWith(`${p}/`))) {
    const { data, error } = await supabase.from("parental_consents").select("status").eq("student_id", user!.id).maybeSingle();
    if (!error && !consentOk((data?.status ?? null) as ConsentStatus | null)) {
      return NextResponse.redirect(new URL("/consent", req.url));
    }
  }

  return res;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/subjects/:path*",
    "/studio/:path*",
    "/papers/:path*",
    "/marks/:path*",
    "/mocks/:path*",
    "/snap/:path*",
    "/fix/:path*",
    "/flashcards/:path*",
    "/focus/:path*",
    "/tracker/:path*",
    "/log/:path*",
    "/stats/:path*",
    "/college/:path*",
    "/schedule/:path*",
    "/settings/:path*",
    "/profile/:path*",
    "/review/:path*",
    "/admin/:path*",
    "/onboarding",
    "/consent",
    "/login",
    "/signup",
    "/forgot-password",
  ],
};
