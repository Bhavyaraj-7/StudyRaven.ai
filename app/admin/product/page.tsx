import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, StatTile } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Product — Admin", robots: { index: false, follow: false } };

export default async function AdminProduct({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const h = r.health;
  return (
    <AdminShell current="product" days={r.days} title="Product health" intro="Is the product doing its job: marks won back, parents in the loop and marking we can stand behind." openFlags={h.openFlags}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Marks won back" value={h.wonBack} hint="All time" />
        <StatTile label="Parents getting summaries" value={h.parentsActive} hint={`${h.parentsInvited} invited in total`} />
        <StatTile label="Flagged marks to check" value={h.openFlags} />
        <StatTile label="Subjects passing accuracy" value={h.passingSubjects} hint="Published runs" />
      </div>
      <Group title="Pages">
        <Card title="Most visited pages" sub="This period">
          <BarList rows={r.pages} empty="No visits recorded yet." />
        </Card>
      </Group>
    </AdminShell>
  );
}
