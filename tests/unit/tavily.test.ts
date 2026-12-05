import { afterEach, describe, expect, it, vi } from "vitest";
import { tavilySearch } from "@/lib/tavily";

describe("tavilySearch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends the key in the Authorization header, never in the body", async () => {
    vi.stubEnv("TAVILY_API_KEY", "tvly-test");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ results: [{ title: "A", url: "https://a.example", content: "", score: 1 }] })));
    vi.stubGlobal("fetch", fetchMock);

    const results = await tavilySearch("scholarships", { maxResults: 2 });

    expect(results).toHaveLength(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tvly-test");
    const body = JSON.parse(String(init.body));
    expect(body).not.toHaveProperty("api_key");
    expect(body).toMatchObject({ query: "scholarships", max_results: 2 });
  });
});
