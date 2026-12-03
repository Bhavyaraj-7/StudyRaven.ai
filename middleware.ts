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
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: { headers: req.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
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
    "/fix/:path*",
    "/flashcards/:path*",
    "/focus/:path*",
    "/tracker/:path*",
    "/log/:path*",
    "/stats/:path*",
    "/college/:path*",
    "/schedule/:path*",
    "/settings/:path*",
    "/review/:path*",
    "/admin/:path*",
    "/onboarding",
    "/consent",
    "/login",
    "/signup",
    "/forgot-password",
  ],
};
