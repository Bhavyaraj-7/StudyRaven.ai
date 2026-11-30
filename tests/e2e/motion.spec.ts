import { expect, test } from "@playwright/test";

// Settings › Motion: "Match device" follows the device; "On" brings the
// animations back on devices that switched them off; "Reduced" always
// turns them off. The hero headline's word animation is the probe.
const wordDuration = (page: import("@playwright/test").Page) =>
  page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".word-rise")!).animationDuration));

test("animations follow the device unless the student chooses", async ({ browser }) => {
  for (const [device, pref, animated] of [
    ["reduce", null, false],
    ["no-preference", null, true],
    ["reduce", "full", true],
    ["no-preference", "reduced", false],
  ] as const) {
    const ctx = await browser.newContext({ reducedMotion: device });
    if (pref) await ctx.addInitScript((v) => window.localStorage.setItem("sr-motion", v), pref);
    const page = await ctx.newPage();
    await page.goto("/");
    expect(await wordDuration(page) > 0.1, `${device} + ${pref ?? "match device"}`).toBe(animated);
    await ctx.close();
  }
});
