"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import Button from "@/components/ui/Button";
import type { ConsentStatus } from "@/lib/consent-copy";

const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-4 py-3 text-ink outline-none transition-colors focus:border-accent";

/** The parent's answer: sign with their name, or decline; later, withdraw. */
export default function ConsentDecision({ token, student, initial }: { token: string; student: string; initial: ConsentStatus }) {
  const [status, setStatus] = useState<ConsentStatus>(initial);
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function answer(action: "agree" | "decline" | "withdraw") {
    setBusy(action);
    setError(null);
    const r = await fetch("/api/consent/respond", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action, name, confirm }),
    });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setError(data.error ?? "Couldn't save your answer. Try again.");
    setStatus(data.status);
  }

  if (status === "granted" || status === "adult") {
    return (
      <section className="mt-8 rounded-object border border-grayline bg-study-tint p-5" aria-live="polite">
        <p className="flex items-start gap-2 font-semibold">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
          {status === "adult" ? `${student} confirmed they are 18 or over.` : `Thank you. ${student} can now use StudyRavenAI.`}
        </p>
        {status === "granted" && (
          <>
            <p className="mt-2 text-sm text-graytext">Changed your mind? Withdrawing stops {student} using the app straight away.</p>
            <div className="mt-4">
              <Button variant="secondary" onClick={() => answer("withdraw")} loading={busy === "withdraw"}>
                Withdraw permission
              </Button>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="mt-8 rounded-object border border-grayline p-5" aria-labelledby="decide">
      <h2 id="decide" className="text-title font-semibold">
        {status === "declined" ? "You said no" : status === "withdrawn" ? "You withdrew permission" : "Your decision"}
      </h2>
      {status !== "pending" && <p className="mt-1 text-sm text-graytext">{student} can&apos;t use the app. You can still agree below.</p>}
      <label className="mt-4 block text-sm font-medium">
        Your full name
        <input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
      </label>
      <label className="mt-4 flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent))]" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
        <span>
          I am {student}&apos;s parent or legal guardian, and I agree to StudyRavenAI keeping and using their data as described above.
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={() => answer("agree")} loading={busy === "agree"}>
          I agree
        </Button>
        {status === "pending" && (
          <Button variant="secondary" onClick={() => answer("decline")} loading={busy === "decline"}>
            No, thank you
          </Button>
        )}
      </div>
    </section>
  );
}
