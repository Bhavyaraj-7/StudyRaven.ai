import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, LineChart, StatTile } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Growth — Admin", robots: { index: false, follow: false } };

export default async function AdminGrowth({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const k = r.kpis;
  return (
    <AdminShell current="growth" days={r.days} title="Growth" intro="How fast StudyRavenAI is growing: visits, new students and revenue." openFlags={r.health.openFlags}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label={r.visitLabel} value={k.visits} delta={k.visitsDelta} />
        <StatTile label="New students" value={k.newStudents} delta={k.newStudentsDelta} />
        <StatTile label="All students" value={k.allStudents} hint="Since launch" />
        <StatTile label="Yearly revenue run rate" value={k.arr} kind="inr" hint="Monthly estimate × 12" />
      </div>
      <Group title="Per day">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="New students per day">
            <LineChart data={r.daily.signups} label="New students" />
          </Card>
          <Card title={`${r.visitLabel} per day`}>
            <LineChart data={r.daily.visits} label={r.visitLabel} />
          </Card>
        </div>
      </Group>
      <Group title="Who is joining">
        <Card title="New students by grade" sub="From onboarding">
          <BarList rows={r.grades} empty="No sign-ups in this period." />
        </Card>
      </Group>
    </AdminShell>
  );
}
