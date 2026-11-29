import type { Metadata } from "next";
import AdminShell, { Group } from "@/components/admin/AdminShell";
import { BarList, Card, StatTile } from "@/components/admin/Charts";
import LinkBuilder from "@/components/admin/LinkBuilder";
import { adminReport } from "@/lib/analytics/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Marketing — Admin", robots: { index: false, follow: false } };

export default async function AdminMarketing({ searchParams }: { searchParams: { days?: string } }) {
  const r = await adminReport(searchParams.days);
  const m = r.marketing;
  const tagged = m.campaigns.reduce((n, c) => n + c.signups, 0);
  return (
    <AdminShell
      current="marketing"
      days={r.days}
      title="Marketing"
      intro="How students found us. Each new student is credited to where they first came from: a search, an AI answer, a post, a shared link or a campaign."
      openFlags={r.health.openFlags}
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="New students" value={r.kpis.newStudents} delta={r.kpis.newStudentsDelta} />
        <StatTile label="Channels bringing sign-ups" value={m.groupsBySignup.filter((g) => g.value > 0).length} />
        <StatTile label="From tagged campaigns" value={tagged} />
        <StatTile label="Sources that led to Pro" value={m.sources.filter((s) => s.pro > 0).length} />
      </div>
      <Group title="Channels">
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Sign-ups by channel" sub="Credited to the first visit">
            <BarList rows={m.groupsBySignup.map((g) => ({ label: g.group, value: g.value }))} empty="No sign-ups in this period." />
          </Card>
          <Card title="Visits by channel">
            <BarList rows={m.groupsByVisit.map((g) => ({ label: g.group, value: g.value }))} empty="No visits recorded yet." />
          </Card>
          <Card title="Top sources" sub="Sign-ups, and how many went Pro">
            <BarList rows={m.sources.slice(0, 8).map((s) => ({ label: s.label, value: s.signups, note: s.pro ? `${s.pro} Pro` : undefined }))} empty="No sign-ups in this period." />
          </Card>
        </div>
      </Group>
      <Group title="Campaigns">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Sign-ups by campaign" sub="Links tagged with utm_campaign">
            <BarList rows={m.campaigns.map((c) => ({ label: c.campaign, value: c.signups, note: c.pro ? `${c.pro} Pro` : undefined }))} empty="No tagged campaigns yet. Make a link on the right and share it." />
          </Card>
          <Card title="Make a tracked link" sub="For a WhatsApp group, an Instagram bio, a YouTube description or a school poster">
            <LinkBuilder />
          </Card>
        </div>
      </Group>
    </AdminShell>
  );
}
