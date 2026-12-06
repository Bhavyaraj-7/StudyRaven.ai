import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
// A tiny stand-in for supabase-js table calls: records filters and updates.
const table = { row: null as { count: number } | null, updates: [] as { set: unknown; filters: [string, unknown][] }[] };
function from() {
  const filters: [string, unknown][] = [];
  let set: unknown = null;
  const q = {
    select: () => q,
    update: (v: unknown) => ((set = v), q),
    eq: (k: string, v: unknown) => (filters.push([k, v]), q),
    maybeSingle: async () => ({ data: table.row, error: null }),
    then: (res: (v: unknown) => void) => (table.updates.push({ set, filters }), res({ error: null })),
  };
  return q;
}
vi.mock("@/lib/supabase-server", () => ({ supabaseAdmin: () => ({ rpc, from }) }));
const isProUser = vi.fn();
vi.mock("@/lib/subscription", () => ({ isProUser: (id: string) => isProUser(id) }));

const { consumeQuota, quotaResponse, refundQuota, istDay, DAILY_LIMITS } = await import("@/lib/rate-limit");
const { AiError } = await import("@/lib/ai/client");

beforeEach(() => {
  rpc.mockReset();
  isProUser.mockReset();
  table.row = null;
  table.updates = [];
});

describe("consumeQuota()", () => {
  it("uses the free limit for free students", async () => {
    isProUser.mockResolvedValue(false);
    rpc.mockResolvedValue({ data: [{ allowed: true, used: 3 }], error: null });
    const q = await consumeQuota("u1", "marking");
    expect(q).toMatchObject({ ok: true, used: 3, limit: DAILY_LIMITS.marking.free, enforced: true });
    expect(rpc).toHaveBeenCalledWith("consume_api_quota", { p_user: "u1", p_bucket: "marking", p_limit: 10 });
  });

  it("uses the Pro limit and skips the lookup when Pro is already known", async () => {
    rpc.mockResolvedValue({ data: [{ allowed: true, used: 1 }], error: null });
    const q = await consumeQuota("u2", "tutor", true);
    expect(isProUser).not.toHaveBeenCalled();
    expect(q.limit).toBe(DAILY_LIMITS.tutor.pro);
  });

  it("blocks when the database says the limit is reached", async () => {
    isProUser.mockResolvedValue(false);
    rpc.mockResolvedValue({ data: [{ allowed: false, used: 10 }], error: null });
    const q = await consumeQuota("u1", "marking");
    expect(q.ok).toBe(false);
    const res = quotaResponse(q);
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toContain("resets at midnight IST");
    expect(body.error).toContain("Pro raises the limit");
  });

  it("fails open, unenforced, before the migration has run", async () => {
    isProUser.mockResolvedValue(false);
    rpc.mockResolvedValue({ data: null, error: { message: "function consume_api_quota does not exist" } });
    const q = await consumeQuota("u1", "drill");
    expect(q).toMatchObject({ ok: true, enforced: false });
  });
});

describe("refundQuota()", () => {
  const q = { userId: "u1", ok: true, used: 4, limit: 10, isPro: false, bucket: "planner" as const, enforced: true };

  it("gives a try back when the AI service failed", async () => {
    table.row = { count: 4 };
    await refundQuota(q, new AiError("rejected", "Mesh 402"));
    expect(table.updates).toHaveLength(1);
    expect(table.updates[0].set).toEqual({ count: 3 });
    // Only if the count is still what we read, so a refund never adds a try.
    expect(table.updates[0].filters).toContainEqual(["count", 4]);
    expect(table.updates[0].filters).toContainEqual(["day", istDay()]);
  });

  it("keeps the try for unusable replies, other errors, blocked or unenforced quotas", async () => {
    table.row = { count: 4 };
    await refundQuota(q, new AiError("bad_output", "not JSON"));
    await refundQuota(q, new Error("database down"));
    await refundQuota({ ...q, ok: false }, new AiError("busy", "x"));
    await refundQuota({ ...q, enforced: false }, new AiError("busy", "x"));
    table.row = null;
    await refundQuota(q, new AiError("busy", "x"));
    expect(table.updates).toHaveLength(0);
  });

  it("counts days in India", () => {
    expect(istDay(Date.parse("2026-12-05T18:29:00Z"))).toBe("2026-12-05");
    expect(istDay(Date.parse("2026-12-05T18:31:00Z"))).toBe("2026-12-06");
  });
});
