"use client";

import { useCallback, useEffect, useState } from "react";

interface Flag {
  id: string;
  question_no: number | null;
  question: string;
  scheme: string | null;
  answer: string | null;
  marks_awarded: number;
  max_marks: number;
  note: string | null;
  created_at: string;
}

export default function FlagQueue() {
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/accuracy/flags", { cache: "no-store" });
    const d = await res.json();
    if (!res.ok) return setError(d.error === "setup_required" ? "Run supabase/migrations/20261129_consistent_marking.sql first." : d.error);
    setFlags(d.flags);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function decide(id: string, status: "upheld" | "changed") {
    setBusy(id);
    const res = await fetch("/api/accuracy/flags", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    setBusy(null);
    if (!res.ok) return setError("Couldn't save that. Try again.");
    setFlags((f) => (f ?? []).filter((x) => x.id !== id));
  }

  if (error) return <p role="alert" className="mt-10 text-danger">{error}</p>;
  if (!flags) return <div className="mt-10 h-48 rounded-object bg-paper-2" aria-busy />;
  if (flags.length === 0) return <p className="mt-10 rounded-object border border-grayline p-8 text-graytext">No open flags.</p>;

  return (
    <ol className="mt-10 space-y-4">
      {flags.map((f) => (
        <li key={f.id} className="rounded-object border border-grayline p-5">
          <div className="flex items-start justify-between gap-4">
            <p className="font-medium">
              {f.question_no ? `Q${f.question_no}. ` : ""}
              {f.question}
            </p>
            <span className="shrink-0 font-semibold tabular-nums">
              {f.marks_awarded}/{f.max_marks}
            </span>
          </div>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-input bg-paper-2 p-3">
              <p className="text-xs font-semibold text-graymute">Answer</p>
              <p className="mt-1 whitespace-pre-wrap">{f.answer || "(blank)"}</p>
            </div>
            <div className="rounded-input bg-study-tint p-3">
              <p className="text-xs font-semibold text-graymute">Mark scheme</p>
              <p className="mt-1 whitespace-pre-wrap">{f.scheme || "(not given)"}</p>
            </div>
          </div>
          {f.note && <p className="mt-3 text-sm text-graytext">Student&apos;s note: {f.note}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy === f.id}
              onClick={() => decide(f.id, "upheld")}
              className="inline-flex h-10 items-center rounded-pill border-[1.5px] border-control-line px-4 text-sm font-semibold disabled:opacity-50"
            >
              The mark was right
            </button>
            <button
              type="button"
              disabled={busy === f.id}
              onClick={() => decide(f.id, "changed")}
              className="inline-flex h-10 items-center rounded-pill bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-50"
            >
              The student is right
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}
