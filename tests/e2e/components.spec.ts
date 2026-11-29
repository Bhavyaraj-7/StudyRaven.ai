import { expect, test } from "@playwright/test";

test("switcher moves with arrow keys and stays a radio group", async ({ page }) => {
  await page.goto("/dev/components");
  const group = page.getByRole("radiogroup", { name: "Subject" }).first();
  await group.getByRole("radio", { name: "Physics" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(group.getByRole("radio", { name: "Chemistry" })).toHaveAttribute("aria-checked", "true");
  await expect(group.getByRole("radio", { name: "Chemistry" })).toBeFocused();
});

test("progress bar reports its value", async ({ page }) => {
  await page.goto("/dev/components");
  const bar = page.getByRole("progressbar", { name: "Profile strength" }).first();
  await expect(bar).toHaveAttribute("aria-valuenow", "35");
  await page.getByRole("button", { name: "Add progress" }).first().click();
  await expect(bar).toHaveAttribute("aria-valuenow", "60");
});

test("a disabled button shows its reason", async ({ page }) => {
  await page.goto("/dev/components");
  await expect(page.getByText("Answer at least one question first")).toBeVisible();
});

test("a marked score counts up to the real total and announces it once", async ({ page }) => {
  await page.goto("/dev/components");
  const section = page.locator("section", { hasText: "Marked score" });
  await expect(section.getByText("Marked: 31 out of 40. Predicted grade A.")).toHaveCount(1);
  await page.getByRole("button", { name: "Replay marking" }).click();
  await page.getByRole("button", { name: "Replay marking" }).click();
  // Replaying swaps the card; it never stacks another (the second card is the gated example).
  await expect(section.getByText("Raw score")).toHaveCount(2);
  await expect(section.locator('[aria-hidden="true"]', { hasText: /^31$/ })).toBeVisible();
  await expect(section.getByText("Predicted from this mock, not an official grade")).toBeVisible();
});

test("reduced motion shows the final score at once and skips confetti", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dev/components");
  const section = page.locator("section", { hasText: "Marked score" });
  await page.getByRole("button", { name: "Replay marking" }).click();
  await expect(section.locator('[aria-hidden="true"]', { hasText: /^31$/ })).toBeVisible({ timeout: 200 });
  await page.getByRole("button", { name: "Celebrate" }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("an error message is announced as an alert", async ({ page }) => {
  await page.goto("/dev/components");
  await page.getByRole("button", { name: "Show an error" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "over 10 MB" });
  await expect(alert).toBeVisible();
  expect(await alert.evaluate((el) => getComputedStyle(el).animationName)).toBe("shake");
});

test("the welcome film plays in a dialog and Esc closes it at once", async ({ page }) => {
  await page.goto("/dev/components");
  await page.getByRole("button", { name: "Play welcome film" }).click();
  const dialog = page.getByRole("dialog", { name: "Welcome to StudyRavenAI, Aarav" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Skip" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("reduced motion gets the still welcome card and never downloads Remotion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const scripts: string[] = [];
  page.on("response", async (r) => {
    if (r.request().resourceType() === "script") scripts.push(await r.text().catch(() => ""));
  });
  await page.goto("/dev/components");
  await page.getByRole("button", { name: "Show still version" }).click();
  const dialog = page.getByRole("dialog", { name: "Welcome to StudyRavenAI, Aarav" });
  await expect(dialog.getByText("Take your first mock when you're ready.")).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Your subjects" }).getByRole("listitem")).toHaveCount(4);
  expect(scripts.some((s) => s.includes("acknowledgeRemotionLicense"))).toBe(false);
});

test("mark receipts say what was earned and missed, and a flag that can't be sent says why", async ({ page }) => {
  await page.goto("/dev/components");
  const receipts = page.getByRole("region", { name: "Question by question" });
  const q2 = receipts.getByRole("listitem").filter({ hasText: "Question 2" }).first();
  await expect(q2.getByText("1/3")).toBeVisible();
  await expect(q2.getByRole("list", { name: "Mark scheme points for question 2" }).getByRole("listitem")).toHaveCount(3);
  await expect(q2.getByText("Earned:", { exact: false })).toHaveCount(1);
  await expect(q2.getByText("Missed:", { exact: false })).toHaveCount(2);
  await q2.getByRole("button", { name: "This mark looks wrong" }).click();
  await q2.getByRole("button", { name: "Flag this mark" }).click();
  // No server part: "Email us…"; with it but signed out: "Please log in again." Either way, a clear message.
  await expect(q2.getByRole("alert")).toContainText(/Email|log in/);
});

test("a hidden predicted grade says why and links to how marking is checked", async ({ page }) => {
  await page.goto("/dev/components");
  const section = page.locator("section", { hasText: "Marked score" });
  await expect(section.getByText("No predicted grade yet")).toBeVisible();
  await expect(section.getByRole("link", { name: "How we check" })).toHaveAttribute("href", "/accuracy");
});

test("the Ink Crew cast sheet draws every character and pose, hidden from screen readers", async ({ page }) => {
  await page.goto("/dev/crew");
  const drawings = page.locator("svg[data-crew]");
  // 7 characters × 7 poses, plus Rook and Nova's big celebration, plus one speaking sample each.
  await expect(drawings).toHaveCount(7 * 7 + 2 + 7);
  expect(await drawings.evaluateAll((els) => els.every((e) => e.getAttribute("aria-hidden") === "true"))).toBe(true);
  await expect(page.getByText("Morning. One mock today keeps the rust away.")).toBeVisible();
});

test("Show the Ink Crew off hides every character", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("sr-crew", "off"));
  await page.goto("/dev/crew");
  await expect(page.locator("html")).toHaveClass(/crew-off/);
  await expect(page.locator("svg[data-crew]").first()).toBeHidden();
});
