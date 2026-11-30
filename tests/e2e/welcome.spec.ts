import { expect, test } from "@playwright/test";

test("the welcome film plays on its own page", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.locator(".__remotion-player")).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByText("Playing: nine seconds, no sound.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Start free" }).last()).toHaveAttribute("href", "/signup");
});

test("with less motion, the film waits for Play and then plays", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/welcome");
  await expect(page.locator(".__remotion-player")).toHaveCount(0);
  await page.getByRole("button", { name: "Play the film" }).click();
  await expect(page.locator(".__remotion-player")).toHaveCount(1, { timeout: 15_000 });
  await ctx.close();
});
