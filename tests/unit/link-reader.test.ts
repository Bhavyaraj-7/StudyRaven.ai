import { afterEach, describe, expect, it, vi } from "vitest";
import { checkLink, LinkReadError, parseReader, readLink } from "@/lib/link-reader";

describe("checkLink", () => {
  it.each([
    ["https://www.bbc.co.uk/bitesize/guides/zx", "https://www.bbc.co.uk/bitesize/guides/zx"],
    ["en.wikipedia.org/wiki/Photosynthesis", "https://en.wikipedia.org/wiki/Photosynthesis"],
    ["  http://example.com/a#section  ", "http://example.com/a"],
  ])("accepts %s", (raw, url) => {
    expect(checkLink(raw)).toEqual({ ok: true, url });
  });

  it.each(["", "javascript:alert(1)", "file:///etc/passwd", "ftp://example.com", "localhost:3000", "http://127.0.0.1/x", "http://[::1]/", "intranet", "https://user:pw@example.com", "printer.local"])(
    "rejects %s",
    (raw) => {
      expect(checkLink(raw).ok).toBe(false);
    },
  );
});

describe("parseReader", () => {
  it("takes the title and the content after the marker, without images or link URLs", () => {
    const raw = "Title: Newton's laws\n\nURL Source: https://x.org\n\nMarkdown Content:\n# Laws\n![diagram](https://x.org/a.png)\nSee [the first law](https://x.org/1).\n\n\n\nEnd.";
    expect(parseReader(raw)).toEqual({ title: "Newton's laws", text: "# Laws\n\nSee the first law.\n\nEnd." });
  });

  it("keeps the whole body when there is no marker", () => {
    expect(parseReader("plain text").text).toBe("plain text");
  });
});

describe("readLink", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("asks Jina Reader for the page and sends a key only when one is set", async () => {
    const fetchMock = vi.fn(async () => new Response("Title: T\n\nMarkdown Content:\nBody"));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("JINA_API_KEY", "");
    await readLink("https://example.com/a");
    let [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://r.jina.ai/https://example.com/a");
    expect(init.headers).not.toHaveProperty("Authorization");

    vi.stubEnv("JINA_API_KEY", "jina_test");
    await readLink("https://example.com/a");
    [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer jina_test");
  });

  it("reports a rate limit as busy and other failures as unreadable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429 })));
    await expect(readLink("https://example.com")).rejects.toMatchObject({ kind: "busy" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 451 })));
    await expect(readLink("https://example.com")).rejects.toBeInstanceOf(LinkReadError);
  });
});
