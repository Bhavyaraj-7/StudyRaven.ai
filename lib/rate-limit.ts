import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";
import { isProUser } from "@/lib/subscription";
import type { Usage } from "@/lib/ai/client";
import { refundable } from "@/lib/ai/errors";

// Daily AI limits per student (master prompt §10.7.6), counted in IST days
// by public.consume_api_quota (migration 20261124_api_usage.sql).
// Starting numbers, for the founder to tune. Studio and practice papers keep
// their existing shared 5-a-day free quota (lib/subscription.ts).
export type Bucket = "marking" | "drill" | "planner" | "insight" | "tutor" | "college" | "winback" | "snap" | "videos" | "sidekick";

export const DAILY_LIMITS: Record<Bucket, { free: number; pro: number; label: string }> = {
  marking: { free: 10, pro: 60, label: "mock marking" },
  drill: { free: 20, pro: 100, label: "daily drills" },
  planner: { free: 10, pro: 40, label: "study plans and guides" },
  insight: { free: 20, pro: 60, label: "study insights" },
  tutor: { free: 0, pro: 150, label: "AI tutor messages" }, // Pro-only route
  college: { free: 0, pro: 60, label: "college guide requests" }, // Pro-only routes
  winback: { free: 3, pro: 60, label: "win-back retries" },
  snap: { free: 2, pro: 30, label: "photo marking" },
  videos: { free: 10, pro: 30, label: "explainer video lookups" },
  sidekick: { free: 15, pro: 100, label: "messages to Rook" },
};

export interface Quota {
  userId: string;
  ok: boolean;
  used: number;
  limit: number;
  isPro: boolean;
  bucket: Bucket;
  /** false when the migration hasn't been run: requests pass unlimited. */
  enforced: boolean;
}

let warned = false;

export async function consumeQuota(userId: string, bucket: Bucket, knownPro?: boolean): Promise<Quota> {
  const isPro = knownPro ?? (await isProUser(userId));
  const limit = DAILY_LIMITS[bucket][isPro ? "pro" : "free"];
  const { data, error } = await supabaseAdmin().rpc("consume_api_quota", {
    p_user: userId,
    p_bucket: bucket,
    p_limit: limit,
  });

  if (error) {
    // Fail open so the product keeps working before the migration runs.
    if (!warned) {
      console.error("[rate-limit] not enforced, run 20261124_api_usage.sql:", error.message);
      warned = true;
    }
    return { userId, ok: true, used: 0, limit, isPro, bucket, enforced: false };
  }

  const row = (Array.isArray(data) ? data[0] : data) as { allowed?: boolean; used?: number } | null;
  return { userId, ok: Boolean(row?.allowed), used: row?.used ?? 0, limit, isPro, bucket, enforced: true };
}

/** Today's date in India, the day consume_api_quota counts in. */
export function istDay(now = Date.now()): string {
  return new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Gives back the request counted by consumeQuota when the AI failed, so a
 * broken service doesn't use up a student's day. Only lowers the count if
 * nothing else changed it meanwhile; if it did, the student keeps one
 * fewer try, never one more. Never throws.
 */
export async function refundQuota(q: Quota, e: unknown): Promise<void> {
  if (!q.enforced || !q.ok || !refundable(e)) return;
  try {
    const db = supabaseAdmin();
    const day = istDay();
    const { data } = await db.from("api_usage").select("count").eq("user_id", q.userId).eq("day", day).eq("bucket", q.bucket).maybeSingle();
    const count = (data as { count?: number } | null)?.count ?? 0;
    if (count < 1) return;
    await db.from("api_usage").update({ count: count - 1 }).eq("user_id", q.userId).eq("day", day).eq("bucket", q.bucket).eq("count", count);
  } catch (err) {
    console.error("[rate-limit] refund failed:", err instanceof Error ? err.message : err);
  }
}

export function quotaResponse(q: Quota) {
  const { label } = DAILY_LIMITS[q.bucket];
  const more = q.isPro ? "" : " Pro raises the limit.";
  return NextResponse.json(
    {
      error: `You've reached today's limit for ${label} (${q.limit}). It resets at midnight IST.${more}`,
      limit_reached: true,
    },
    { status: 429 },
  );
}

/** Adds an AI call's tokens to today's usage row. Never blocks the response. */
export function recordTokens(userId: string, bucket: Bucket, usage: Usage): void {
  if (!usage.promptTokens && !usage.completionTokens) return;
  void Promise.resolve(
    supabaseAdmin().rpc("record_api_tokens", {
      p_user: userId,
      p_bucket: bucket,
      p_prompt: usage.promptTokens,
      p_completion: usage.completionTokens,
    }),
  ).then(({ error }) => {
    if (error && !warned) console.error("[rate-limit] token record failed:", error.message);
  });
}
