import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, Columns, LineChart, StatTile } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Product — Admin", robots: { index: false, follow: false } };

export default async function AdminProduct({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const h = r.health;
  const p = r.product;
  const pct = (n: number | null) => (n === null ? "" : `${Math.round(n * 100)}% of previous`);
  return (
    <AdminShell current="product" days={r.days} title="Product health" intro="Is the product doing its job: marks won back, parents in the loop and marking we can stand behind." openFlags={h.openFlags}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Marks won back" value={h.wonBack} hint="All time" />
        <StatTile label="Parents getting summaries" value={h.parentsActive} hint={`${h.parentsInvited} invited in total`} />
        <StatTile label="Flagged marks to check" value={h.openFlags} />
        <StatTile label="Subjects passing accuracy" value={h.passingSubjects} hint="Published runs" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Average mock score" value={r.kpis.avgScore} kind="pct" hint="Mocks marked this period" />
        <StatTile label="Mocks per active student" value={r.kpis.mocksPerActive} kind="dec" />
        <StatTile label="Win back success" value={p.winback[0].value ? p.winback[2].value / p.winback[0].value : null} kind="pct" hint="Saved mistakes won back, all time" />
        <StatTile label="Subjects with mocks" value={p.bySubject.length} hint="This period" />
      </div>
      <Group title="Marking">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Mock scores" sub="How many mocks landed in each score band, this period">
            <Columns data={p.scores} label="Mocks" xLabel="Score" allLabels />
          </Card>
          <Card title="Average score by subject" sub="This period. The note is how many mocks.">
            <BarList rows={p.bySubject.map((x) => ({ label: x.label, value: x.avg, note: `${x.count} mocks` }))} kind="pct" empty="No marked mocks in this period." />
          </Card>
        </div>
      </Group>
      <Group title="Win back">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="From mistake to mark won back" sub="All time. Each step as a share of the one before.">
            <BarList rows={p.winback.map((x) => ({ label: x.label, value: x.value, note: pct(x.fromPrevious) || undefined }))} empty="No mistakes saved yet." />
          </Card>
          <Card title="Marks won back per day">
            <LineChart data={p.wonBackDaily} label="Marks won back" />
          </Card>
        </div>
      </Group>
      <Group title="Pages">
        <Card title="Most visited pages" sub="This period">
          <BarList rows={r.pages} empty="No visits recorded yet." />
        </Card>
      </Group>
    </AdminShell>
  );
}
