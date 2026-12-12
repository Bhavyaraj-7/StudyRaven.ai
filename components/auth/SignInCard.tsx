"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import GoogleButton from "@/components/auth/GoogleButton";
import OtpInput from "@/components/auth/OtpInput";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { friendlyAuthError } from "@/lib/auth-errors";
import { chromeIntentUrl, detectInApp, type InApp } from "@/lib/inapp";
import { clearStudentData } from "@/lib/sign-out";

type Step = "email" | "code" | "password";
const RESEND_SECONDS = 60;
const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-4 py-3 text-ink outline-none transition-colors focus:border-accent";

/**
 * Sign-in for /login and /signup (§9.1): Google first, then a 6-digit email
 * code (not a magic link: school scanners pre-click links and links opened
 * on another phone break). Passwords still work behind "Use password
 * instead". Inside Instagram-style in-app browsers, Google can't work, so
 * we offer "Open in Chrome" and the email code instead.
 */
export default function SignInCard({ mode, redirect, initialError }: { mode: "login" | "signup"; redirect: string; initialError?: string | null }) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>(initialError ? friendlyAuthError(initialError) : "");
  const [resendIn, setResendIn] = useState(0);
  const [inApp, setInApp] = useState<InApp | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => setInApp(detectInApp(navigator.userAgent)), []);
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function landing() {
    // First sign-in (no grade yet) goes to onboarding; everyone else onwards.
    const sb = supabaseBrowser();
    const { data } = await sb.auth.getUser();
    let next = redirect;
    if (data.user) {
      const { data: profile } = await sb.from("profiles").select("grade").eq("id", data.user.id).maybeSingle();
      if (!profile?.grade) next = "/onboarding";
    }
    // Whoever used this browser before may not have signed out. A full
    // page load also drops anything of theirs still held in memory.
    clearStudentData({ keepPlans: true });
    window.location.assign(next);
  }

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError("");
    const { error: err } = await supabaseBrowser().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (err) return setError(friendlyAuthError(err.message));
    setCode("");
    setStep("code");
    setResendIn(RESEND_SECONDS);
  }

  async function verify(token: string) {
    setBusy(true);
    setError("");
    const { error: err } = await supabaseBrowser().auth.verifyOtp({ email: email.trim(), token, type: "email" });
    if (err) {
      setBusy(false);
      setCode("");
      return setError(friendlyAuthError(err.message));
    }
    await landing();
  }

  async function withPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const sb = supabaseBrowser();
    const { error: err } =
      mode === "signup"
        ? await sb.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/onboarding` } })
        : await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setBusy(false);
      return setError(friendlyAuthError(err.message));
    }
    await landing();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <h1 className="font-display text-h2 font-semibold">{mode === "signup" ? "Create your account" : "Log in"}</h1>
      <p className="mt-2 text-graytext">{mode === "signup" ? "Free plan, no card needed" : "Welcome back to StudyRavenAI."}</p>

      {step !== "code" && (
        <div className="mt-8">
          {inApp?.inApp ? (
            <div className="rounded-object border border-grayline bg-study-tint p-4 text-sm">
              <p className="font-semibold">Google sign-in doesn&apos;t work inside {inApp.app}.</p>
              <p className="mt-1 text-graytext">Open this page in {inApp.ios ? "Safari" : "Chrome"}, or use an email code below.</p>
              <div className="mt-3">
                {inApp.android ? (
                  <a href={chromeIntentUrl(window.location.href)} className="font-semibold text-accent underline underline-offset-4">
                    Open in Chrome
                  </a>
                ) : (
                  <button type="button" onClick={copyLink} className="font-semibold text-accent underline underline-offset-4">
                    {copied ? "Link copied. Paste it in Safari." : "Copy link for Safari"}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <GoogleButton next={mode === "signup" ? "/onboarding" : redirect} onSignedIn={landing} />
          )}
        </div>
      )}

      {step === "email" && (
        <>
          <div className="my-6 flex items-center gap-3 text-xs text-graymute">
            <div className="h-px flex-1 bg-grayline" />
            or use your email
            <div className="h-px flex-1 bg-grayline" />
          </div>
          <form onSubmit={sendCode}>
            <label className="block">
              <span className="text-sm font-medium text-graytext">Email</span>
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} />
            </label>
            <Button type="submit" loading={busy} className="mt-4 w-full">
              Email me a code
            </Button>
          </form>
          <button type="button" onClick={() => setStep("password")} className="mt-4 w-full text-center text-sm font-medium text-graytext underline-offset-4 hover:text-ink hover:underline">
            Use password instead
          </button>
        </>
      )}

      {step === "code" && (
        <div className="mt-8">
          <p className="text-graytext">
            We sent a 6-digit code to <span className="font-semibold text-ink">{email}</span>. It may take a minute, and check spam.
          </p>
          <div className="mt-5">
            <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={busy} />
          </div>
          <div className="mt-5 flex items-center justify-between text-sm">
            <button type="button" onClick={() => setStep("email")} className="font-medium text-graytext underline-offset-4 hover:text-ink hover:underline">
              Wrong email?
            </button>
            <button
              type="button"
              disabled={resendIn > 0 || busy}
              onClick={() => sendCode()}
              className="font-medium text-accent underline-offset-4 hover:underline disabled:text-graymute disabled:no-underline"
            >
              {resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
            </button>
          </div>
        </div>
      )}

      {step === "password" && (
        <form onSubmit={withPassword} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-graytext">Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} />
          </label>
          <label className="block">
            <span className="flex items-center justify-between text-sm font-medium text-graytext">
              Password
              {mode === "login" && (
                <Link href="/forgot-password" className="text-xs underline">
                  Forgot password?
                </Link>
              )}
            </span>
            <input
              type="password"
              required
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT}
            />
          </label>
          <Button type="submit" loading={busy} className="w-full">
            {mode === "signup" ? "Create account" : "Log in"}
          </Button>
          <button type="button" onClick={() => setStep("email")} className="w-full text-center text-sm font-medium text-graytext underline-offset-4 hover:text-ink hover:underline">
            Use an email code instead
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error}
          {/school account/.test(error) && (
            <>
              {" "}
              <Link href="/schools/allow-access" className="font-semibold underline">
                What to tell your school
              </Link>
            </>
          )}
        </p>
      )}

      <p className="mt-8 text-center text-sm text-graytext">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-ink underline">
              Log in
            </Link>
          </>
        ) : (
          <>
            No account yet?{" "}
            <Link href="/signup" className="font-medium text-ink underline">
              Sign up
            </Link>
          </>
        )}
      </p>
      <p className="mt-4 text-center text-xs text-graymute">
        By continuing you agree to our{" "}
        <Link href="/terms" className="underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline">
          Privacy policy
        </Link>
        .
      </p>
    </div>
  );
}
