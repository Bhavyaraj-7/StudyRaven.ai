import { describe, expect, it } from "vitest";
import { cleanPath, groupOf, isBot, isVisitRow, labelOf, sourceOf, VISIT_NEW, VISIT_RETURN } from "../../lib/analytics/source";

const OWN = "www.studyravenai.com";

describe("where visits come from", () => {
  it("names search engines, AI assistants, social and messaging", () => {
    expect(sourceOf("https://www.google.co.in/", null, OWN)).toBe("google");
    expect(sourceOf("https://chatgpt.com/", null, OWN)).toBe("chatgpt");
    expect(sourceOf("https://www.perplexity.ai/search?q=x", null, OWN)).toBe("perplexity");
    expect(sourceOf("https://gemini.google.com/app", null, OWN)).toBe("gemini");
    expect(sourceOf("https://l.instagram.com/?u=x", null, OWN)).toBe("instagram");
    expect(sourceOf("https://web.whatsapp.com/", null, OWN)).toBe("whatsapp");
    expect(sourceOf("https://m.youtube.com/watch", null, OWN)).toBe("youtube");
  });
  it("lets UTM tags win, and counts our own pages and no referrer as direct", () => {
    expect(sourceOf("https://www.google.com/", "WhatsApp-Group", OWN)).toBe("whatsapp");
    expect(sourceOf("", "school_newsletter", OWN)).toBe("utm:school_newsletter");
    expect(sourceOf("https://www.studyravenai.com/about", null, OWN)).toBe("direct");
    expect(sourceOf("", null, OWN)).toBe("direct");
    expect(sourceOf("https://someblog.example/post", null, OWN)).toBe("site:someblog.example");
  });
  it("groups sources for the charts", () => {
    expect(groupOf("chatgpt")).toBe("AI assistants");
    expect(groupOf("google")).toBe("Search");
    expect(groupOf("utm:diwali")).toBe("Campaign");
    expect(groupOf("site:x.example")).toBe("Other");
    expect(labelOf("utm:diwali")).toBe("Campaign: diwali");
  });
  it("counts clean paths only, never tokens, admin or API calls", () => {
    expect(cleanPath("/parent?token=abc")).toBe("/parent");
    expect(cleanPath("/about/")).toBe("/about");
    expect(cleanPath("/admin")).toBeNull();
    expect(cleanPath("/api/track")).toBeNull();
    expect(cleanPath("//evil.com")).toBeNull();
  });
  it("skips bots and link previews", () => {
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot("WhatsApp/2.23 A")).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone) Safari/604.1")).toBe(false);
  });
  it("keeps visit markers apart from real pages", () => {
    expect(isVisitRow(VISIT_NEW)).toBe(true);
    expect(isVisitRow(VISIT_RETURN)).toBe(true);
    expect(isVisitRow("/")).toBe(false);
    // A browser can't post a marker as a page path.
    expect(cleanPath(VISIT_NEW)).toBeNull();
  });
});
