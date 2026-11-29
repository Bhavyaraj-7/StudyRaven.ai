import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LogoMark from "@/components/brand/LogoMark";
import { BarList, Card, CohortHeatmap, Columns, LineChart, StatTile } from "@/components/admin/Charts";
import { staffUser } from "@/lib/accuracy/auth";
import { loadAnalytics } from "@/lib/analytics/load";
import { byCampaign, byGroup, bySource, change, cohorts, daily, dayRange, funnel, isPro, mrrEstimate, sumDaily, weeklyActive } from "@/lib/analytics/metrics";
import { searchConsole } from "@/lib/analytics/search-console";
import { groupOf, labelOf } from "@/lib/analytics/source";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Admin — StudyRavenAI", robots: { index: false, follow: false } };

const RANGES = [7, 30, 90];
const DAY = 86_400_000;
const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);

/**
 * The team's dashboard: growth, the funnel, where students come from
 * (search, AI assistants, social, campaigns), engagement, retention,
 * SEO from Search Console and product health. Real data only; anything not
 * connected says so. Admins in staff_roles only; everyone else gets a 404.
 */
export default async function AdminPage({ searchParams }: { searchParams: { days?: string } }) {
  if (!(await staffUser("admin"))) notFound();
  const days = RANGES.includes(Number(searchParams.days)) ? Number(searchParams.days) : 30;
  const now = new Date();
  const since = new Date(now.getTime() - days * DAY);
  const prevSince = new Date(now.getTime() - 2 * days * DAY);
  const loadFrom = new Date(Math.min(prevSince.getTime(), now.getTime() - 56 * DAY));
  const range = dayRange(now, days);

  const [d, seo] = await Promise.all([loadAnalytics(loadFrom.toISOString()), searchConsole(range[0], range[range.length - 1])]);

  const inRange = (iso: string | null | undefined, from: Date, to = now) => !!iso && Date.parse(iso) >= from.getTime() && Date.parse(iso) < to.getTime();
  const newStudents = d.students.filter((s) => s.created_at && inRange(s.created_at, since));
  const prevStudents = d.students.filter((s) => s.created_at && inRange(s.created_at, prevSince, since));
  const viewsNow = d.views.filter((v) => v.day >= range[0]);
  const viewsPrev = d.views.filter((v) => v.day < range[0]);
  const visits = viewsNow.reduce((s, v) => s + v.views, 0);
  const prevVisits = viewsPrev.reduce((s, v) => s + v.views, 0);
  const proSubs = d.subs.filter(isPro);
  const proIds = new Set(proSubs.map((s) => s.user_id));
  const mocked = new Set(d.everMocked.map((m) => m.user_id));
  const newPro = proSubs.filter((s) => s.created_at && inRange(s.created_at, since)).length;
  const prevNewPro = proSubs.filter((s) => s.created_at && inRange(s.created_at, prevSince, since)).length;

  const signupsDaily = daily(newStudents.map((s) => s.created_at), range);
  const visitsDaily = sumDaily(viewsNow, range);
  const mocksDaily = daily(d.mocks.filter((m) => inRange(m.taken_at, since)).map((m) => m.taken_at), range);

  const steps = funnel([
    { label: "Visits", value: visits },
    { label: "Sign-ups", value: newStudents.length },
    { label: "Finished onboarding", value: newStudents.filter((s) => s.grade).length },
    { label: "Took a mock", value: newStudents.filter((s) => mocked.has(s.id)).length },
    { label: "Went Pro", value: newStudents.filter((s) => proIds.has(s.id)).length },
  ]);

  const sources = bySource(newStudents, d.subs);
  const groupsBySignup = byGroup(sources.map((s) => ({ group: s.group, value: s.signups })));
  const visitsBySource = new Map<string, number>();
  for (const v of viewsNow) visitsBySource.set(v.source, (visitsBySource.get(v.source) ?? 0) + v.views);
  const groupsByVisit = byGroup([...visitsBySource.entries()].map(([source, value]) => ({ group: groupOf(source), value })));
  const aiSources = [...visitsBySource.entries()].filter(([s]) => groupOf(s) === "AI assistants").sort((a, b) => b[1] - a[1]);
  const aiDaily = sumDaily(viewsNow.filter((v) => groupOf(v.source) === "AI assistants"), range);
  const aiSignups = sources.filter((s) => s.group === "AI assistants").reduce((n, s) => n + s.signups, 0);
  const campaigns = byCampaign(newStudents, d.subs);
  const pages = new Map<string, number>();
  for (const v of viewsNow) pages.set(v.path, (pages.get(v.path) ?? 0) + v.views);

  const activity = [
    ...d.mocks.map((m) => ({ user_id: m.user_id, at: m.taken_at })),
    ...d.drills.map((x) => ({ user_id: x.user_id, at: `${x.drill_date}T06:00:00Z` })),
    ...d.tasks.map((t) => ({ user_id: t.user_id, at: t.created_at })),
  ].filter((a) => typeof a.at === "string" && !Number.isNaN(Date.parse(a.at)));
  const weeks = weeklyActive(activity, Math.min(12, Math.ceil(days / 7) + 1), now);
  const cohortRows = cohorts(d.students.filter((s) => s.created_at), activity, 8, now);

  const wonBack = d.mistakes.filter((m) => m.won_back_at).reduce((n, m) => n + (m.marks_lost ?? 0), 0);
  const parentsActive = d.parents.filter((p) => p.status === "active").length;
  const openFlags = d.flags.filter((f) => f.status === "open").length;
  const passingSubjects = d.runs.filter((r) => r.published && r.passed).length;

  return (
    <main className="min-h-screen bg-paper-2 text-ink">
      <header className="border-b border-grayline bg-paper">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <LogoMark size={32} />
            <div>
              <h1 className="text-lg font-semibold">StudyRavenAI admin</h1>
              <p className="text-xs text-graytext">Real numbers from your database, fresh on every load.</p>
            </div>
          </div>
          <nav aria-label="Admin tools" className="flex flex-wrap gap-4 text-sm">
            <Link href="/admin/accuracy" className="font-medium text-accent underline-offset-4 hover:underline">
              Marking accuracy
            </Link>
            <Link href="/review" className="font-medium text-accent underline-offset-4 hover:underline">
              Review desk
            </Link>
            <Link href="/review/flags" className="font-medium text-accent underline-offset-4 hover:underline">
              Flagged marks{openFlags ? ` (${openFlags})` : ""}
            </Link>
          </nav>
        </div>
      </header>

      <div className="page-in mx-auto max-w-[1280px] px-5 py-8">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/admin?days=${r}`}
              aria-current={r === days ? "true" : undefined}
              className={cn(
                "rounded-pill border px-4 py-1.5 text-sm font-medium transition-colors",
                r === days ? "border-accent bg-accent text-on-accent" : "border-grayline bg-paper text-graytext hover:text-ink",
              )}
            >
              Last {r} days
            </Link>
          ))}
        </div>

        {d.views.length === 0 && (
          <p className="mt-4 rounded-object border border-grayline bg-paper p-4 text-sm text-graytext">
            Visit counting starts once <code>20261201_analytics.sql</code> has been run in Supabase. Sign-ups, Pro and usage
            below already use your real tables.
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <StatTile label="Visits" value={visits} delta={change(visits, prevVisits)} hint="Counted on our own pages" />
          <StatTile label="New students" value={newStudents.length} delta={change(newStudents.length, prevStudents.length)} />
          <StatTile label="All students" value={d.students.length} hint="Since launch" />
          <StatTile label="Pro now" value={proSubs.length} delta={change(newPro, prevNewPro)} hint={`${newPro} new this period`} />
          <StatTile label="Free → Pro" value={d.students.length ? proSubs.length / d.students.length : null} kind="pct" hint="Share of all students" />
          <StatTile label="Monthly revenue" value={mrrEstimate(d.subs)} kind="inr" hint="Estimate from plan prices" />
        </div>

        <h2 className="mt-10 text-title font-semibold">Growth</h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <Card title="New students per day">
            <LineChart data={signupsDaily} label="New students" />
          </Card>
          <Card title="Visits per day" sub="Every page view on our site, no personal data">
            <LineChart data={visitsDaily} label="Visits" />
          </Card>
        </div>

        <h2 className="mt-10 text-title font-semibold">Conversion</h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-[3fr_2fr]">
          <Card title="Funnel this period" sub="From a visit to a paying student. The percentage is from the step above.">
            <BarList
              rows={steps.map((s) => ({ label: s.label, value: s.value, note: s.fromPrevious === null ? undefined : `${pct(s.fromPrevious)} of previous` }))}
              empty="No data yet."
            />
          </Card>
          <Card title="Conversion rates">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Visit → sign-up", steps[1].fromPrevious],
                ["Sign-up → onboarded", steps[2].fromPrevious],
                ["Onboarded → first mock", steps[3].fromPrevious],
                ["First mock → Pro", steps[4].fromPrevious],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-input bg-paper-2 p-3">
                  <dt className="text-graytext">{k}</dt>
                  <dd className="mt-1 font-display text-title font-semibold tabular-nums">{pct(v as number | null)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>

        <h2 className="mt-10 text-title font-semibold">Where students come from</h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          <Card title="Sign-ups by channel" sub="Credited to where each new student first came from">
            <BarList rows={groupsBySignup.map((g) => ({ label: g.group, value: g.value }))} empty="No sign-ups in this period." />
          </Card>
          <Card title="Visits by channel">
            <BarList rows={groupsByVisit.map((g) => ({ label: g.group, value: g.value }))} empty="No visits recorded yet." />
          </Card>
          <Card title="Top sources" sub="Sign-ups and how many went Pro">
            <BarList
              rows={sources.slice(0, 8).map((s) => ({ label: s.label, value: s.signups, note: s.pro ? `${s.pro} Pro` : undefined }))}
              empty="No sign-ups in this period."
            />
          </Card>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card title="AI assistants (AEO)" sub="Visits sent by ChatGPT, Perplexity, Gemini, Copilot and Claude answers">
            <div className="mb-3 flex gap-6 text-sm">
              <span>
                <span className="font-display text-title font-semibold tabular-nums">{aiSources.reduce((n, [, v]) => n + v, 0).toLocaleString("en-IN")}</span>{" "}
                <span className="text-graytext">visits</span>
              </span>
              <span>
                <span className="font-display text-title font-semibold tabular-nums">{aiSignups}</span> <span className="text-graytext">sign-ups</span>
              </span>
            </div>
            <LineChart data={aiDaily} label="Visits from AI assistants" height={140} />
            <div className="mt-4">
              <BarList rows={aiSources.map(([s, v]) => ({ label: labelOf(s), value: v }))} empty="No AI-assistant visits yet. Clear, quotable answers on your pages help." />
            </div>
          </Card>
          <Card title="Campaigns" sub="Links tagged with utm_campaign, e.g. ?utm_source=whatsapp&utm_campaign=december_mock">
            <BarList
              rows={campaigns.map((c) => ({ label: c.campaign, value: c.signups, note: c.pro ? `${c.pro} Pro` : undefined }))}
              empty="No tagged campaigns yet. Add utm tags to links you share."
            />
          </Card>
        </div>

        <h2 className="mt-10 text-title font-semibold">Search (SEO)</h2>
        {!seo.configured ? (
          <Card title="Connect Google Search Console" sub="Shows clicks, impressions, average position and the searches that find you" className="mt-3">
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
          <Card title="Search Console" className="mt-3">
            <p role="alert" className="text-sm text-danger">
              Couldn&apos;t read Search Console: {seo.error}
            </p>
          </Card>
        ) : (
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            <Card title="Clicks from Google per day" sub="Search Console data arrives about two days late">
              <LineChart data={(seo.daily ?? []).map((r) => ({ day: r.day, value: r.clicks }))} label="Clicks" />
              <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
                <StatTile label="Clicks" value={(seo.daily ?? []).reduce((n, r) => n + r.clicks, 0)} />
                <StatTile label="Impressions" value={(seo.daily ?? []).reduce((n, r) => n + r.impressions, 0)} />
                <StatTile
                  label="Avg position"
                  value={seo.daily?.length ? seo.daily.reduce((n, r) => n + r.position, 0) / seo.daily.length : null}
                  kind="dec"
                  hint="Lower is better"
                />
              </div>
            </Card>
            <Card title="Top searches" sub="Clicks, with average ranking position">
              <BarList
                rows={(seo.queries ?? []).map((q) => ({ label: q.query, value: q.clicks, note: `#${q.position.toFixed(1)} · ${q.impressions.toLocaleString("en-IN")} seen` }))}
                empty="No search clicks yet."
              />
            </Card>
          </div>
        )}

        <h2 className="mt-10 text-title font-semibold">Engagement and retention</h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <Card title="Active students per week" sub="Did a mock, a drill or added a task">
            <Columns data={weeks.map((w) => ({ label: new Date(`${w.week}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), value: w.value }))} label="Active students" />
          </Card>
          <Card title="Mocks marked per day">
            <LineChart data={mocksDaily} label="Mocks marked" />
          </Card>
        </div>
        <Card title="Retention by sign-up week" sub="Last 8 weeks" className="mt-4">
          <CohortHeatmap cohorts={cohortRows} />
        </Card>

        <h2 className="mt-10 text-title font-semibold">Product health</h2>
        <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="grid grid-cols-2 content-start gap-3">
            <StatTile label="Marks won back" value={wonBack} hint="All time" />
            <StatTile label="Parents getting summaries" value={parentsActive} />
            <StatTile label="Flagged marks to check" value={openFlags} />
            <StatTile label="Subjects passing accuracy" value={passingSubjects} hint="Published runs" />
          </div>
          <Card title="Most visited pages">
            <BarList
              rows={[...pages.entries()]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 8)
                .map(([p, v]) => ({ label: p, value: v }))}
              empty="No visits recorded yet."
            />
          </Card>
        </div>

        <p className="mt-10 text-xs text-graymute">
          Visits are counted per page and source only: no IP addresses, cookies or third-party trackers, and nothing under Do
          Not Track. Revenue is an estimate from plan prices; Razorpay is the source of truth.
        </p>
      </div>
    </main>
  );
}
