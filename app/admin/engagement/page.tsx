import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, CohortHeatmap, Columns, LineChart, StatTile, WeekHourHeatmap } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Engagement — Admin", robots: { index: false, follow: false } };

const weekLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function AdminEngagement({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const k = r.kpis;
  return (
    <AdminShell current="engagement" days={r.days} title="Engagement and retention" intro="Are students using StudyRavenAI, and do they come back?" openFlags={r.health.openFlags}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Active students" value={k.active} delta={k.activeDelta} hint="Did anything: mock, drill, task, retry, study" />
        <StatTile label="Active on an average day" value={k.avgDau} kind="dec" />
        <StatTile label="Stickiness" value={k.stickiness} kind="pct" hint="Average day's actives ÷ period's actives" />
        <StatTile label="Study time logged" value={k.studyMinutes / 60} kind="dec" hint="Hours, from focus sessions and the log" />
        <StatTile label="Active share" value={k.allStudents ? k.active / k.allStudents : null} kind="pct" hint="Of all students" />
        <StatTile label="Week-1 retention" value={k.weekOneRetention} kind="pct" hint="Came back in their second week" />
        <StatTile label="Mocks per active student" value={k.mocksPerActive} kind="dec" />
        <StatTile label="Mocks marked" value={k.mocks} delta={k.mocksDelta} />
      </div>
      <Group title="Activity">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Active students per day">
            <LineChart data={r.engagement.dau} label="Active students" />
          </Card>
          <Card title="Active students per week" sub="Did anything: mock, drill, task, retry or study session">
            <Columns data={r.engagement.weeks.map((w) => ({ label: weekLabel(w.week), value: w.value }))} label="Active students" />
          </Card>
        </div>
      </Group>
      <Group title="When students study">
        <Card title="Activity by day and hour" sub="Mocks, drills, tasks, retries and study sessions this period">
          <WeekHourHeatmap grid={r.engagement.when} label="Actions" />
        </Card>
      </Group>
      <Group title="How they use it">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="What students do" sub="Actions this period">
            <BarList rows={r.engagement.mix} empty="Nothing yet in this period." />
          </Card>
          <Card title="How active each student is" sub="Actions per active student this period">
            <Columns data={r.engagement.depth} label="Students" xLabel="Actions" allLabels />
          </Card>
          <Card title="Mocks marked per day">
            <LineChart data={r.daily.mocks} label="Mocks marked" />
          </Card>
          <Card title="Study minutes per day" sub="Focus sessions and time added to the study log">
            <LineChart data={r.engagement.minutes} label="Minutes" />
          </Card>
        </div>
      </Group>
      <Group title="Retention">
        <Card title="Retention by sign-up week" sub="Share of each week's new students active in the weeks after. Last 8 weeks.">
          <CohortHeatmap cohorts={r.engagement.cohorts} />
        </Card>
      </Group>
    </AdminShell>
  );
}
