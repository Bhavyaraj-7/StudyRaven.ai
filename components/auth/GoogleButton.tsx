"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";
import { clearStudentData } from "@/lib/sign-out";
import { friendlyAuthError } from "@/lib/auth-errors";

/**
 * "Continue with Google".
 *
 * With NEXT_PUBLIC_GOOGLE_CLIENT_ID set, this shows Google's own button
 * (Google Identity Services). Google then signs the student in on our own
 * site, so its screen names studyravenai.com instead of the Supabase project
 * address (xxxx.supabase.co). The ID token goes to Supabase with
 * signInWithIdToken.
 *
 * Without that variable, or if Google's script can't load (blocked, offline,
 * old browser), it falls back to the original redirect sign-in, which works
 * everywhere but shows the Supabase address.
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || "";
const GSI_SRC = "https://accounts.google.com/gsi/client";
const LOAD_TIMEOUT_MS = 6000;

type CredentialResponse = { credential?: string };
type Gsi = {
  accounts: {
    id: {
      initialize: (options: Record<string, unknown>) => void;
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
};

function gsi(): Gsi | undefined {
  return (window as unknown as { google?: Gsi }).google;
}

/** A fresh nonce for each attempt: Google gets the hash, Supabase the raw value. */
async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

export default function GoogleButton({
  next = "/dashboard",
  onSignedIn,
}: {
  next?: string;
  /** Runs after a Google Identity Services sign-in (routing, clean-up). */
  onSignedIn?: () => void | Promise<void>;
}) {
  const [fallback, setFallback] = useState(!CLIENT_ID);
  const toRedirect = useCallback(() => setFallback(true), []);
  if (fallback) return <RedirectButton next={next} />;
  return <GoogleIdentityButton next={next} onSignedIn={onSignedIn} onUnavailable={toRedirect} />;
}

function GoogleIdentityButton({
  next,
  onSignedIn,
  onUnavailable,
}: {
  next: string;
  onSignedIn?: () => void | Promise<void>;
  onUnavailable: () => void;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const nonce = useRef("");
  const [rendered, setRendered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const render = useCallback(async () => {
    const google = gsi();
    const el = slot.current;
    if (!google || !el) return;
    const { raw, hashed } = await makeNonce();
    nonce.current = raw;
    google.accounts.id.initialize({
      client_id: CLIENT_ID,
      nonce: hashed,
      ux_mode: "popup",
      context: "signin",
      auto_select: false,
      itp_support: true,
      use_fedcm_for_button: true,
      callback: async (response: CredentialResponse) => {
        if (!response.credential) return;
        setBusy(true);
        setError(null);
        // Whoever used this browser before may not have signed out.
        clearStudentData({ keepPlans: true });
        const { error: err } = await supabaseBrowser().auth.signInWithIdToken({
          provider: "google",
          token: response.credential,
          nonce: nonce.current,
        });
        if (err) {
          setError(friendlyAuthError(err.message) || err.message);
          setBusy(false);
          void render(); // a nonce is single use
          return;
        }
        if (onSignedIn) await onSignedIn();
        else window.location.assign(next);
      },
    });
    const dark = document.documentElement.classList.contains("dark");
    el.replaceChildren();
    google.accounts.id.renderButton(el, {
      type: "standard",
      theme: dark ? "filled_black" : "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "center",
      // Google's button is 200 to 400 px wide.
      width: Math.round(Math.max(200, Math.min(400, el.parentElement?.clientWidth ?? 400))),
    });
    setRendered(true);
  }, [next, onSignedIn]);

  // If Google's script never arrives, use the redirect sign-in instead.
  useEffect(() => {
    if (rendered) return;
    const t = setTimeout(onUnavailable, LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [rendered, onUnavailable]);

  return (
    <div>
      <Script src={GSI_SRC} strategy="afterInteractive" onReady={() => void render()} onError={onUnavailable} />
      <div className="flex min-h-[44px] justify-center">
        <div ref={slot} aria-busy={busy} className={busy ? "pointer-events-none opacity-50" : undefined} />
      </div>
      {busy && <div className="mt-2 text-center text-xs text-graytext">Signing you in...</div>}
      {error && (
        <div className="mt-2 text-xs text-danger">
          {error}{" "}
          <button type="button" onClick={onUnavailable} className="font-semibold underline underline-offset-4">
            Try the other Google sign-in
          </button>
        </div>
      )}
    </div>
  );
}

/** The original sign-in: a full-page redirect through Supabase. */
function RedirectButton({ next }: { next: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setLoading(true);
    setError(null);
    // Whoever used this browser before may not have signed out.
    clearStudentData({ keepPlans: true });
    const sb = supabaseBrowser();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    // Sign-in asks Google only for openid, email and profile (Supabase's
    // default). Gmail/Classroom scopes are restricted and never asked here.
    const { error: err } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
    if (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-3 rounded-lg border border-grayline bg-paper py-3 text-sm font-medium hover:bg-graylite transition disabled:opacity-50"
      >
        <GoogleIcon />
        {loading ? "Redirecting..." : "Continue with Google"}
      </button>
      {error && (
        <div className="mt-2 text-xs text-danger">{error}</div>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.3 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8c1.8-4 5.6-6.5 9.6-6.5 3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.3 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.1C29.2 35 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.6 39.6 16.3 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.3-4.1 5.7l6.2 5.1c-.4.4 6.6-4.8 6.6-14.8 0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
