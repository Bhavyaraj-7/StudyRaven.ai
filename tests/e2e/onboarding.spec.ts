import { expect, test } from "@playwright/test";

// The wizard needs an account (and, with FLAG_PARENTAL_CONSENT on, a
// parent's yes first), so a visitor is sent to log in. Its step rules are
// unit-tested in tests/unit/onboarding.test.ts.
test("onboarding asks visitors to log in first", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/login\?redirect=%2Fonboarding/);
});
