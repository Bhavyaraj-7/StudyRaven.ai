import { describe, expect, it } from "vitest";
import { chromeIntentUrl, detectInApp } from "../../lib/inapp";
import { SCHOOL_BLOCKED, friendlyAuthError, isSchoolBlock } from "../../lib/auth-errors";

const UA = {
  instagramAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 350.0.0.0.0 Android",
  facebookIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0]",
  snapchat: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Snapchat/13.20.0.40 (like Safari/604.1)",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
  whatsapp: "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 WhatsApp/2.24",
  safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
};

describe("in-app browsers", () => {
  it("spots Instagram, Facebook and Snapchat webviews", () => {
    expect(detectInApp(UA.instagramAndroid)).toMatchObject({ inApp: true, app: "Instagram", android: true });
    expect(detectInApp(UA.facebookIos)).toMatchObject({ inApp: true, app: "Facebook", ios: true });
    expect(detectInApp(UA.snapchat).app).toBe("Snapchat");
  });
  it("leaves real browsers and WhatsApp alone", () => {
    for (const ua of [UA.chromeAndroid, UA.whatsapp, UA.safari]) expect(detectInApp(ua).inApp).toBe(false);
  });
  it("builds a Chrome intent link with a fallback to the same page", () => {
    const href = "https://www.studyravenai.com/login?redirect=%2Fmocks";
    const intent = chromeIntentUrl(href);
    expect(intent).toBe(
      `intent://www.studyravenai.com/login?redirect=%2Fmocks#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`,
    );
  });
});

describe("sign-in errors", () => {
  it("say what to do next", () => {
    expect(friendlyAuthError("Token has expired or is invalid")).toContain("expired");
    expect(friendlyAuthError("For security purposes, you can only request this after 42 seconds.")).toContain("Wait a minute");
    expect(friendlyAuthError("Invalid login credentials")).toContain("don't match");
    expect(friendlyAuthError(SCHOOL_BLOCKED)).toContain("school account");
    expect(friendlyAuthError("weird thing")).toContain("Try again");
    expect(friendlyAuthError("")).toBe("");
  });
  it("recognise a school Google Workspace block", () => {
    expect(isSchoolBlock("access_denied", "admin_policy_enforced")).toBe(true);
    expect(isSchoolBlock("access_denied", "org_internal")).toBe(true);
    expect(isSchoolBlock("access_denied", "The user denied access")).toBe(false);
  });
});
