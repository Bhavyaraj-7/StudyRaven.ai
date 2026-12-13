import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { Card, StatTile } from "@/components/admin/Charts";
import StudentTable from "@/components/admin/StudentTable";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Students — Admin", robots: { index: false, follow: false } };

/** Every student by name, with what they've done. Names are loaded on this page only. */
export default async function AdminStudents({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days, { names: true });
  const rows = r.directory;
  const n = rows.length;
  const share = (x: number) => (n ? x / n : null);
  return (
    <AdminShell current="students" days={r.days} title="Students" intro="Everyone who has signed up, and what they've done since. Team accounts are left out." openFlags={r.health.openFlags}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="All students" value={n} hint={`${r.kpis.newStudents} joined in the last ${r.days} days`} />
        <StatTile label="Finished onboarding" value={share(rows.filter((s) => s.grade).length)} kind="pct" hint="Grade set" />
        <StatTile label="Took a mock" value={share(rows.filter((s) => s.mocks > 0).length)} kind="pct" hint="At least one, ever" />
        <StatTile label="On Pro" value={rows.filter((s) => s.pro).length} hint={`${Math.round((share(rows.filter((s) => s.pro).length) ?? 0) * 100)}% of students`} />
      </div>
      <Group title="Everyone">
        <Card title="Student list" sub="Click a heading to sort. Names are for helping students: don't copy them out of StudyRavenAI.">
          <StudentTable rows={rows} />
        </Card>
      </Group>
    </AdminShell>
  );
}
