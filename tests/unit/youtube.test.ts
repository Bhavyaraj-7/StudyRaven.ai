import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeEntities, explainerQuery, findExplainers, isoSeconds } from "@/lib/youtube";

describe("explainerQuery", () => {
  it("adds the subject unless the topic already names it", () => {
    expect(explainerQuery("Electricity", "Physics")).toBe("Electricity Physics IGCSE explained");
    expect(explainerQuery("Physics: forces", "Physics")).toBe("Physics forces IGCSE explained");
    expect(explainerQuery("Supply & demand <b>", null)).toBe("Supply demand b IGCSE explained");
  });
});

describe("isoSeconds", () => {
  it.each([
    ["PT7M31S", 451],
    ["PT1H2M", 3720],
    ["PT45S", 45],
    ["P0D", 0],
    ["junk", 0],
  ])("%s -> %i", (iso, secs) => {
    expect(isoSeconds(iso)).toBe(secs);
  });
});

describe("decodeEntities", () => {
  it("turns HTML entities in titles back into text", () => {
    expect(decodeEntities("Newton&#39;s Laws &amp; &quot;F=ma&quot;")).toBe(`Newton's Laws & "F=ma"`);
  });
});

describe("findExplainers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("searches with strict safe-search, sends the key in a header and keeps 2-15 minute videos", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "AIza-test");
    vi.stubEnv("YOUTUBE_BASE_URL", "");
    const search = {
      items: ["a", "b", "c", "d", "e"].map((id) => ({
        id: { videoId: id },
        snippet: { title: `Video ${id} &amp; more`, channelTitle: "Chan", thumbnails: { medium: { url: `https://i.ytimg.com/${id}.jpg` } } },
      })),
    };
    const durations: Record<string, string> = { a: "PT1M10S", b: "PT6M", c: "PT25M", d: "PT9M30S", e: "PT14M" };
    const fetchMock = vi.fn(async (url: string) => {
      const body = url.includes("/search?")
        ? search
        : { items: Object.entries(durations).map(([id, duration]) => ({ id, contentDetails: { duration } })) };
      return new Response(JSON.stringify(body));
    });
    vi.stubGlobal("fetch", fetchMock);

    const out = await findExplainers("Electricity", "Physics");

    expect(out.map((v) => [v.id, v.minutes])).toEqual([
      ["b", 6],
      ["d", 10],
      ["e", 14],
    ]);
    expect(out[0]).toMatchObject({ title: "Video b & more", channel: "Chan", url: "https://www.youtube.com/watch?v=b" });
    const [searchUrl, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const q = new URL(searchUrl).searchParams;
    expect(searchUrl.startsWith("https://youtube.googleapis.com/youtube/v3/search?")).toBe(true);
    expect(q.get("safeSearch")).toBe("strict");
    expect(q.get("q")).toBe("Electricity Physics IGCSE explained");
    expect(q.has("key")).toBe(false);
    expect((init.headers as Record<string, string>)["X-Goog-Api-Key"]).toBe("AIza-test");
  });

  it("returns nothing when the search has no results", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "AIza-test");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ items: [] })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await findExplainers("Obscure topic")).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws on an API error so the route can say videos are unavailable", async () => {
    vi.stubEnv("YOUTUBE_API_KEY", "AIza-test");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 403 })));
    await expect(findExplainers("Electricity")).rejects.toThrow(/403/);
  });
});
