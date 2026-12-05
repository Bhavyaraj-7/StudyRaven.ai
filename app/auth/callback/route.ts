import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { SCHOOL_BLOCKED, isSchoolBlock } from "@/lib/auth-errors";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeRedirectPath(url.searchParams.get("next"));

  // Google sent the student back with an error (e.g. a school account that
  // blocks unapproved apps). Show it in plain words on the sign-in page.
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    const description = url.searchParams.get("error_description");
    const reason = isSchoolBlock(oauthError, description) ? SCHOOL_BLOCKED : description || oauthError;
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(reason)}`, req.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", req.url));
  }

  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          cookieStore.set({ name, value: "", ...options });
        },
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(error.message)}`, req.url),
    );
  }

  // If profile is empty (first-time Google user), route to onboarding.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("grade, curriculum")
      .eq("id", user.id)
      .maybeSingle();
    if (!profile?.grade) {
      return NextResponse.redirect(new URL("/onboarding", req.url));
    }
  }

  return NextResponse.redirect(new URL(next, req.url));
}
