import { expect, test } from "@playwright/test";

// Signed out, the wizard still runs (answers are kept on the device) and only
// asks for a login when saving. These checks need no database.
test("onboarding: five steps, Rook hosts, required answers are checked", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page.getByText("Step 1 of 5")).toBeVisible();
  await expect(page.locator("[data-crew-says] p")).toContainText("Rook");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "first name" })).toBeVisible();
  await page.getByLabel("First name").fill("Riya");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your exam board" })).toBeFocused();
  await page.getByRole("button", { name: /IB Diploma/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "at least one subject" })).toBeVisible();
  await page.getByLabel("Search subjects").fill("physics");
  await page.getByRole("button", { name: "Physics", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // IB grades, not A*
  await expect(page.getByRole("button", { name: "7", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "A*" })).toHaveCount(0);
});
