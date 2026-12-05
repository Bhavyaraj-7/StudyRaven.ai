import type { Metadata } from "next";
import Link from "next/link";
import LogoMark from "@/components/brand/LogoMark";
import ConsentDecision from "@/components/consent/ConsentDecision";
import { supabaseAdmin } from "@/lib/supabase-server";
import { firstNameOf, linkSecret } from "@/lib/parents";
import { COLLECTS, NEVER, USES, verifyConsent, type ConsentStatus } from "@/lib/consent";
import { SITE } from "@/lib/site";

// Always the current answer: a cached read would show a stale choice.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Permission for StudyRavenAI", robots: { index: false, follow: false } };

async function load(token: string): Promise<{ student: string; status: ConsentStatus } | null> {
  const secret = linkSecret();
  const id = token && secret ? verifyConsent(token, secret) : null;
  if (!id) return null;
  const admin = supabaseAdmin();
  const { data: row } = await admin.from("parental_consents").select("student_id, status").eq("id", id).maybeSingle();
  if (!row) return null;
  const { data: profile } = await admin.from("profiles").select("name").eq("id", row.student_id).maybeSingle();
  return { student: firstNameOf(profile?.name), status: row.status as ConsentStatus };
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="mt-6">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-graytext">
        {items.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </section>
  );
}

/** Where a parent reads what we keep and agrees, declines or withdraws. */
export default async function ConsentParentPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = searchParams.token ?? "";
  const data = await load(token).catch(() => null);

  return (
    <main className="min-h-screen bg-paper text-ink">
      <header className="border-b border-grayline">
        <div className="mx-auto flex h-16 max-w-[720px] items-center px-5">
          <Link href="/" className="flex items-center gap-2 text-[18px] font-semibold tracking-tight">
            <LogoMark size={30} />
            <span>
              StudyRaven<span className="text-graymute">AI</span>
            </span>
          </Link>
        </div>
      </header>
      <div className="page-in mx-auto max-w-[720px] px-5 py-10">
        {!data ? (
          <>
            <h1 className="text-h3 font-semibold">This link isn&apos;t valid</h1>
            <p className="mt-3 text-graytext">It may have been mistyped or replaced by a newer email. Ask your child to send the request again.</p>
          </>
        ) : (
          <>
            <h1 className="text-h3 font-semibold md:text-h2">{data.student} would like to use StudyRavenAI</h1>
            <p className="mt-3 text-graytext">
              StudyRavenAI is a study app for IGCSE and IB students: marked mock tests, revision tools and study plans. Because {data.student} is
              under 18, we need a parent&apos;s or legal guardian&apos;s permission before we keep anything about them.
            </p>
            <List title="What we keep" items={COLLECTS} />
            <List title="Why" items={USES} />
            <List title="Never" items={NEVER} />
            <section className="mt-6">
              <h2 className="font-semibold">Your rights</h2>
              <p className="mt-2 text-graytext">
                You can withdraw permission at any time from this page; {data.student} then can&apos;t use the app. You can ask to see or delete
                their data by emailing{" "}
                <a href={`mailto:${SITE.contactEmail}`} className="font-medium text-ink underline underline-offset-4">
                  {SITE.contactEmail}
                </a>
                . Full details are in our{" "}
                <Link href="/privacy" className="font-medium text-ink underline underline-offset-4">
                  privacy policy
                </Link>
                .
              </p>
            </section>
            <ConsentDecision token={token} student={data.student} initial={data.status} />
          </>
        )}
      </div>
    </main>
  );
}
