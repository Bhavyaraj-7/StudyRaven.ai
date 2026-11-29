"use client";

import { useCallback, useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import PricingModal from "@/components/shared/PricingModal";
import { ReceiptPoints, type Receipt } from "@/components/mocks/QuestionReceipts";
import Button from "@/components/ui/Button";
import Celebrate from "@/components/ui/Celebrate";
import CountUp from "@/components/ui/CountUp";
import PenLoader from "@/components/ui/PenLoader";
import Reveal from "@/components/ui/Reveal";
import Stroke from "@/components/ui/Stroke";
import CrewSays from "@/components/crew/CrewSays";
import { crewLine } from "@/lib/crew";

interface Due {
  id: string;
  subject: string | null;
  question: string;
  hint: string | null;
  marks_lost: number;
  target: number;
  review_step: number;
  attempts: number;
}

interface Queue {
  due: Due[];
  won_back_marks: number;
  won_back_questions: number;
  mastered: number;
  daily_limit: number;
  is_pro: boolean;
}

interface Attempt {
  receipt: Receipt;
  won: boolean;
  first_win: boolean;
  marks_won_back: number;
  mastered: boolean;
  next: string;
  scheme: string | null;
  previous_answer: string | null;
}

const STEP = ["First retry", "Second look", "One week on", "Last check"];

export default function WinBackPage() {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [wonNow, setWonNow] = useState(0);
  const [party, setParty] = useState(false);
  const [pricing, setPricing] = useState(false);

  useEffect(() => {
    fetch("/api/winback")
      .then(async (r) => {
        if (!r.ok) return setUnavailable(true);
        setQueue(await r.json());
      })
      .catch(() => setUnavailable(true));
  }, []);

  const onWin = useCallback(
    (marks: number) => {
      if (marks <= 0) return;
      setWonNow((n) => n + marks);
      // Confetti for the very first marks someone ever wins back.
      if ((queue?.won_back_marks ?? 0) === 0) setParty(true);
    },
    [queue?.won_back_marks],
  );

  return (
    <AppLayout title="Win back marks">
      <Celebrate fire={party} />
      <p className="max-w-[64ch] text-graytext">
        Every mark you drop in a mock comes back here for another go: after 1 day, then 3, 7 and 21 days. Earn it each
        time and it&apos;s yours for good.
      </p>

      {unavailable && (
        <div className="mt-8 rounded-object border border-grayline p-6">
          <p className="font-semibold">Coming soon.</p>
          <p className="mt-1 text-sm text-graytext">Win back marks is being switched on. Your dropped marks are already saved.</p>
        </div>
      )}

      {!queue && !unavailable && (
        <div className="mt-8 space-y-3" aria-busy>
          {[0, 1].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-object bg-paper-2" />
          ))}
        </div>
      )}

      {queue && (
        <>
          <dl className="mt-8 grid grid-cols-3 gap-px overflow-hidden rounded-object border border-grayline bg-grayline">
            {[
              { label: "Marks won back", value: queue.won_back_marks + wonNow, big: true },
              { label: "Mastered", value: queue.mastered },
              { label: "Due today", value: queue.due.length },
            ].map((s) => (
              <div key={s.label} className="bg-paper p-4 sm:p-6">
                <dt className="text-sm text-graytext">{s.label}</dt>
                <dd className={s.big ? "mt-1 font-display text-h2 font-semibold tabular-nums text-examiner" : "mt-1 font-display text-h3 font-semibold tabular-nums"}>
                  <CountUp value={s.value} />
                </dd>
              </div>
            ))}
          </dl>
          {!queue.is_pro && (
            <p className="mt-3 text-sm text-graymute">
              Free plan: {queue.daily_limit} retries a day.{" "}
              <button type="button" onClick={() => setPricing(true)} className="font-medium text-accent underline-offset-4 hover:underline">
                Pro gives you more
              </button>
              .
            </p>
          )}

          {queue.due.length === 0 ? (
            <div className="mt-8 rounded-object border border-grayline p-6 sm:p-8">
              <CrewSays name="rook" pose="cheer" line={crewLine("rook", "empty", new Date().getDate())} />
              <p className="mt-4 text-lg font-semibold">Nothing to win back today.</p>
              <p className="mt-1 text-graytext">Take a mock. Any marks you drop will come back here tomorrow.</p>
              <div className="mt-6">
                <Button href="/mocks">Take a mock</Button>
              </div>
            </div>
          ) : (
            <ol className="mt-8 space-y-4">
              {queue.due.map((d, i) => (
                <li key={d.id}>
                  <Reveal delayMs={Math.min(i, 5) * 60}>
                    <RetryCard item={d} onWin={onWin} onLimit={() => setPricing(true)} />
                  </Reveal>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      <PricingModal open={pricing} onClose={() => setPricing(false)} />
    </AppLayout>
  );
}

function RetryCard({ item, onWin, onLimit }: { item: Due; onWin: (marks: number) => void; onLimit: () => void }) {
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Attempt | null>(null);
  const [error, setError] = useState<{ text: string; limit?: boolean } | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/winback/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, answer }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) return setError({ text: data.error ?? "That's today's retries used up.", limit: true });
      if (!res.ok) throw new Error(data.error === "setup_required" ? "Win back marks is being switched on. Try again soon." : data.error ?? "Couldn't mark that. Try again.");
      setResult(data);
      if (data.first_win) onWin(data.marks_won_back);
    } catch (e) {
      setError({ text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-object border border-grayline bg-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-graymute">
        {item.subject && <span className="rounded-pill bg-study-tint px-3 py-0.5 font-medium text-ink">{item.subject}</span>}
        <span>{STEP[Math.min(item.review_step, STEP.length - 1)]}</span>
        <span aria-hidden>·</span>
        <span>
          {item.target} {item.target === 1 ? "mark" : "marks"} to earn
        </span>
      </div>
      <p className="mt-3 font-medium">{item.question}</p>
      {item.hint && !result && <p className="mt-2 text-sm text-graytext">Last time: {item.hint}</p>}

      {!result ? (
        <div className="mt-4">
          <label className="block">
            <span className="sr-only">Your answer</span>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={4}
              placeholder="Answer it again, from memory."
              className="w-full resize-none rounded-input border-[1.5px] border-control-line bg-paper px-3 py-2 text-ink outline-none transition-colors focus:border-accent"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Button onClick={submit} loading={busy} disabledReason={!answer.trim() && !busy ? "Write your answer first" : undefined}>
              Mark it
            </Button>
            {busy && <PenLoader label="Marking against the mark scheme" />}
          </div>
        </div>
      ) : (
        <div className="mt-4 rise-in" role="status">
          {result.won ? (
            <p className="flex items-center gap-2 text-lg font-semibold">
              <span className="text-examiner">
                <Stroke variant="tick" play width={22} strokeWidth={3} />
              </span>
              {result.mastered
                ? "Mastered. That one's yours."
                : result.first_win
                  ? `+${result.marks_won_back} ${result.marks_won_back === 1 ? "mark" : "marks"} won back`
                  : "Still got it."}
            </p>
          ) : (
            <p className="text-lg font-semibold">
              {result.receipt.marks}/{result.receipt.max}. Not quite yet.
            </p>
          )}
          <p className="mt-1 text-sm text-graytext">
            {result.mastered ? "It won't come back again." : `It comes back ${result.next}${result.won ? " to make it stick" : ""}.`}
          </p>
          <ReceiptPoints r={result.receipt} label="Mark scheme points for this retry" />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer select-none font-medium text-accent underline-offset-4 hover:underline">
              Compare with the mark scheme
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-input bg-paper-2 p-3">
                <p className="text-xs font-semibold text-graymute">Last time</p>
                <p className="mt-1 whitespace-pre-wrap">{result.previous_answer || "(left blank)"}</p>
              </div>
              <div className="rounded-input bg-paper-2 p-3">
                <p className="text-xs font-semibold text-graymute">Today</p>
                <p className="mt-1 whitespace-pre-wrap">{answer}</p>
              </div>
              <div className="rounded-input bg-study-tint p-3">
                <p className="text-xs font-semibold text-graymute">Mark scheme</p>
                <p className="mt-1 whitespace-pre-wrap">{result.scheme || "(not provided)"}</p>
              </div>
            </div>
          </details>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error.text}
          {error.limit && (
            <button type="button" onClick={onLimit} className="ml-2 font-semibold underline underline-offset-4">
              See Pro
            </button>
          )}
        </div>
      )}
    </article>
  );
}
