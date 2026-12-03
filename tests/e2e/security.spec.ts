import { expect, test } from "@playwright/test";

test("security headers are sent on pages", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["permissions-policy"]).toContain("microphone=()");
});

test("AI routes refuse anonymous requests", async ({ request }) => {
  for (const path of ["/api/mocks/grade", "/api/ai-paper", "/api/drill", "/api/tutor/chat"]) {
    const res = await request.post(path, { data: {} });
    expect(res.status(), path).toBe(401);
  }
});

test("accuracy tools are hidden from anonymous visitors", async ({ request }) => {
  expect((await request.get("/api/accuracy/review")).status()).toBe(404);
  expect((await request.post("/api/accuracy/review", { data: {} })).status()).toBe(404);
  expect((await request.post("/api/accuracy/ai-mark", { data: {} })).status()).toBe(404);
});

test("the review desk sends anonymous visitors to log in", async ({ page }) => {
  await page.goto("/review");
  await expect(page).toHaveURL(/\/login\?redirect=%2Freview/);
});

test("accuracy admin and flag tools are hidden from anonymous visitors", async ({ request }) => {
  for (const [method, path] of [
    ["get", "/api/accuracy/papers"],
    ["post", "/api/accuracy/papers"],
    ["post", "/api/accuracy/scripts"],
    ["get", "/api/accuracy/runs"],
    ["post", "/api/accuracy/runs"],
    ["patch", "/api/accuracy/runs"],
    ["get", "/api/accuracy/flags"],
    ["patch", "/api/accuracy/flags"],
  ] as const) {
    const res = await request[method](path, method === "get" ? undefined : { data: {} });
    expect(res.status(), `${method} ${path}`).toBe(404);
  }
});

test("staff pages send anonymous visitors to log in", async ({ page }) => {
  await page.goto("/admin/accuracy");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/review/flags");
  await expect(page).toHaveURL(/\/login/);
});

test("the public accuracy page stays hidden until its flag is on", async ({ request }) => {
  expect((await request.get("/accuracy")).status()).toBe(404);
});

test("the admin dashboard and analytics routes are closed to visitors", async ({ page, request }) => {
  for (const path of ["/admin", "/admin/growth", "/admin/conversion", "/admin/marketing", "/admin/seo", "/admin/aeo", "/admin/engagement", "/admin/product"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
  expect((await request.post("/api/attribution", { data: { source: "google" } })).status()).toBe(401);
  // Visit counting never fails loudly and never echoes anything back.
  const res = await request.post("/api/track", { data: { path: "/about?token=secret", source: "google" }, headers: { "user-agent": "Mozilla/5.0 Safari/604.1" } });
  expect(res.status()).toBe(204);
  expect(await res.text()).toBe("");
});

test("the paper tracker and study log need an account", async ({ page }) => {
  for (const path of ["/tracker", "/log"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?redirect=/);
  }
});

test("the progress card is private", async ({ request }) => {
  expect((await request.get("/api/share/card")).status()).toBe(401);
  expect((await request.get("/api/share/card?as=json")).status()).toBe(401);
});

test("the profile page needs an account", async ({ page }) => {
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login\?redirect=%2Fprofile/);
});
