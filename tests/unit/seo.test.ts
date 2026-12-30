import { afterEach, describe, expect, it, vi } from "vitest";
import { ALL_FAQS } from "../../content/faq";
import { FEATURE_GROUPS } from "../../content/features";
import { PRICES_INR } from "../../lib/analytics/metrics";
import { isLive, liveFeatureGroups } from "../../lib/features-live";
import { buildLlmsTxt } from "../../lib/llms";
import { HOME_DESCRIPTION, HOME_TITLE, PAGE_UPDATED, absoluteUrl, legalUpdated, pageMeta } from "../../lib/seo";
import sitemap from "../../app/sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("pageMeta", () => {
  it("sets one canonical URL and matching social tags", () => {
    const m = pageMeta({ title: "FAQ", description: "Answers.", path: "/faq" });
    expect(m.alternates?.canonical).toBe("/faq");
    expect(m.title).toBe("FAQ");
    expect((m.openGraph as { url?: string }).url).toBe("/faq");
    expect((m.openGraph as { title?: string }).title).toBe("FAQ | StudyRavenAI");
    expect(m.robots).toBeUndefined();
  });

  it("can keep a page out of search", () => {
    expect(pageMeta({ title: "x", description: "y", path: "/x", noindex: true }).robots).toEqual({ index: false, follow: false });
  });

  it("keeps the home title and description within search-result lengths", () => {
    expect(HOME_TITLE.length).toBeLessThanOrEqual(60);
    expect(HOME_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it("builds absolute URLs on the www domain", () => {
    expect(absoluteUrl("/")).toBe("https://www.studyravenai.com/");
    expect(absoluteUrl("/faq")).toBe("https://www.studyravenai.com/faq");
  });
});

describe("legalUpdated", () => {
  it("reads the date from a legal page", () => {
    expect(legalUpdated("Draft · last updated 5 December 2026")).toBe("2026-12-05");
    expect(legalUpdated("Last updated 23 November 2026")).toBe("2026-11-23");
  });
  it("returns nothing when there's no date", () => {
    expect(legalUpdated("No date here")).toBeUndefined();
  });
});

describe("sitemap", () => {
  it("lists public pages with real dates and leaves sign-in pages out", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls).toContain("https://www.studyravenai.com/faq");
    expect(urls).not.toContain("https://www.studyravenai.com/signup");
    expect(urls).not.toContain("https://www.studyravenai.com/welcome");
    expect(urls).not.toContain("https://www.studyravenai.com/accuracy");
    for (const e of sitemap()) {
      expect(String(e.lastModified), e.url).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("adds the accuracy page only when its flag is on", () => {
    vi.stubEnv("FLAG_ACCURACY_PAGE", "1");
    expect(sitemap().map((e) => e.url)).toContain("https://www.studyravenai.com/accuracy");
  });

  it("has a valid date for every page in PAGE_UPDATED", () => {
    for (const [path, d] of Object.entries(PAGE_UPDATED)) expect(Number.isNaN(Date.parse(d)), path).toBe(false);
  });
});

describe("live features", () => {
  it("hides Snap and mark while its flag is off", () => {
    const snap = FEATURE_GROUPS.flatMap((g) => g.features).find((f) => f.href === "/snap");
    expect(snap).toBeDefined();
    expect(isLive(snap!)).toBe(false);
    expect(liveFeatureGroups().flatMap((g) => g.features).some((f) => f.href === "/snap")).toBe(false);
  });

  it("shows Snap and mark once its flag is on", () => {
    vi.stubEnv("FLAG_SNAP_MARK", "1");
    expect(liveFeatureGroups().flatMap((g) => g.features).some((f) => f.href === "/snap")).toBe(true);
  });
});

describe("FAQ content", () => {
  const BANNED = /\b(seamless|supercharge|elevate|empower|revolutioni[sz]e|cutting-edge|game.changer|effortless|harness|leverage|delve|unlimited)\b/i;

  it("has unique ids and answer-first answers of a sensible length", () => {
    const ids = ALL_FAQS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of ALL_FAQS) {
      const words = f.a.split(/\s+/).length;
      expect(words, f.id).toBeGreaterThanOrEqual(15);
      expect(words, f.id).toBeLessThanOrEqual(90);
      expect(f.q.endsWith("?"), f.id).toBe(true);
    }
  });

  it("follows the copy rules", () => {
    for (const f of ALL_FAQS) {
      const text = `${f.q} ${f.a}`;
      expect(text, f.id).not.toMatch(/—/);
      expect(text, f.id).not.toMatch(BANNED);
      expect(text, f.id).not.toMatch(/\bsnap\b|photograph/i);
    }
  });

  it("quotes the real Pro prices", () => {
    const pro = ALL_FAQS.find((f) => f.id === "pro-price")!;
    expect(pro.a).toContain(`₹${PRICES_INR.monthly}`);
    expect(pro.a).toContain(`₹${PRICES_INR.yearly.toLocaleString("en-IN")}`);
  });
});

describe("llms.txt", () => {
  it("summarises the site with every FAQ and no switched-off feature", () => {
    const txt = buildLlmsTxt();
    expect(txt.startsWith("# StudyRavenAI\n\n> ")).toBe(true);
    for (const f of ALL_FAQS) expect(txt).toContain(f.q);
    expect(txt).not.toMatch(/Snap and mark/);
    expect(txt).not.toMatch(/\/accuracy/);
    expect(txt).toContain("https://www.studyravenai.com/faq");
  });

  it("includes Snap and mark and the accuracy page once their flags are on", () => {
    vi.stubEnv("FLAG_SNAP_MARK", "true");
    vi.stubEnv("FLAG_ACCURACY_PAGE", "true");
    const txt = buildLlmsTxt();
    expect(txt).toMatch(/Snap and mark/);
    expect(txt).toContain("https://www.studyravenai.com/accuracy");
  });
});
