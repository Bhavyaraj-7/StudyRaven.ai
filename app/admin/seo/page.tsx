import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, LineChart, StatTile } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "SEO — Admin", robots: { index: false, follow: false } };

export default async function AdminSeo({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days, { seo: true });
  const seo = r.seo!;
  const rows = seo.daily ?? [];
  const clicks = rows.reduce((n, x) => n + x.clicks, 0);
  const impressions = rows.reduce((n, x) => n + x.impressions, 0);
  return (
    <AdminShell current="seo" days={r.days} title="SEO" intro="How StudyRavenAI shows up on Google and other search engines." openFlags={r.health.openFlags}>
      <Group title="From our own counts">
        <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
          <div className="grid content-start gap-3">
            <StatTile label="Visits from search engines" value={r.search.visits} delta={r.search.delta} hint="Google, Bing, DuckDuckGo and others" />
          </div>
          <Card title="Search visits per day">
            <LineChart data={r.daily.search} label="Visits from search" height={160} />
          </Card>
        </div>
      </Group>

      <Group title="Google Search Console">
        {!seo.configured ? (
          <Card title="Connect Google Search Console" sub="Adds clicks, impressions, ranking position and the exact searches that find you">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-graytext">
              <li>In Google Cloud, create a service account and enable the Search Console API.</li>
              <li>In Search Console, add the service account&apos;s email as a user of your property.</li>
              <li>
                In Vercel, add <code>GSC_CLIENT_EMAIL</code>, <code>GSC_PRIVATE_KEY</code> and <code>GSC_SITE_URL</code> (e.g.{" "}
                <code>sc-domain:studyravenai.com</code>), then redeploy.
              </li>
            </ol>
          </Card>
        ) : seo.error ? (
          <Card title="Search Console">
            <p role="alert" className="text-sm text-danger">
              Couldn&apos;t read Search Console: {seo.error}
            </p>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile label="Clicks" value={clicks} />
              <StatTile label="Impressions" value={impressions} hint="Times we appeared in results" />
              <StatTile label="Click-through rate" value={impressions ? clicks / impressions : null} kind="pct" />
              <StatTile label="Average position" value={rows.length ? rows.reduce((n, x) => n + x.position, 0) / rows.length : null} kind="dec" hint="Lower is better" />
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Card title="Clicks from Google per day" sub="Search Console data arrives about two days late">
                <LineChart data={rows.map((x) => ({ day: x.day, value: x.clicks }))} label="Clicks" />
              </Card>
              <Card title="Ranking position per day" sub="Average across all searches. Lower is better.">
                <LineChart data={rows.map((x) => ({ day: x.day, value: x.position }))} kind="dec" label="Average position" />
              </Card>
              <Card title="Top searches" sub="Clicks, with average position and times seen">
                <BarList rows={(seo.queries ?? []).map((q) => ({ label: q.query, value: q.clicks, note: `#${q.position.toFixed(1)} · ${q.impressions.toLocaleString("en-IN")} seen` }))} empty="No search clicks yet." />
              </Card>
              <Card title="Top pages on Google">
                <BarList rows={(seo.pages ?? []).map((p) => ({ label: p.page.replace(/^https?:\/\/[^/]+/, "") || "/", value: p.clicks, note: `#${p.position.toFixed(1)}` }))} empty="No pages with clicks yet." />
              </Card>
            </div>
          </>
        )}
      </Group>
    </AdminShell>
  );
}
