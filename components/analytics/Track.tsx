"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { cleanPath, sourceOf } from "@/lib/analytics/source";

const SESSION_KEY = "sr-src";
const FIRST_TOUCH = "sr-attr";
const SAVED = "sr-attr-saved";

function privacyOptOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string };
  return n.globalPrivacyControl === true || n.doNotTrack === "1" || (window as unknown as { doNotTrack?: string }).doNotTrack === "1";
}

/**
 * First-party, anonymous analytics (§1.2): counts a visit per page and
 * remembers the first source (search, an AI assistant, Instagram, a
 * campaign link…) so a new student's sign-up can be credited. No cookies,
 * no IPs, nothing sent at all under Do Not Track or Global Privacy Control.
 */
export default function Track() {
  const pathname = usePathname();

  useEffect(() => {
    if (privacyOptOut()) return;
    const path = cleanPath(pathname || "/");
    try {
      let source = sessionStorage.getItem(SESSION_KEY);
      // The first page of a browser session is one visit: "new" if this
      // browser has never been here, "return" otherwise.
      let visit: "new" | "return" | null = null;
      if (!source) {
        const params = new URLSearchParams(window.location.search);
        source = sourceOf(document.referrer, params.get("utm_source"), window.location.hostname);
        sessionStorage.setItem(SESSION_KEY, source);
        visit = localStorage.getItem(FIRST_TOUCH) ? "return" : "new";
        if (visit === "new") {
          localStorage.setItem(
            FIRST_TOUCH,
            JSON.stringify({
              source,
              medium: params.get("utm_medium")?.slice(0, 40) ?? null,
              campaign: params.get("utm_campaign")?.slice(0, 60) ?? null,
              landing: path ?? "/",
              at: new Date().toISOString(),
            }),
          );
        }
      }
      if (path) {
        const body = JSON.stringify(visit ? { path, source, visit } : { path, source });
        if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
          fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
        }
      }
      // Credit the sign-up once, the first time a signed-in page loads.
      const first = localStorage.getItem(FIRST_TOUCH);
      if (first && !localStorage.getItem(SAVED) && /^\/(dashboard|onboarding|studio|mocks|settings)/.test(pathname || "")) {
        fetch("/api/attribution", { method: "POST", body: first, headers: { "Content-Type": "application/json" } })
          .then((r) => r.ok && localStorage.setItem(SAVED, "1"))
          .catch(() => {});
      }
    } catch {
      // Storage blocked (private mode): count nothing rather than guess.
    }
  }, [pathname]);

  return null;
}
