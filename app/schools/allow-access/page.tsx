import type { Metadata } from "next";
import Link from "next/link";
import LogoMark from "@/components/brand/LogoMark";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "For school IT: allow StudyRavenAI sign-in — StudyRavenAI",
  description: "How a Google Workspace for Education admin can let students sign in to StudyRavenAI with their school Google account.",
};

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID;

export default function AllowAccessPage() {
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
      <article className="page-in mx-auto max-w-[720px] px-5 py-12 text-graytext">
        <p className="text-sm font-semibold text-accent">For school IT admins</p>
        <h1 className="mt-3 font-display text-h2 font-semibold text-ink">Let your students sign in to StudyRavenAI</h1>
        <p className="mt-4">
          Google blocks students under 18 from signing in to apps their school hasn&apos;t approved. If a student sees
          &ldquo;Your school account blocked this sign-in&rdquo;, an admin can allow StudyRavenAI in a few minutes. Students
          can also sign in with a personal email instead.
        </p>

        <h2 className="mt-10 text-title font-semibold text-ink">What StudyRavenAI asks Google for</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>Sign-in only: the student&apos;s name, email address and profile picture (openid, email, profile).</li>
          <li>No access to Gmail, Drive or Classroom at sign-in. Connecting Gmail or Classroom is a separate, optional step the student chooses later.</li>
        </ul>

        <h2 className="mt-10 text-title font-semibold text-ink">How to allow it (Google Workspace for Education)</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>Sign in to the Google Admin console as an administrator.</li>
          <li>
            Open the <strong className="text-ink">App access control</strong> settings (under Security, Access and data
            control, API controls). If students have already asked for access, StudyRavenAI is listed under apps to review.
          </li>
          <li>
            Add StudyRavenAI{CLIENT_ID ? " using this OAuth client ID:" : " by name, or ask us for its OAuth client ID."}
            {CLIENT_ID && <code className="mt-2 block break-all rounded-input bg-paper-2 p-3 text-sm text-ink">{CLIENT_ID}</code>}
          </li>
          <li>
            Choose the organisational unit for your students and set access to <strong className="text-ink">Limited</strong>{" "}
            (enough for sign-in) or <strong className="text-ink">Trusted</strong>.
          </li>
          <li>Save. Google reminds you that your school is responsible for parental consent before under-18s use third-party apps.</li>
        </ol>
        <p className="mt-4">
          Google&apos;s own step-by-step guide:{" "}
          <a
            href="https://support.google.com/a/answer/13288950"
            className="font-medium text-accent underline underline-offset-4"
            rel="noopener noreferrer"
            target="_blank"
          >
            Manage access to unconfigured third-party apps for users designated as under 18
          </a>
          .
        </p>

        <h2 className="mt-10 text-title font-semibold text-ink">Questions</h2>
        <p className="mt-3">
          Email{" "}
          <a href={`mailto:${SITE.contactEmail}?subject=${encodeURIComponent("School access")}`} className="font-medium text-ink underline underline-offset-4">
            {SITE.contactEmail}
          </a>
          . Read our{" "}
          <Link href="/privacy" className="font-medium text-ink underline underline-offset-4">
            privacy policy
          </Link>{" "}
          for what we store and how parents can manage it.
        </p>
      </article>
    </main>
  );
}
