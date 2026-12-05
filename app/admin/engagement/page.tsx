import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { Card, CohortHeatmap, Columns, LineChart, StatTile } from "@/components/admin/Charts";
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
        <StatTile label="Active students" value={k.active} delta={k.activeDelta} hint="Did a mock, drill or task" />
        <StatTile label="Mocks marked" value={k.mocks} delta={k.mocksDelta} />
        <StatTile label="Average mock score" value={k.avgScore} kind="pct" />
        <StatTile label="Active share" value={k.allStudents ? k.active / k.allStudents : null} kind="pct" hint="Of all students" />
      </div>
      <Group title="Activity">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Active students per week" sub="Did a mock, a drill or added a task">
            <Columns data={r.engagement.weeks.map((w) => ({ label: weekLabel(w.week), value: w.value }))} label="Active students" />
          </Card>
          <Card title="Mocks marked per day">
            <LineChart data={r.daily.mocks} label="Mocks marked" />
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
