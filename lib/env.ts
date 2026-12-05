// Server-side environment access with clear errors. Never import this from
// a client component: none of these values may reach the browser.
// Every variable is listed (without values) in .env.example.

export type ServerEnvName =
  | "SUPABASE_SERVICE_ROLE_KEY"
  | "OPENROUTER_API_KEY"
  | "AI_PRIMARY_MODEL"
  | "AI_FALLBACK_MODEL"
  | "AI_VISION_MODEL"
  | "AI_VISION_FALLBACK"
  | "TAVILY_API_KEY"
  | "RESEND_API_KEY"
  | "RESEND_FROM_EMAIL"
  | "RAZORPAY_KEY_ID"
  | "RAZORPAY_KEY_SECRET"
  | "RAZORPAY_MONTHLY_PLAN_ID"
  | "RAZORPAY_YEARLY_PLAN_ID"
  | "RAZORPAY_WEBHOOK_SECRET"
  | "GOOGLE_CLIENT_ID"
  | "GOOGLE_CLIENT_SECRET"
  // Optional: YouTube Data API v3 key for "Watch a short explainer" (lib/youtube.ts).
  | "YOUTUBE_API_KEY"
  | "YOUTUBE_BASE_URL"
  // Optional: raises Jina Reader's rate limit for Studio "from a link".
  | "JINA_API_KEY"
  // The Mesh API: when MESH_API_KEY is set every text AI feature uses it
  // (lib/ai/provider.ts). Approved by the founder.
  | "MESH_API_KEY"
  | "MESH_BASE_URL"
  | "MESH_MODEL"
  | "MESH_FALLBACK_MODEL"
  | "MESH_VISION_MODEL";

export class EnvError extends Error {
  constructor(public variable: ServerEnvName) {
    super(`Missing server environment variable ${variable}`);
    this.name = "EnvError";
  }
}

/** The trimmed value, or undefined when unset or blank. */
export function env(name: ServerEnvName): string | undefined {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}

/** The value, or an EnvError naming the variable (never its value). */
export function requireEnv(name: ServerEnvName): string {
  const v = env(name);
  if (!v) throw new EnvError(name);
  return v;
}
