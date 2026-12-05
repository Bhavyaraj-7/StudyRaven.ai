"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import Stroke from "@/components/ui/Stroke";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export interface Receipt {
  q: number;
  marks: number;
  max: number;
  hit: string[];
  missed: string[];
  why: string;
}

interface Props {
  receipts: Receipt[];
  questions: { q: number; text: string; marks: number }[];
  scheme: { q: number; answer: string }[];
  answers: Record<string, string>;
  mockTestId?: string | null;
}

/**
 * Question by question: the mark, every scheme point earned (examiner tick)
 * or missed (graphite), the reason, and a way to say "this looks wrong".
 */
export default function QuestionReceipts({ receipts, questions, scheme, answers, mockTestId }: Props) {
  return (
    <section aria-labelledby="receipts-title" className="mt-12">
      <h3 id="receipts-title" className="text-title font-semibold">
        Question by question
      </h3>
      <p className="mt-1 max-w-[64ch] text-sm text-graytext">
        Each answer is marked on its own against the mark scheme. Mark the same answer again and it gets the same mark.
      </p>
      <ol className="mt-6 space-y-3">
        {receipts.map((r, i) => (
          <li key={r.q}>
            <Reveal delayMs={Math.min(i, 6) * 50}>
              <ReceiptCard
                r={r}
                question={questions.find((x) => x.q === r.q)?.text ?? ""}
                scheme={scheme.find((x) => x.q === r.q)?.answer ?? ""}
                answer={answers[String(r.q)] ?? ""}
                mockTestId={mockTestId}
              />
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Scheme points earned (examiner tick) and missed (graphite), then why. */
export function ReceiptPoints({ r, label }: { r: Receipt; label?: string }) {
  return (
    <>
      {(r.hit.length > 0 || r.missed.length > 0) && (
        <ul className="mt-4 space-y-2 text-sm" aria-label={label ?? `Mark scheme points for question ${r.q}`}>
          {r.hit.map((p, i) => (
            <li key={`h${i}`} className="flex gap-2.5">
              <span className="mt-0.5 shrink-0 text-examiner">
                <Stroke variant="tick" width={14} strokeWidth={3} />
              </span>
              <span>
                <span className="sr-only">Earned: </span>
                {p}
              </span>
            </li>
          ))}
          {r.missed.map((p, i) => (
            <li key={`m${i}`} className="flex gap-2.5 text-graytext">
              <span aria-hidden className="w-3.5 shrink-0 text-center text-graymute">
                –
              </span>
              <span>
                <span className="sr-only">Missed: </span>
                {p}
              </span>
            </li>
          ))}
        </ul>
      )}

      {r.why && <p className="mt-3 text-sm text-graytext">{r.why}</p>}
    </>
  );
}

function ReceiptCard({ r, question, scheme, answer, mockTestId }: { r: Receipt; question: string; scheme: string; answer: string; mockTestId?: string | null }) {
  const full = r.marks >= r.max;
  return (
    <article className="rounded-object border border-grayline bg-paper p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-graymute">Question {r.q}</p>
          <p className="mt-1 line-clamp-3 font-medium">{question}</p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-pill px-3 py-1 font-display text-lg font-semibold tabular-nums",
            full ? "bg-accent text-on-accent" : "border border-control-line text-examiner",
          )}
        >
          {r.marks}/{r.max}
          <span className="sr-only"> marks</span>
        </span>
      </div>

      <ReceiptPoints r={r} />

      <details className="group mt-4 text-sm">
        <summary className="cursor-pointer select-none font-medium text-accent underline-offset-4 hover:underline">
          Your answer and the mark scheme
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-input bg-paper-2 p-3">
            <p className="text-xs font-semibold text-graymute">Your answer</p>
            <p className="mt-1 whitespace-pre-wrap">{answer || "(left blank)"}</p>
          </div>
          <div className="rounded-input bg-study-tint p-3">
            <p className="text-xs font-semibold text-graymute">Mark scheme</p>
            <p className="mt-1 whitespace-pre-wrap">{scheme || "(not provided)"}</p>
          </div>
        </div>
      </details>

      <FlagMark r={r} question={question} scheme={scheme} answer={answer} mockTestId={mockTestId} />
    </article>
  );
}

function FlagMark({ r, question, scheme, answer, mockTestId }: { r: Receipt; question: string; scheme: string; answer: string; mockTestId?: string | null }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/marks/flag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mock_test_id: mockTestId ?? null, q: r.q, question, scheme, answer, marks: r.marks, max: r.max, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Couldn't send that. Email ${SITE.contactEmail} instead.`);
      setState("sent");
    } catch (e) {
      setError((e as Error).message);
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <p role="status" className="mt-4 flex items-center gap-2 text-sm font-medium text-graytext">
        <span className="text-examiner">
          <Stroke variant="tick" play width={14} strokeWidth={3} />
        </span>
        Thanks. Someone will check this mark.
      </p>
    );
  }

  return (
    <div className="mt-4 border-t border-grayline pt-3">
      {!open ? (
        <Button variant="quiet" onClick={() => setOpen(true)}>
          This mark looks wrong
        </Button>
      ) : (
        <div className="rise-in">
          <label className="block text-sm">
            <span className="font-medium text-graytext">What looks wrong? (optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="For example: I gave the direction in my last sentence."
              className="mt-1.5 w-full resize-none rounded-input border-[1.5px] border-control-line bg-paper px-3 py-2 text-ink outline-none transition-colors focus:border-accent"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button onClick={send} loading={state === "sending"}>
              Flag this mark
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
