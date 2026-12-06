import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabaseBrowser: () => ({ auth: { signOut: async () => ({}) } }) }));
const { clearStudentData } = await import("@/lib/sign-out");

function fakeStorage(entries: Record<string, string>) {
  const m = new Map(Object.entries(entries));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
    keys: () => [...m.keys()].sort(),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("clearStudentData", () => {
  it("removes one student's data and keeps device settings", () => {
    const local = fakeStorage({ "sr-theme": "dark", "sr-crew": "off", "sr-weakest": "{}", "sr-week-plan:u1": "{}", "focus_sessions_2026-12-06": "2", "sr-onboarding-draft": "{}" });
    const session = fakeStorage({ "sr-rook": "{}", "sr-src": "google", "sr-mock-paper": "{}" });
    vi.stubGlobal("window", { localStorage: local, sessionStorage: session });
    clearStudentData();
    expect(local.keys()).toEqual(["sr-crew", "sr-theme"]);
    expect(session.keys()).toEqual(["sr-src"]);
  });

  it("keeps per-student week plans at sign-in", () => {
    const local = fakeStorage({ "sr-week-plan:u1": "{}", "sr-weakest": "{}" });
    vi.stubGlobal("window", { localStorage: local, sessionStorage: fakeStorage({ "sr-rook": "{}" }) });
    clearStudentData({ keepPlans: true });
    expect(local.keys()).toEqual(["sr-week-plan:u1"]);
  });
});
