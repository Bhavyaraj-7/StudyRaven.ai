import type { Metadata } from "next";
import Link from "next/link";
import ParentDecision from "@/components/parents/ParentDecision";
import { supabaseAdmin } from "@/lib/supabase-server";
import { firstNameOf, linkSecret, verifyLink, type ParentStatus } from "@/lib/parents";
import { SITE } from "@/lib/site";
import LogoMark from "@/components/brand/LogoMark";

// Always read the parent's current answer: Next would otherwise cache the
// database fetch and show a stale choice.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Weekly study summary — StudyRavenAI", robots: { index: false, follow: false } };

async function load(token: string): Promise<{ student: string; status: ParentStatus } | null> {
  const secret = linkSecret();
  const id = token && secret ? verifyLink(token, secret) : null;
  if (!id) return null;
  const admin = supabaseAdmin();
  const { data: link } = await admin.from("parent_links").select("student_id, status").eq("id", id).maybeSingle();
  if (!link) return null;
  const { data: profile } = await admin.from("profiles").select("name").eq("id", link.student_id).maybeSingle();
  return { student: firstNameOf(profile?.name), status: link.status as ParentStatus };
}

const GETS = ["Mock tests taken and the average score", "Tasks due that week and how many are done", "Their daily drill streak", "Days until the next exam"];
const NEVER = ["Their answers, essays or notes", "Their chats with the AI", "Comparisons with other students"];

export default async function ParentPage({ searchParams }: { searchParams: { token?: string } }) {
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

      <div className="page-in mx-auto max-w-[720px] px-5 py-12 md:py-16">
        {!data ? (
          <>
            <h1 className="font-display text-h2 font-semibold">This link isn&apos;t valid any more.</h1>
            <p className="mt-4 text-graytext">
              The student may have removed it. If you think that&apos;s a mistake, email{" "}
              <a href={`mailto:${SITE.contactEmail}`} className="font-medium text-ink underline underline-offset-4">
                {SITE.contactEmail}
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-accent">For parents and guardians</p>
            <h1 className="mt-3 font-display text-h2 font-semibold">
              {data.student} would like to share a weekly study summary with you.
            </h1>
            <p className="mt-4 max-w-[60ch] text-graytext">
              StudyRavenAI is an exam-practice app. Once a week we&apos;d email you a few numbers from {data.student}&apos;s
              account. No ads, and you can stop with one click.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <div className="rounded-object border border-grayline p-6">
                <h2 className="font-semibold">You&apos;d see</h2>
                <ul className="mt-3 space-y-2 text-sm text-graytext">
                  {GETS.map((g) => (
                    <li key={g} className="flex gap-2">
                      <span aria-hidden className="text-accent">
                        ✓
                      </span>
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-object border border-grayline p-6">
                <h2 className="font-semibold">You&apos;d never see</h2>
                <ul className="mt-3 space-y-2 text-sm text-graytext">
                  {NEVER.map((g) => (
                    <li key={g} className="flex gap-2">
                      <span aria-hidden className="text-graymute">
                        –
                      </span>
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <ParentDecision token={token} student={data.student} initial={data.status} />

            <p className="mt-10 text-sm text-graytext">
              We keep your email address only to send this summary, and delete it if {data.student} removes you. Read
              the{" "}
              <Link href="/privacy" className="font-medium text-ink underline underline-offset-4">
                privacy policy
              </Link>{" "}
              or email{" "}
              <a href={`mailto:${SITE.contactEmail}`} className="font-medium text-ink underline underline-offset-4">
                {SITE.contactEmail}
              </a>
              .
            </p>
          </>
        )}
      </div>
    </main>
  );
}
