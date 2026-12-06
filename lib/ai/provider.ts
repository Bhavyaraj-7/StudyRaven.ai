import { modelChain, visionChain } from "./models";

/**
 * Which AI service a request goes to.
 *
 * - MESH_API_KEY set: every AI feature uses MeshAPI (api.meshapi.ai, the
 *   OpenAI-compatible /v1/chat/completions), with MESH_MODEL (default
 *   openai/gpt-4o-mini) and an optional MESH_FALLBACK_MODEL.
 * - Otherwise OpenRouter, as before.
 *
 * Photos of students' work (Snap and mark) are the one exception: while an
 * OpenRouter key exists they go through OpenRouter with data_collection:
 * deny, the only route where we can require that the provider neither keeps
 * nor trains on the images. Without an OpenRouter key they use Mesh.
 */
export type ProviderName = "mesh" | "openrouter";

export interface Provider {
  name: ProviderName;
  url: string;
  key: string;
  chain: string[];
}

export const DEFAULT_MESH_MODEL = "openai/gpt-4o-mini";

type Env = (name: string) => string | undefined;
const fromProcess: Env = (name) => process.env[name]?.trim() || undefined;

function mesh(e: Env, chain: string[]): Provider {
  return {
    name: "mesh",
    url: `${e("MESH_BASE_URL") || "https://api.meshapi.ai/v1"}/chat/completions`,
    key: e("MESH_API_KEY")!,
    chain: [...new Set(chain.filter(Boolean))],
  };
}

function openrouter(e: Env, chain: string[]): Provider {
  return { name: "openrouter", url: `${e("OPENROUTER_BASE_URL") || "https://openrouter.ai/api/v1"}/chat/completions`, key: e("OPENROUTER_API_KEY")!, chain };
}

/** null when no AI key is configured at all. */
export function pickProvider(kind: "text" | "vision", e: Env = fromProcess): Provider | null {
  const meshModel = e("MESH_MODEL") || DEFAULT_MESH_MODEL;
  if (kind === "vision") {
    if (e("OPENROUTER_API_KEY")) return openrouter(e, visionChain());
    if (e("MESH_API_KEY")) return mesh(e, [e("MESH_VISION_MODEL") || meshModel]);
    return null;
  }
  if (e("MESH_API_KEY")) return mesh(e, [meshModel, e("MESH_FALLBACK_MODEL") || ""]);
  if (e("OPENROUTER_API_KEY")) return openrouter(e, modelChain());
  return null;
}

/**
 * Where a text request goes if the first service refuses it, is down or
 * rejects the key: OpenRouter, when Mesh went first and an OpenRouter key
 * exists. Photos never fall back (see above), so vision has no backup.
 */
export function backupProvider(kind: "text" | "vision", e: Env = fromProcess): Provider | null {
  if (kind !== "text") return null;
  return e("MESH_API_KEY") && e("OPENROUTER_API_KEY") ? openrouter(e, modelChain()) : null;
}
