import { describe, expect, it } from "vitest";
import { DEFAULT_MESH_MODEL, backupProvider, pickProvider } from "../../lib/ai/provider";

const env = (vars: Record<string, string>) => (n: string) => vars[n];

describe("AI provider switch", () => {
  it("Mesh handles every text feature once its key is set", () => {
    const p = pickProvider("text", env({ MESH_API_KEY: "rsk_x", OPENROUTER_API_KEY: "or_x" }));
    expect(p).toMatchObject({ name: "mesh", url: "https://api.meshapi.ai/v1/chat/completions", key: "rsk_x", chain: [DEFAULT_MESH_MODEL] });
  });
  it("Mesh models and base URL can be set", () => {
    const p = pickProvider("text", env({ MESH_API_KEY: "k", MESH_MODEL: "anthropic/claude-x", MESH_FALLBACK_MODEL: "openai/gpt-4o-mini", MESH_BASE_URL: "http://localhost:1/v1" }));
    expect(p).toMatchObject({ url: "http://localhost:1/v1/chat/completions", chain: ["anthropic/claude-x", "openai/gpt-4o-mini"] });
  });
  it("photos stay on OpenRouter while its key exists; Mesh only without it", () => {
    expect(pickProvider("vision", env({ MESH_API_KEY: "k", OPENROUTER_API_KEY: "o" }))?.name).toBe("openrouter");
    expect(pickProvider("vision", env({ MESH_API_KEY: "k", MESH_VISION_MODEL: "openai/gpt-4o" }))).toMatchObject({ name: "mesh", chain: ["openai/gpt-4o"] });
  });
  it("falls back to OpenRouter, and to nothing without keys", () => {
    expect(pickProvider("text", env({ OPENROUTER_API_KEY: "o" }))?.name).toBe("openrouter");
    expect(pickProvider("text", env({}))).toBeNull();
  });
  it("backs Mesh up with OpenRouter for text only, when both keys exist", () => {
    expect(backupProvider("text", env({ MESH_API_KEY: "k", OPENROUTER_API_KEY: "o" }))?.name).toBe("openrouter");
    expect(backupProvider("text", env({ MESH_API_KEY: "k" }))).toBeNull();
    expect(backupProvider("text", env({ OPENROUTER_API_KEY: "o" }))).toBeNull();
    expect(backupProvider("vision", env({ MESH_API_KEY: "k", OPENROUTER_API_KEY: "o" }))).toBeNull();
  });
});
