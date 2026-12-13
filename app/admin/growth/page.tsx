import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, Columns, LineChart, StatTile } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Growth — Admin", robots: { index: false, follow: false } };

const weekLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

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
      <Group title="Momentum">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="All students over time" sub="Running total">
            <LineChart data={r.growth.total} label="Students" />
          </Card>
          <Card title="New students per week" sub="Weeks start on Monday">
            <Columns data={r.growth.weekly.map((w) => ({ label: weekLabel(w.week), value: w.value }))} label="New students" />
          </Card>
        </div>
      </Group>
      <Group title="Who is joining">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="New students by grade" sub="This period, from onboarding">
            <BarList rows={r.grades} empty="No sign-ups in this period." />
          </Card>
          <Card title="All students by board" sub="IGCSE or IB">
            <BarList rows={r.growth.curricula} empty="No students yet." />
          </Card>
        </div>
      </Group>
    </AdminShell>
  );
}
