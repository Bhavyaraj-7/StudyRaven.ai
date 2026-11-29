import { expect, test } from "@playwright/test";

const INSTAGRAM =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 350.0.0.0.0 Android";

test("sign-in offers Google, an email code and a password fallback", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Email me a code" })).toBeVisible();
  await page.getByRole("button", { name: "Use password instead" }).click();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("the email code: six boxes, paste fills them all, and errors say what to do", async ({ page }) => {
  await page.route("**/auth/v1/otp**", (r) => r.fulfill({ status: 200, json: {} }));
  await page.route("**/auth/v1/verify**", (r) =>
    r.fulfill({ status: 403, json: { code: "otp_expired", error_code: "otp_expired", msg: "Token has expired or is invalid" } }),
  );
  await page.goto("/login");
  await page.getByLabel("Email").fill("student@example.com");
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByText("We sent a 6-digit code to")).toBeVisible();
  const boxes = page.getByRole("group", { name: "6-digit code" }).getByRole("textbox");
  await expect(boxes).toHaveCount(6);
  await expect(boxes.first()).toHaveAttribute("autocomplete", "one-time-code");
  await expect(page.getByRole("button", { name: /Send a new code in \d+s/ })).toBeDisabled();
  await boxes.first().focus();
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData("text", "123456");
    document.activeElement?.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await expect(page.getByRole("alert").filter({ hasText: "That code has expired. Send a new one." })).toBeVisible();
  await page.getByRole("button", { name: "Wrong email?" }).click();
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("inside Instagram, Google is swapped for Open in Chrome", async ({ browser }) => {
  const ctx = await browser.newContext({ userAgent: INSTAGRAM });
  const page = await ctx.newPage();
  await page.goto("/login");
  await expect(page.getByText("Google sign-in doesn't work inside Instagram.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  const open = page.getByRole("link", { name: "Open in Chrome" });
  await expect(open).toHaveAttribute("href", /^intent:\/\/.*package=com\.android\.chrome;S\.browser_fallback_url=/);
  await expect(page.getByRole("button", { name: "Email me a code" })).toBeVisible();
  await ctx.close();
});

test("a school-account block explains itself and links to the IT guide", async ({ page }) => {
  await page.goto("/login?error=school_blocked");
  await expect(page.getByRole("alert").filter({ hasText: "Your school account blocked this sign-in" })).toBeVisible();
  await page.getByRole("link", { name: "What to tell your school" }).click();
  await expect(page).toHaveURL(/\/schools\/allow-access/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Let your students sign in to StudyRavenAI");
});

test("the auth callback turns a Google admin block into the school message", async ({ page }) => {
  await page.goto("/auth/callback?error=access_denied&error_description=admin_policy_enforced");
  await expect(page).toHaveURL(/\/login\?error=school_blocked/);
});
