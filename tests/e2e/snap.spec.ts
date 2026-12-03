import { expect, test } from "@playwright/test";

// FLAG_SNAP_MARK is off by default: the page needs a login, and the photo
// routes refuse work until the flag is on. The full flow (read, check, mark,
// Win back, data_collection: deny) is checked against a fake AI locally.
test("snap and mark stays off until its flag is on", async ({ page, request }) => {
  await page.goto("/snap");
  await expect(page).toHaveURL(/\/login\?redirect=%2Fsnap/);
  expect(await (await request.get("/api/snap")).json()).toMatchObject({ enabled: false });
  expect((await request.post("/api/snap/read", { data: { photos: [] } })).status()).toBe(503);
  expect((await request.post("/api/snap/mark", { data: {} })).status()).toBe(503);
});
