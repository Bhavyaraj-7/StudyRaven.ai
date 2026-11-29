import { createSign } from "node:crypto";

/**
 * Google Search Console (SEO): clicks, impressions, average position and the
 * top searches, read with a service account the founder adds to the
 * property. Without the three env vars the admin page shows how to connect.
 *   GSC_CLIENT_EMAIL   service account email
 *   GSC_PRIVATE_KEY    its private key (with \n line breaks)
 *   GSC_SITE_URL       e.g. sc-domain:studyravenai.com
 */
export interface SearchData {
  configured: boolean;
  error?: string;
  daily?: { day: string; clicks: number; impressions: number; position: number }[];
  queries?: { query: string; clicks: number; impressions: number; position: number }[];
  pages?: { page: string; clicks: number; impressions: number; position: number }[];
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

async function token(email: string, key: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({ iss: email, scope: "https://www.googleapis.com/auth/webmasters.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${claims}`);
  const jwt = `${head}.${claims}.${b64url(signer.sign(key.replace(/\\n/g, "\n")))}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description ?? data.error ?? "token request failed");
  return data.access_token as string;
}

export async function searchConsole(startDate: string, endDate: string): Promise<SearchData> {
  const email = process.env.GSC_CLIENT_EMAIL;
  const key = process.env.GSC_PRIVATE_KEY;
  const site = process.env.GSC_SITE_URL;
  if (!email || !key || !site) return { configured: false };
  try {
    const access = await token(email, key);
    const query = async (dimensions: string[], rowLimit: number) => {
      const res = await fetch(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
        body: JSON.stringify({ startDate, endDate, dimensions, rowLimit }),
        next: { revalidate: 3600 },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Search Console query failed");
      return (data.rows ?? []) as { keys: string[]; clicks: number; impressions: number; position: number }[];
    };
    const [byDay, byQuery, byPage] = await Promise.all([query(["date"], 500), query(["query"], 10), query(["page"], 10)]);
    return {
      configured: true,
      daily: byDay.map((r) => ({ day: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position })),
      queries: byQuery.map((r) => ({ query: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position })),
      pages: byPage.map((r) => ({ page: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position })),
    };
  } catch (e) {
    return { configured: true, error: (e as Error).message };
  }
}
