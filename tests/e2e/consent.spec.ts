import { expect, test } from "@playwright/test";

test("a parent's consent link must be genuine", async ({ page }) => {
  await page.goto("/consent/parent?token=3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90.forged");
  await expect(page.getByRole("heading", { name: "This link isn't valid" })).toBeVisible();
  await page.goto("/consent/parent");
  await expect(page.getByRole("heading", { name: "This link isn't valid" })).toBeVisible();
});

test("consent routes refuse visitors and forged answers", async ({ page, request }) => {
  expect((await request.get("/api/consent")).status()).toBe(401);
  expect((await request.post("/api/consent", { data: { email: "parent@example.com" } })).status()).toBe(401);
  expect((await request.post("/api/consent/adult", { data: { confirm: true } })).status()).toBe(401);
  const forged = await request.post("/api/consent/respond", { data: { token: "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90.forged", action: "agree", name: "X", confirm: true } });
  expect(forged.status()).toBe(404);
  await page.goto("/consent");
  await expect(page).toHaveURL(/\/login\?redirect=%2Fconsent/);
});
