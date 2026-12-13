import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { Card, LineChart, StatTile } from "@/components/admin/Charts";
import DataCheck from "@/components/admin/DataCheck";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Admin — StudyRavenAI", robots: { index: false, follow: false } };

const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);

/** /admin: the headline numbers, and a door into every section. */
export default async function AdminOverview({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const k = r.kpis;
  const topChannel = r.marketing.groupsBySignup[0];
  const q = r.days === 30 ? "" : `?days=${r.days}`;

  const doors = [
    { slug: "students", title: "Students", value: k.allStudents.toLocaleString("en-IN"), note: "signed up, by name" },
    { slug: "growth", title: "Growth", value: k.newStudents.toLocaleString("en-IN"), note: "new students" },
    { slug: "conversion", title: "Conversion", value: pct(r.steps[1].fromPrevious), note: `of ${r.steps[0].label.toLowerCase()} sign up` },
    { slug: "marketing", title: "Marketing", value: topChannel ? topChannel.group : "–", note: topChannel ? `top channel, ${topChannel.value} sign-ups` : "no sign-ups yet" },
    { slug: "seo", title: "SEO", value: r.search.visits.toLocaleString("en-IN"), note: "visits from search engines" },
    { slug: "aeo", title: "AI answers", value: r.aeo.visits.toLocaleString("en-IN"), note: "visits from ChatGPT, Perplexity and others" },
    { slug: "engagement", title: "Engagement", value: k.active.toLocaleString("en-IN"), note: "active students" },
    { slug: "product", title: "Product", value: r.health.wonBack.toLocaleString("en-IN"), note: "marks won back, all time" },
  ];

  return (
    <AdminShell current="" days={r.days} title="Overview" intro="The numbers that matter this period, compared with the period before." openFlags={r.health.openFlags}>
      {!r.hasViews && (
        <p className="mb-6 rounded-object border border-grayline bg-paper p-4 text-sm text-graytext">
          Visit counting starts once <code>20261201_analytics.sql</code> has been run in Supabase. Sign-ups, Pro and usage already use
          your real tables.
        </p>
      )}
      {r.visitsFrom && r.visitsFrom > r.range[0] && (
        <p className="mb-6 rounded-object border border-grayline bg-paper p-4 text-sm text-graytext">
          Visits are counted from {r.visitsFrom}. Days before that show 0 visits; they only have page views.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile
          label={r.visitLabel}
          value={k.visits}
          delta={k.visitsDelta}
          hint={r.visitBasis === "visits" ? `${k.newVisitors.toLocaleString("en-IN")} new · ${k.pageViews.toLocaleString("en-IN")} page views` : "Visit counting starts with the next deploy"}
        />
        <StatTile label="New students" value={k.newStudents} delta={k.newStudentsDelta} />
        <StatTile label="Active students" value={k.active} delta={k.activeDelta} hint="Did anything: mock, drill, task, retry, study" />
        <StatTile label="Mocks marked" value={k.mocks} delta={k.mocksDelta} />
        <StatTile label="Pro now" value={k.pro} delta={k.newProDelta} hint={`${k.newPro} new this period`} />
        <StatTile label="Free → Pro" value={k.proShare} kind="pct" hint="Share of all students" />
        <StatTile label="Monthly revenue" value={k.mrr} kind="inr" hint="Estimate from plan prices" />
        <StatTile label="Average mock score" value={k.avgScore} kind="pct" hint="Mocks marked this period" />
      </div>

      <Group title="Health checks">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Activation" value={k.activation} kind="pct" hint="New students who took a mock" />
          <StatTile label="Week-1 retention" value={k.weekOneRetention} kind="pct" hint="Came back in their second week" />
          <StatTile label="Stickiness" value={k.stickiness} kind="pct" hint="Average day's actives ÷ period's actives" />
          <StatTile label="Days to first mock" value={k.daysToFirstMock} kind="dec" hint="Median, new students" />
        </div>
      </Group>

      <Group title="Trend">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="All students over time" sub="Running total">
            <LineChart data={r.growth.total} label="Students" />
          </Card>
          <Card title={`${r.visitLabel} per day`} sub={r.visitBasis === "visits" ? "One per browser session, no personal data" : "Every page view on our site, no personal data"}>
            <LineChart data={r.daily.visits} label={r.visitLabel} />
          </Card>
        </div>
      </Group>

      <Group title="Sections">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {doors.map((x, i) => (
            <li key={x.slug} className="rise-in" style={{ "--delay": `${i * 50}ms` } as React.CSSProperties}>
              <Link
                href={`/admin/${x.slug}${q}`}
                className="lift group flex h-full flex-col rounded-object border border-grayline bg-paper p-5"
              >
                <span className="flex items-center justify-between text-sm font-medium text-graytext">
                  {x.title}
                  <ArrowRight className="nudge h-4 w-4 text-accent" aria-hidden />
                </span>
                <span className="mt-2 break-words font-display text-h3 font-semibold tabular-nums">{x.value}</span>
                <span className="mt-1 text-sm text-graytext">{x.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Group>

      <Group title="Data check">
        <DataCheck checks={r.checks} teamExcluded={r.teamExcluded} />
      </Group>
    </AdminShell>
  );
}
