import type { Metadata } from "next";
import { SITE } from "@/lib/site";

/**
 * SEO helpers for public pages. Every indexable page gets one canonical URL
 * on www.studyravenai.com, a title under ~60 characters (the root layout
 * adds " | StudyRavenAI") and a description of roughly 120 to 160
 * characters that answers "what is this page" in its first sentence.
 */

export const NOINDEX = { index: false, follow: false } as const;

/** Home page title. Used as-is, without the " | StudyRavenAI" template. */
export const HOME_TITLE = "StudyRavenAI: study plans and marked mocks for IGCSE and IB";

export const HOME_DESCRIPTION =
  "Free study plans and mock tests marked against the mark scheme, for IGCSE and IB students in Grades 8–12. Plus Studio, flashcards and a college guide.";

/** When each public page's content last changed (YYYY-MM-DD). Update it in the same pull request as the change. */
export const PAGE_UPDATED: Record<string, string> = {
  "/": "2026-12-30",
  "/about": "2026-12-30",
  "/faq": "2026-12-30",
  "/contact": "2026-12-05",
  "/accuracy": "2026-12-05",
};

/** "last updated 5 December 2026" from a legal page's markdown, as YYYY-MM-DD. */
export function legalUpdated(markdown: string): string | undefined {
  const m = markdown.match(/last updated (\d{1,2}) ([A-Za-z]+) (\d{4})/i);
  if (!m) return undefined;
  const d = new Date(`${m[2]} ${m[1]}, ${m[3]} 12:00 UTC`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

export function absoluteUrl(path: string): string {
  return path === "/" ? `${SITE.url}/` : `${SITE.url}${path}`;
}

/**
 * The site-wide share card (app/opengraph-image.tsx). A page that sets its
 * own Open Graph tags replaces the inherited image, so pageMeta adds it back.
 */
export const SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "StudyRavenAI: study plans and marked mock tests for IGCSE and IB, Grades 8–12",
};

interface PageMetaInput {
  /** Short page title; the root layout appends " | StudyRavenAI". */
  title: string;
  description: string;
  /** The page's own path, e.g. "/faq". Becomes the canonical URL. */
  path: string;
  /** Keep the page out of search results (it still works normally). */
  noindex?: boolean;
}

/** Metadata for one page: title, description, canonical URL and matching Open Graph and X tags. */
export function pageMeta({ title, description, path, noindex }: PageMetaInput): Metadata {
  const full = `${title} | ${SITE.name}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: full, description, url: path, type: "website", siteName: SITE.name, locale: "en_IN", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title: full, description, images: [SHARE_IMAGE.url] },
    ...(noindex ? { robots: NOINDEX } : {}),
  };
}
