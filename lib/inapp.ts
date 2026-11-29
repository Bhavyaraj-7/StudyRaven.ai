/**
 * In-app browsers (Instagram, Facebook, Snapchat…) are embedded webviews,
 * and Google refuses OAuth inside them (disallowed_useragent). Spot the
 * known ones so the sign-in screen can offer "Open in Chrome" and the
 * email code instead of a Google button that can't work.
 *
 * WhatsApp is deliberately NOT listed: on Android it opens links in Chrome
 * Custom Tabs, where Google sign-in works. Confirm on real phones (§9.1).
 */
const WEBVIEWS: [RegExp, string][] = [
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, "Facebook"],
  [/Snapchat/i, "Snapchat"],
  [/\bLine\//i, "LINE"],
  [/MicroMessenger/i, "WeChat"],
  [/musical_ly|BytedanceWebview|TikTok/i, "TikTok"],
  [/LinkedInApp/i, "LinkedIn"],
  [/Pinterest/i, "Pinterest"],
];

export interface InApp {
  inApp: boolean;
  app: string | null;
  android: boolean;
  ios: boolean;
}

export function detectInApp(ua: string): InApp {
  const hit = WEBVIEWS.find(([re]) => re.test(ua));
  return {
    inApp: Boolean(hit),
    app: hit?.[1] ?? null,
    android: /Android/i.test(ua),
    ios: /iPhone|iPad|iPod/i.test(ua),
  };
}

/**
 * An Android intent:// link that opens the same page in Chrome, falling
 * back to the normal URL if Chrome isn't installed.
 */
export function chromeIntentUrl(href: string): string {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}
