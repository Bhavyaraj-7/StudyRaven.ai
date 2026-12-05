"use client";

import { useCallback, useEffect, useState } from "react";

interface Paper {
  id: string;
  subject_key: string;
  subject_label: string;
  title: string;
  max_marks: number;
  scripts: number;
  answers: number;
  ai: number;
  teacher: number;
}
interface Run {
  id: string;
  subject_label: string;
  scripts: number;
  question_within_1: number;
  grade_within_1: number | null;
  passed: boolean;
  published: boolean;
  created_at: string;
}

const PAPER_EXAMPLE = JSON.stringify(
  {
    subject_label: "Physics (0625-style)",
    title: "Forces and energy, set 1",
    grade_boundaries: [
      { grade: "A*", min: 34 },
      { grade: "A", min: 28 },
      { grade: "B", min: 22 },
      { grade: "C", min: 16 },
    ],
    questions: [
      {
        number: 1,
        question_text: "State Newton's second law of motion.",
        max_marks: 2,
        mark_points: [
          { id: "M1", text: "Resultant force is proportional to (mass ×) acceleration / F = ma", marks: 1 },
          { id: "M2", text: "Acceleration is in the direction of the resultant force", marks: 1 },
        ],
      },
    ],
  },
  null,
  2,
);

const SCRIPTS_EXAMPLE = (paperId: string) =>
  JSON.stringify(
    {
      paper_id: paperId || "<paper id>",
      scripts: [{ label: "S-001", consent_confirmed: true, answers: { "1": "F = ma, and the acceleration is the same way as the force." } }],
    },
    null,
    2,
  );

const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
const BTN = "inline-flex h-10 items-center whitespace-nowrap rounded-pill bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-50";
const BTN2 = "inline-flex h-10 items-center whitespace-nowrap rounded-pill border-[1.5px] border-control-line px-4 text-sm font-semibold disabled:opacity-50";
const AREA = "mt-2 h-56 w-full rounded-input border-[1.5px] border-control-line bg-paper p-3 font-mono text-xs outline-none focus:border-accent";

export default function AccuracyAdmin() {
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [paperJson, setPaperJson] = useState("");
  const [scriptsJson, setScriptsJson] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const [p, r] = await Promise.all([fetch("/api/accuracy/papers").then((x) => x.json()), fetch("/api/accuracy/runs").then((x) => x.json())]);
    if (p.error) return setMsg({ ok: false, text: "Run supabase/migrations/20261128_marking_accuracy.sql first." });
    setPapers(p.papers);
    setRuns(r.runs ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function call(key: string, url: string, method: string, body: unknown, done: (d: Record<string, unknown>) => string) {
    setBusy(key);
    setMsg(null);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Something went wrong.");
      setMsg({ ok: true, text: done(d) });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  function parse(text: string): unknown | null {
    try {
      return JSON.parse(text);
    } catch {
      setMsg({ ok: false, text: "That isn't valid JSON." });
      return null;
    }
  }

  async function aiMarkAll(p: Paper) {
    setBusy(`ai-${p.id}`);
    setMsg(null);
    let total = 0;
    try {
      for (let i = 0; i < 60; i++) {
        const res = await fetch("/api/accuracy/ai-mark", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paper_id: p.id }) });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error ?? "AI marking failed.");
        total += d.marked;
        if (d.remaining === 0 || d.marked === 0) {
          setMsg({ ok: d.failed === 0, text: `AI marked ${total} answers.${d.failed ? ` ${d.failed} failed; try again.` : ""}` });
          break;
        }
      }
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(null);
      load();
    }
  }

  const subjects = [...new Map((papers ?? []).map((p) => [p.subject_key, p.subject_label])).entries()];

  return (
    <div className="mt-10 space-y-14">
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "rounded-input bg-study-tint p-3 text-sm" : "rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger"}>
          {msg.text}
        </p>
      )}

      <section aria-labelledby="papers">
        <h2 id="papers" className="text-title font-semibold">
          Papers
        </h2>
        {!papers ? (
          <div className="mt-4 h-24 rounded-object bg-paper-2" aria-busy />
        ) : papers.length === 0 ? (
          <p className="mt-2 text-graytext">No papers yet. Add one below.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-object border border-grayline">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper-2 text-graytext">
                <tr>
                  {["Paper", "Scripts", "AI marked", "Teacher marked", ""].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {papers.map((p) => (
                  <tr key={p.id} className="border-t border-grayline">
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.title}</div>
                      <div className="text-graymute">
                        {p.subject_label} · {p.max_marks} marks · <span className="font-mono text-xs">{p.id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{p.scripts}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {p.ai}/{p.answers}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {p.teacher}/{p.answers}
                    </td>
                    <td className="px-4 py-3">
                      <button type="button" className={BTN2} disabled={!!busy || p.ai >= p.answers} onClick={() => aiMarkAll(p)}>
                        {busy === `ai-${p.id}` ? "Marking…" : "AI-mark the rest"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="add-paper">
        <h2 id="add-paper" className="text-title font-semibold">
          Add a paper
        </h2>
        <p className="mt-1 text-sm text-graytext">Written by the team in the board&apos;s style, never copied from a past paper. Marking points in your own words.</p>
        <textarea aria-label="Paper JSON" value={paperJson} onChange={(e) => setPaperJson(e.target.value)} className={AREA} />
        <div className="mt-3 flex gap-3">
          <button type="button" className={BTN2} onClick={() => setPaperJson(PAPER_EXAMPLE)}>
            Insert example
          </button>
          <button
            type="button"
            className={BTN}
            disabled={!!busy || !paperJson.trim()}
            onClick={() => {
              const body = parse(paperJson);
              if (body) call("paper", "/api/accuracy/papers", "POST", body, (d) => `Saved a paper with ${d.questions} questions.`).then(() => setPaperJson(""));
            }}
          >
            Save paper
          </button>
        </div>
      </section>

      <section aria-labelledby="add-scripts">
        <h2 id="add-scripts" className="text-title font-semibold">
          Add scripts
        </h2>
        <p className="mt-1 text-sm text-graytext">
          Anonymous codes only (like S-014). Every script needs written student and parent consent held by the team.
        </p>
        <textarea aria-label="Scripts JSON" value={scriptsJson} onChange={(e) => setScriptsJson(e.target.value)} className={AREA} />
        <div className="mt-3 flex gap-3">
          <button type="button" className={BTN2} onClick={() => setScriptsJson(SCRIPTS_EXAMPLE(papers?.[0]?.id ?? ""))}>
            Insert example
          </button>
          <button
            type="button"
            className={BTN}
            disabled={!!busy || !scriptsJson.trim()}
            onClick={() => {
              const body = parse(scriptsJson);
              if (body) call("scripts", "/api/accuracy/scripts", "POST", body, (d) => `Saved ${d.scripts} scripts (${d.answers} answers).`).then(() => setScriptsJson(""));
            }}
          >
            Save scripts
          </button>
        </div>
      </section>

      <section aria-labelledby="runs">
        <h2 id="runs" className="text-title font-semibold">
          Runs
        </h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {subjects.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={BTN2}
              disabled={!!busy}
              onClick={() =>
                call(`run-${key}`, "/api/accuracy/runs", "POST", { subject_key: key }, (d) => {
                  const reasons = (d.reasons as string[]) ?? [];
                  return reasons.length ? `Saved. Not passing yet: ${reasons.join(" ")}` : "Saved. It passes the bar.";
                })
              }
            >
              Compute {label}
            </button>
          ))}
        </div>
        {runs.length > 0 && (
          <ul className="mt-4 divide-y divide-grayline rounded-object border border-grayline">
            {runs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-sm">
                <div>
                  <span className="font-medium">{r.subject_label}</span>{" "}
                  <span className="text-graymute">
                    {new Date(r.created_at).toLocaleString("en-IN")} · {r.scripts} scripts · {pct(r.question_within_1)} within ±1 · grades {pct(r.grade_within_1)} ·{" "}
                    {r.passed ? "passes" : "below the bar"}
                  </span>
                </div>
                <button
                  type="button"
                  className={r.published ? BTN2 : BTN}
                  disabled={!!busy}
                  onClick={() => call(`pub-${r.id}`, "/api/accuracy/runs", "PATCH", { id: r.id, published: !r.published }, () => (r.published ? "Unpublished." : "Published to /accuracy."))}
                >
                  {r.published ? "Unpublish" : "Publish"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-sm text-graytext">
        Flagged marks from students are at{" "}
        <a href="/review/flags" className="font-medium text-accent underline underline-offset-4">
          /review/flags
        </a>
        .
      </p>
    </div>
  );
}
