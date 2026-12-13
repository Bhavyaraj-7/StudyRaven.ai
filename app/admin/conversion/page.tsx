import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, StatTile } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Conversion — Admin", robots: { index: false, follow: false } };

const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);

export default async function AdminConversion({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const k = r.kpis;
  const s = r.steps;
  const leak = s.slice(1).reduce<{ label: string; rate: number } | null>((worst, step) => {
    if (step.fromPrevious === null) return worst;
    return !worst || step.fromPrevious < worst.rate ? { label: step.label, rate: step.fromPrevious } : worst;
  }, null);
  return (
    <AdminShell current="conversion" days={r.days} title="Conversion" intro="From a first visit to a paying student, and where people drop off." openFlags={r.health.openFlags}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Pro now" value={k.pro} delta={k.newProDelta} hint={`${k.newPro} new this period`} />
        <StatTile label="Free → Pro" value={k.proShare} kind="pct" hint="Share of all students" />
        <StatTile label={`${s[0].label} → sign-up`} value={s[1].fromPrevious} kind="pct" hint="Sign-ups this period" />
        <StatTile label="Monthly revenue" value={k.mrr} kind="inr" hint="Estimate from plan prices" />
        <StatTile label="Activation" value={k.activation} kind="pct" hint="New students who took a mock" />
        <StatTile label="Days to first mock" value={k.daysToFirstMock} kind="dec" hint="Median, new students" />
        <StatTile label="Week-1 retention" value={k.weekOneRetention} kind="pct" hint="Came back in their second week" />
        <StatTile label="Revenue per student" value={k.allStudents ? k.mrr / k.allStudents : null} kind="inr" hint="Monthly estimate ÷ all students" />
      </div>
      <Group title="Funnel">
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <Card title="Funnel this period" sub="New students only. The percentage is from the step above.">
            <BarList
              rows={s.map((x) => ({ label: x.label, value: x.value, note: x.fromPrevious === null ? undefined : `${pct(x.fromPrevious)} of previous` }))}
              empty="No data yet."
            />
          </Card>
          <Card title="Step by step">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                [`${s[0].label} → sign-up`, s[1].fromPrevious],
                ["Sign-up → onboarded", s[2].fromPrevious],
                ["Onboarded → first mock", s[3].fromPrevious],
                ["First mock → Pro", s[4].fromPrevious],
              ].map(([label, v]) => (
                <div key={label as string} className="rounded-input bg-paper-2 p-3">
                  <dt className="text-graytext">{label}</dt>
                  <dd className="mt-1 font-display text-title font-semibold tabular-nums">{pct(v as number | null)}</dd>
                </div>
              ))}
            </dl>
            {leak && (
              <p className="mt-4 rounded-input border border-grayline p-3 text-sm">
                <span className="font-semibold">Biggest drop-off:</span> only {pct(leak.rate)} reach &ldquo;{leak.label}&rdquo;. Fixing this
                step moves every number after it.
              </p>
            )}
          </Card>
        </div>
      </Group>
    </AdminShell>
  );
}
