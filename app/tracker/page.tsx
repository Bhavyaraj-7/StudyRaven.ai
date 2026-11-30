"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileCheck2, Trash2 } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import Segmented from "@/components/ui/Segmented";
import { supabaseBrowser } from "@/lib/supabase";
import { GRID_SERIES, SERIES, cleanPaper, coverage, nextToTry, percentOf, seriesLabel, summary, trend, type PastPaper } from "@/lib/papers";
import { cn } from "@/lib/utils";

const NOW_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 12 }, (_, i) => NOW_YEAR - i);
const GRID_YEARS = YEARS.slice(1, 7);
const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-3 py-2.5 text-ink outline-none transition-colors focus:border-accent";
const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);
const today = () => new Date().toISOString().slice(0, 10);

/** One blue, light to dark, by best score (single-hue sequential). */
function cellTone(best: number | null, done: boolean) {
  if (!done) return "bg-paper text-graymute";
  if (best === null) return "bg-accent/10 text-ink";
  if (best >= 0.8) return "bg-accent text-on-accent";
  if (best >= 0.6) return "bg-accent/60 text-on-accent";
  if (best >= 0.4) return "bg-accent/30 text-ink";
  return "bg-accent/15 text-ink";
}

/**
 * Paper tracker: the past papers a student sat on their own, marked by
 * themselves, logged here so they can see which years and series they've
 * covered and what to try next. Percentages only, never grades.
 */
export default function TrackerPage() {
  const [papers, setPapers] = useState<PastPaper[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(false);
  const [subject, setSubject] = useState("");
  const [form, setForm] = useState({ subject_name: "", year: String(NOW_YEAR - 1), series: "may_jun", paper: "", score: "", max_score: "", done_on: today() });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabaseBrowser();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) return;
    const [{ data: subs }, res] = await Promise.all([
      sb.from("subjects").select("name").eq("user_id", user.id),
      sb.from("past_papers").select("id, subject_name, year, series, paper, score, max_score, done_on").eq("user_id", user.id).order("done_on", { ascending: false }),
    ]);
    const names = (subs ?? []).map((s) => s.name as string);
    setSubjects(names);
    if (res.error) setMissing(true);
    const rows = ((res.data ?? []) as PastPaper[]).map((p) => ({ ...p, score: p.score === null ? null : Number(p.score), max_score: p.max_score === null ? null : Number(p.max_score) }));
    setPapers(rows);
    setSubject((cur) => cur || rows[0]?.subject_name || names[0] || "");
    setForm((f) => ({ ...f, subject_name: f.subject_name || names[0] || "" }));
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const allSubjects = useMemo(() => [...new Set([...subjects, ...papers.map((p) => p.subject_name)])], [subjects, papers]);
  const stats = summary(papers);
  const grid = subject ? coverage(papers, subject, GRID_YEARS) : [];
  const next = subject ? nextToTry(papers, subject) : null;
  const scores = subject ? trend(papers, subject) : [];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const r = cleanPaper(form);
    if (!r.ok) return setError(r.error);
    setSaving(true);
    const sb = supabaseBrowser();
    const {
      data: { user },
    } = await sb.auth.getUser();
    const { data, error: err } = await sb
      .from("past_papers")
      .insert({ ...r.paper, user_id: user?.id })
      .select("id")
      .single();
    setSaving(false);
    if (err) return setError("Couldn't save that paper. Try again in a moment.");
    setSavedId(data?.id ?? null);
    setForm((f) => ({ ...f, paper: "", score: "", max_score: "" }));
    setSubject(r.paper.subject_name);
    await load();
  }

  async function remove(id: string) {
    setPapers((ps) => ps.filter((p) => p.id !== id));
    await supabaseBrowser().from("past_papers").delete().eq("id", id);
  }

  return (
    <AppLayout title="Paper tracker">
      <p className="max-w-[62ch] text-graytext">
        Log every past paper you sit, with the mark you gave it from the mark scheme. See which years you&apos;ve covered and what to try
        next.
      </p>

      {missing && (
        <p className="mt-6 rounded-object border border-grayline bg-paper-2 p-4 text-sm text-graytext">
          The paper tracker isn&apos;t switched on yet. Your papers will appear here once it is.
        </p>
      )}

      <div className="mt-8 grid grid-cols-3 gap-3 sm:max-w-xl">
        {[
          ["Papers logged", String(stats.count)],
          ["Subjects", String(stats.subjects)],
          ["Average score", pct(stats.average)],
        ].map(([k, v], i) => (
          <div key={k} className="rise-in rounded-object border border-grayline bg-paper p-4" style={{ "--delay": `${i * 60}ms` } as React.CSSProperties}>
            <div className="text-sm text-graytext">{k}</div>
            <div className="mt-1 font-display text-h3 font-semibold tabular-nums">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        {/* Log a paper */}
        <form onSubmit={save} className="min-w-0 rounded-object border border-grayline bg-paper p-5" aria-labelledby="log-title">
          <h2 id="log-title" className="text-title font-semibold">
            Log a paper
          </h2>
          {allSubjects.length === 0 && loaded ? (
            <p className="mt-3 text-sm text-graytext">
              Add your subjects first.{" "}
              <Link href="/subjects" className="font-semibold text-accent underline-offset-4 hover:underline">
                Go to Subjects
              </Link>
            </p>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="col-span-2 text-sm font-medium">
                  Subject
                  <select className={INPUT} value={form.subject_name} onChange={(e) => setForm({ ...form, subject_name: e.target.value })}>
                    {allSubjects.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium">
                  Year
                  <select className={INPUT} value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })}>
                    {YEARS.map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium">
                  Paper
                  <input className={INPUT} value={form.paper} onChange={(e) => setForm({ ...form, paper: e.target.value })} placeholder="e.g. 42" inputMode="text" />
                </label>
              </div>
              <div className="mt-3">
                <Segmented label="Series" options={SERIES.map((s) => ({ value: s.value, label: s.label }))} value={form.series} onChange={(v) => setForm({ ...form, series: v })} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <label className="text-sm font-medium">
                  Your mark
                  <input className={INPUT} value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} inputMode="decimal" placeholder="54" />
                </label>
                <label className="text-sm font-medium">
                  Out of
                  <input className={INPUT} value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} inputMode="decimal" placeholder="80" />
                </label>
                <label className="text-sm font-medium">
                  Done on
                  <input type="date" className={INPUT} value={form.done_on} max={today()} onChange={(e) => setForm({ ...form, done_on: e.target.value })} />
                </label>
              </div>
              <p className="mt-2 text-xs text-graymute">Mark it yourself with the official mark scheme. Leave the mark empty if you haven&apos;t yet.</p>
              {error && (
                <p role="alert" className="mt-3 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
                  {error}
                </p>
              )}
              <div className="mt-4">
                <Button type="submit" loading={saving}>
                  <FileCheck2 className="h-4 w-4" aria-hidden /> Log paper
                </Button>
              </div>
            </>
          )}
        </form>

        {/* Coverage */}
        <section className="min-w-0 rounded-object border border-grayline bg-paper p-5" aria-labelledby="cover-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="cover-title" className="text-title font-semibold">
              Coverage
            </h2>
            {allSubjects.length > 1 && (
              <div className="max-w-full overflow-x-auto">
                <Segmented label="Show subject" options={allSubjects.map((s) => ({ value: s, label: s }))} value={subject} onChange={setSubject} />
              </div>
            )}
          </div>
          {subject ? (
            <>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[264px] border-separate border-spacing-1 text-sm">
                  <caption className="sr-only">Past papers logged for {subject}, by year and series. Best score shown.</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="w-12 text-left font-medium text-graytext">
                        Year
                      </th>
                      {GRID_SERIES.map((s) => (
                        <th key={s} scope="col" className="font-medium text-graytext">
                          {seriesLabel(s)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {grid.map((row, r) => (
                      <tr key={row.year}>
                        <th scope="row" className="text-left font-semibold tabular-nums">
                          {row.year}
                        </th>
                        {row.cells.map((c, i) => (
                          <td key={c.series} className="p-0">
                            <div
                              className={cn(
                                "pop-in grid h-11 place-items-center rounded-input border border-grayline font-semibold tabular-nums",
                                cellTone(c.best, c.papers.length > 0),
                              )}
                              style={{ "--delay": `${(r * 3 + i) * 25}ms` } as React.CSSProperties}
                              title={c.papers.map((p) => `Paper ${p.paper}: ${pct(percentOf(p))}`).join(", ") || "Not logged"}
                            >
                              {c.papers.length ? (c.best === null ? "Done" : pct(c.best)) : "–"}
                              <span className="sr-only">{c.papers.length ? ` ${c.papers.length} paper${c.papers.length > 1 ? "s" : ""}` : " not logged"}</span>
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-graymute">Darker blue means a higher best score in that series.</p>
              {next && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-object bg-study-tint p-4">
                  <div>
                    <div className="text-sm text-graytext">Next to try in {subject}</div>
                    <div className="font-semibold">
                      {seriesLabel(next.series)} {next.year}: not logged yet
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => setForm((f) => ({ ...f, subject_name: subject, year: String(next.year), series: next.series }))}
                  >
                    Log it when done <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              )}
              {scores.length > 1 && (
                <div className="mt-6">
                  <h3 className="text-sm font-semibold">Your scores in {subject}, in the order you sat them</h3>
                  <ol className="mt-3 flex h-28 items-end gap-1.5" aria-label={`Scores in ${subject}`}>
                    {scores.slice(-16).map((s, i) => (
                      <li key={i} className="group relative flex h-full max-w-[40px] flex-1 items-end" title={`${s.label}: ${pct(s.value)}`}>
                        <span className="grow-col block w-full rounded-t-[2px] bg-accent" style={{ height: `${Math.max(4, s.value * 100)}%`, animationDelay: `${i * 30}ms` }} />
                        <span className="sr-only">
                          {s.label}: {pct(s.value)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          ) : (
            <p className="mt-3 text-sm text-graytext">Your coverage grid appears once you add a subject.</p>
          )}
        </section>
      </div>

      {papers.length > 0 && (
        <section className="mt-8" aria-labelledby="recent-title">
          <h2 id="recent-title" className="text-title font-semibold">
            Logged papers
          </h2>
          <ul className="mt-3 divide-y divide-grayline rounded-object border border-grayline bg-paper">
            {papers.slice(0, 30).map((p) => (
              <li key={p.id} className={cn("flex items-center gap-4 px-4 py-3", p.id === savedId && "pop-in")}>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    {p.subject_name} · {seriesLabel(p.series)} {p.year} · Paper {p.paper}
                  </div>
                  <div className="text-sm text-graytext">
                    {new Date(`${p.done_on}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </div>
                </div>
                <div className="text-right font-display text-title font-semibold tabular-nums">
                  {percentOf(p) === null ? <span className="text-sm font-normal text-graymute">No mark</span> : pct(percentOf(p))}
                </div>
                <button
                  type="button"
                  onClick={() => remove(p.id)}
                  className="press grid h-9 w-9 place-items-center rounded-pill text-graymute hover:bg-paper-2 hover:text-danger"
                  aria-label={`Remove ${p.subject_name} ${seriesLabel(p.series)} ${p.year} paper ${p.paper}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppLayout>
  );
}
