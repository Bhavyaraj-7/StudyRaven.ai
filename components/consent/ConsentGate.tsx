"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, MailCheck, RefreshCw, Send } from "lucide-react";
import LogoMark from "@/components/brand/LogoMark";
import CrewSays from "@/components/crew/CrewSays";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { COLLECTS, NEVER, consentOk, type ConsentStatus } from "@/lib/consent-copy";
import type { Pose } from "@/components/crew/types";

type Consent = { parent_email: string | null; parent_name: string | null; status: ConsentStatus; requested_at: string; responded_at: string | null } | null;
type State = { required: boolean; consent: Consent; mayDeclareAdult: boolean; onboarded: boolean; hasName: boolean };

const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-4 py-3 text-ink outline-none transition-colors focus:border-accent";
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "");

/**
 * /consent: shown to a student before they can use the app, while
 * FLAG_PARENTAL_CONSENT is on, until a parent or guardian agrees (or a
 * Grade 12 student records they're 18 or over). Checks again every 15
 * seconds, so it unlocks on its own once the parent answers.
 */
export default function ConsentGate() {
  const router = useRouter();
  const [state, setState] = useState<State | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [studentName, setStudentName] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<"send" | "adult" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [adultTick, setAdultTick] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/consent", { cache: "no-store" }).catch(() => null);
    if (r?.status === 401) return router.push("/login?redirect=/consent");
    const data = r?.ok ? ((await r.json().catch(() => null)) as State | null) : null;
    if (!data) return setError("We couldn't check right now. This page will try again in a few seconds.");
    setError(null);
    setState(data);
    if (data.consent?.parent_email) setEmail((e) => e || data.consent!.parent_email!);
  }, [router]);

  useEffect(() => {
    load();
    const id = setInterval(load, 15_000);
    return () => clearInterval(id);
  }, [load]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy("send");
    setError(null);
    setNotice(null);
    const r = await fetch("/api/consent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name, studentName }) });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setError(data.error ?? "Couldn't send that. Try again.");
    setEditing(false);
    setNotice(`Sent to ${email.trim().toLowerCase()}. Ask them to check their inbox (and spam).`);
    load();
  }

  async function declareAdult() {
    setBusy("adult");
    setError(null);
    const r = await fetch("/api/consent/adult", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: adultTick }) });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setError(data.error ?? "Couldn't save that. Try again.");
    load();
  }

  async function logOut() {
    await supabaseBrowser().auth.signOut();
    router.push("/");
  }

  const c = state?.consent ?? null;
  const ok = consentOk(c?.status);
  const next = state?.onboarded ? "/dashboard" : "/onboarding";
  const showForm = !ok && (editing || !c || c.status === "declined" || c.status === "withdrawn" || (c.status === "pending" && !c.parent_email));

  let rook: { pose: Pose; line: string } = { pose: "wave", line: "Before we start, a parent or guardian needs to say yes. It takes them a minute." };
  if (ok) rook = { pose: "cheer", line: "You're all set. Let's go!" };
  else if (c?.status === "pending") rook = { pose: "think", line: "Waiting for their answer. This page updates by itself." };
  else if (c?.status === "declined" || c?.status === "withdrawn") rook = { pose: "oops", line: "They said no for now. You can ask someone else." };

  return (
    <main className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="flex items-center justify-between border-b border-grayline px-5 py-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2 text-[19px] font-semibold tracking-tight">
          <LogoMark size={32} />
          <span>
            StudyRaven<span className="text-graymute">AI</span>
          </span>
        </Link>
        <button type="button" onClick={logOut} className="text-sm font-medium text-graytext hover:text-ink">
          Log out
        </button>
      </header>

      <div className="page-in mx-auto w-full max-w-xl flex-1 px-5 py-10 sm:px-8">
        {!state ? (
          <p aria-live="polite" className="text-graytext">
            {error ?? "Checking…"}
          </p>
        ) : !state.required && !ok ? (
          <div>
            <h1 className="text-h3 font-semibold">No permission needed right now</h1>
            <p className="mt-3 text-graytext">You can use StudyRavenAI straight away.</p>
            <div className="mt-6">
              <Button href={next}>Continue</Button>
            </div>
          </div>
        ) : (
          <>
            <CrewSays key={rook.line} name="rook" pose={rook.pose} line={rook.line} size={80} className="rise-in" />
            <h1 className="mt-6 text-h3 font-semibold md:text-h2">{ok ? "Permission recorded" : "A parent's permission"}</h1>

            {ok ? (
              <div className="mt-4">
                <p className="flex items-start gap-2 text-graytext">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
                  {c?.status === "adult"
                    ? `You confirmed you're 18 or over on ${fmt(c.responded_at)}.`
                    : `${c?.parent_name ?? "Your parent"} agreed on ${fmt(c?.responded_at ?? null)}.`}
                </p>
                <div className="mt-6">
                  <Button href={next}>{state.onboarded ? "Go to your dashboard" : "Set up your account"}</Button>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-3 text-graytext">
                  You&apos;re under 18, so Indian law asks us to get a parent&apos;s or guardian&apos;s permission before we keep anything about you. We&apos;ll email them a link; they read what we keep and decide.
                </p>

                {c?.status === "pending" && c.parent_email && !editing && (
                  <div className="mt-6 rounded-object border border-grayline bg-paper p-5">
                    <p className="flex items-start gap-2 font-medium">
                      <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
                      Waiting for {c.parent_email}
                    </p>
                    <p className="mt-1 text-sm text-graytext">Sent {fmt(c.requested_at)}. This page unlocks by itself once they agree.</p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button variant="secondary" onClick={() => send()} loading={busy === "send"}>
                        <RefreshCw className="h-4 w-4" aria-hidden /> Send it again
                      </Button>
                      <Button variant="quiet" onClick={() => setEditing(true)}>
                        Use a different email
                      </Button>
                    </div>
                  </div>
                )}

                {(c?.status === "declined" || c?.status === "withdrawn") && !editing && (
                  <p className="mt-6 rounded-object border border-grayline bg-paper-2 p-4 text-sm">
                    {c.status === "declined" ? "Your parent or guardian said no." : "Your parent or guardian withdrew their permission."} Talk to them, or ask
                    another parent or guardian below.
                  </p>
                )}

                {showForm && (
                  <form onSubmit={send} className="mt-6 space-y-4" noValidate>
                    {!state.hasName && (
                      <label className="block text-sm font-medium">
                        Your first name
                        <input className={INPUT} value={studentName} onChange={(e) => setStudentName(e.target.value)} autoComplete="given-name" maxLength={60} />
                        <span className="mt-1 block text-xs font-normal text-graymute">So your parent knows the email is from you.</span>
                      </label>
                    )}
                    <label className="block text-sm font-medium">
                      Parent&apos;s or guardian&apos;s email
                      <input type="email" className={INPUT} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" placeholder="parent@example.com" required />
                    </label>
                    <label className="block text-sm font-medium">
                      Their name <span className="font-normal text-graymute">(optional)</span>
                      <input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Priya Sharma" />
                    </label>
                    <Button type="submit" loading={busy === "send"}>
                      <Send className="h-4 w-4" aria-hidden /> Email them the request
                    </Button>
                  </form>
                )}

                {notice && (
                  <p aria-live="polite" className="mt-4 text-sm font-medium text-accent">
                    {notice}
                  </p>
                )}
                {error && (
                  <p role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
                    {error}
                  </p>
                )}

                <details className="mt-8 rounded-object border border-grayline p-4 text-sm">
                  <summary className="cursor-pointer font-semibold">What your parent will see</summary>
                  <p className="mt-3 font-medium">What we keep</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-graytext">
                    {COLLECTS.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <p className="mt-3 font-medium">Never</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-graytext">
                    {NEVER.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </details>

                {state.mayDeclareAdult && (
                  <details className="mt-4 rounded-object border border-grayline p-4 text-sm">
                    <summary className="cursor-pointer font-semibold">I&apos;m 18 or over</summary>
                    <label className="mt-3 flex items-start gap-3">
                      <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent))]" checked={adultTick} onChange={(e) => setAdultTick(e.target.checked)} />
                      <span>I confirm I am 18 or older. Giving a false age breaks our Terms.</span>
                    </label>
                    <div className="mt-3">
                      <Button variant="secondary" onClick={declareAdult} loading={busy === "adult"}>
                        Confirm and continue
                      </Button>
                    </div>
                  </details>
                )}

                <p className="mt-8 text-sm text-graytext">
                  Questions?{" "}
                  <Link href="/contact" className="font-semibold text-accent underline-offset-4 hover:underline">
                    Contact us
                  </Link>{" "}
                  · Want your account gone instead?{" "}
                  <Link href="/settings#account" className="font-semibold text-accent underline-offset-4 hover:underline">
                    Delete it in Settings
                  </Link>
                </p>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
