import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, LineChart, StatTile } from "@/components/admin/Charts";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "AI answers — Admin", robots: { index: false, follow: false } };

export default async function AdminAeo({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const a = r.aeo;
  return (
    <AdminShell
      current="aeo"
      days={r.days}
      title="AI answers (AEO)"
      intro="Visits that come from links inside ChatGPT, Perplexity, Gemini, Copilot and Claude answers. A rising line means AI assistants are recommending us."
      openFlags={r.health.openFlags}
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatTile label="Visits from AI answers" value={a.visits} delta={a.delta} />
        <StatTile label="Sign-ups from AI answers" value={a.signups} />
        <StatTile label="Assistants sending visits" value={a.sources.length} />
      </div>
      <Group title="Over time">
        <Card title="Visits from AI assistants per day">
          <LineChart data={r.daily.ai} label="Visits from AI assistants" />
        </Card>
      </Group>
      <Group title="Detail">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="By assistant">
            <BarList rows={a.sources.map((s) => ({ label: s.label, value: s.value }))} empty="No AI-assistant visits yet." />
          </Card>
          <Card title="Pages visitors from AI answers read" sub="Page views from people who arrived from an assistant">
            <BarList rows={a.landing} empty="No AI-assistant visits yet." />
          </Card>
        </div>
      </Group>
      <Group title="How to get cited more">
        <Card title="What helps" sub="General practice, not a promise of results">
          <ul className="list-disc space-y-1 pl-5 text-sm text-graytext">
            <li>Answer one clear question per page, in the first two sentences, in plain words.</li>
            <li>Keep facts checkable: prices, what&apos;s free, which boards and grades, who built it.</li>
            <li>Get mentioned where students ask: Reddit, Quora, school forums and YouTube descriptions.</li>
            <li>Keep the About and Marking accuracy pages current; assistants quote pages that look maintained.</li>
          </ul>
        </Card>
      </Group>
    </AdminShell>
  );
}
