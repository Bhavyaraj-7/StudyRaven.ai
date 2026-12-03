"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Timer, Trash2 } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { activityByDay, currentStreak, heatmap, hoursAndMinutes, istDay, minutesBySubject, weekStart, type Session } from "@/lib/study-log";
import { cn } from "@/lib/utils";

const WEEKS = 12;
const QUICK = [15, 30, 45, 60, 90];
const TONE = ["bg-paper-2", "bg-accent/20", "bg-accent/45", "bg-accent/70", "bg-accent"];
const INPUT =
  "mt-1.5 w-full rounded-input border-[1.5px] border-control-line bg-paper px-3 py-2.5 text-ink outline-none transition-colors focus:border-accent";
const DAYS = ["Mon", "", "Wed", "", "Fri", "", "Sun"];
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

type Row = Session & { id: string };

/**
 * Study log: twelve weeks of real activity in one picture. Finished Focus
 * sessions and time the student adds count as minutes; mocks, drills and
 * logged past papers count as things done. Nothing is estimated.
 */
export default function StudyLogPage() {
  const [sessions, setSessions] = useState<Row[]>([]);
  const [mocks, setMocks] = useState<string[]>([]);
  const [drills, setDrills] = useState<string[]>([]);
  const [papers, setPapers] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [missing, setMissing] = useState(false);
  const [form, setForm] = useState({ subject: "", minutes: 30, day: istDay(new Date()) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabaseBrowser();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) return;
    const since = new Date(Date.now() - (WEEKS * 7 + 1) * 86_400_000).toISOString();
    const [s, m, d, p, subs] = await Promise.all([
      sb.from("study_sessions").select("id, minutes, subject_name, kind, ended_at").eq("user_id", user.id).gte("ended_at", since).order("ended_at", { ascending: false }),
      sb.from("mock_tests").select("taken_at").eq("user_id", user.id).gte("taken_at", since),
      sb.from("drills").select("drill_date").eq("user_id", user.id).gte("drill_date", since.slice(0, 10)),
      sb.from("past_papers").select("done_on").eq("user_id", user.id).gte("done_on", since.slice(0, 10)),
      sb.from("subjects").select("name").eq("user_id", user.id),
    ]);
    if (s.error) setMissing(true);
    setSessions((s.data ?? []) as Row[]);
    setMocks((m.data ?? []).map((r) => r.taken_at as string));
    setDrills((d.data ?? []).map((r) => r.drill_date as string));
    setPapers((p.data ?? []).map((r) => r.done_on as string));
    setSubjects((subs.data ?? []).map((r) => r.name as string));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const map = useMemo(() => activityByDay({ sessions, mocks, drills, papers }), [sessions, mocks, drills, papers]);
  const cols = useMemo(() => heatmap(map, WEEKS), [map]);
  const week = weekStart();
  const thisWeek = sessions.filter((s) => istDay(s.ended_at) >= week).reduce((n, s) => n + s.minutes, 0);
  const total = sessions.reduce((n, s) => n + s.minutes, 0);
  const daysStudied = [...map.values()].filter((a) => a.items > 0).length;
  const bySubject = minutesBySubject(sessions, week);
  const maxSubject = Math.max(1, ...bySubject.map((b) => b.value));
  const sel = selected ? cols.flat().find((c) => c.day === selected) : null;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const minutes = Math.round(Number(form.minutes));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) return setError("Minutes must be between 1 and 600.");
    if (form.day > istDay(new Date())) return setError("You can't log time in the future.");
    setSaving(true);
    const sb = supabaseBrowser();
    const {
      data: { user },
    } = await sb.auth.getUser();
    // Today: now. An earlier day: 6 pm India time that day.
    const ended_at = form.day === istDay(new Date()) ? new Date().toISOString() : `${form.day}T12:30:00Z`;
    const { error: err } = await sb.from("study_sessions").insert({ user_id: user?.id, minutes, subject_name: form.subject || null, kind: "manual", ended_at });
    setSaving(false);
    if (err) return setError("Couldn't save that. Try again in a moment.");
    await load();
  }

  async function remove(id: string) {
    setSessions((ss) => ss.filter((s) => s.id !== id));
    await supabaseBrowser().from("study_sessions").delete().eq("id", id);
  }

  return (
    <AppLayout title="Study log">
      <p className="max-w-[62ch] text-graytext">
        Twelve weeks of your studying in one picture. Focus sessions and time you add count as minutes; mocks, drills and past papers count
        as things done.
      </p>

      {missing && (
        <p className="mt-6 rounded-object border border-grayline bg-paper-2 p-4 text-sm text-graytext">
          Logging study time isn&apos;t switched on yet. Mocks and drills already show below.
        </p>
      )}

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Day streak", `${currentStreak(map)}`, "Days in a row with anything done"],
          ["Days studied", `${daysStudied}`, `In the last ${WEEKS} weeks`],
          ["This week", hoursAndMinutes(thisWeek), "Since Monday"],
          ["Total time", hoursAndMinutes(total), `Last ${WEEKS} weeks`],
        ].map(([k, v, hint], i) => (
          <div key={k} className="rise-in rounded-object border border-grayline bg-paper p-4" style={{ "--delay": `${i * 60}ms` } as React.CSSProperties}>
            <div className="text-sm text-graytext">{k}</div>
            <div className="mt-1 font-display text-h3 font-semibold tabular-nums">{v}</div>
            <div className="mt-0.5 text-xs text-graymute">{hint}</div>
          </div>
        ))}
      </div>

      <section className="mt-6 min-w-0 rounded-object border border-grayline bg-paper p-5" aria-labelledby="heat-title">
        <h2 id="heat-title" className="text-title font-semibold">
          Last {WEEKS} weeks
        </h2>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          <div className="grid shrink-0 grid-rows-7 gap-1 pt-0 text-[11px] leading-none text-graymute" aria-hidden>
            {DAYS.map((d, i) => (
              <span key={i} className="flex h-5 items-center sm:h-6">
                {d}
              </span>
            ))}
          </div>
          <div className="flex gap-1" role="grid" aria-label={`Study activity, last ${WEEKS} weeks`}>
            {cols.map((col, w) => (
              <div key={w} role="row" className="grid grid-rows-7 gap-1">
                {col.map((c, d) => (
                  <button
                    key={c.day}
                    type="button"
                    role="gridcell"
                    disabled={c.future}
                    onClick={() => setSelected(c.day === selected ? null : c.day)}
                    aria-label={`${fmtDay(c.day)}: ${c.items ? `${hoursAndMinutes(c.minutes)}, ${c.items} thing${c.items > 1 ? "s" : ""} done` : "nothing logged"}`}
                    aria-selected={c.day === selected}
                    className={cn(
                      "pop-in h-5 w-5 rounded-[2px] sm:h-6 sm:w-6",
                      c.future ? "bg-transparent" : TONE[c.level],
                      c.level === 0 && !c.future && "ring-1 ring-inset ring-grayline",
                      c.day === selected && "ring-2 ring-ink ring-offset-1 ring-offset-paper",
                    )}
                    style={{ "--delay": `${(w * 7 + d) * 6}ms` } as React.CSSProperties}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-graymute">
          <p aria-live="polite" className="text-sm text-ink">
            {sel ? (
              <>
                <span className="font-semibold">{fmtDay(sel.day)}:</span>{" "}
                {sel.items ? `${hoursAndMinutes(sel.minutes)} studied, ${sel.items} thing${sel.items > 1 ? "s" : ""} done` : "nothing logged"}
              </>
            ) : (
              <span className="text-graymute">Tap a day to see it.</span>
            )}
          </p>
          <span className="flex items-center gap-1" aria-hidden>
            Less
            {TONE.map((t, i) => (
              <span key={i} className={cn("h-3 w-3 rounded-[2px]", t, i === 0 && "ring-1 ring-inset ring-grayline")} />
            ))}
            More
          </span>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-object border border-grayline bg-paper p-5" aria-labelledby="subj-title">
          <h2 id="subj-title" className="text-title font-semibold">
            Time by subject this week
          </h2>
          {bySubject.length ? (
            <ul className="mt-4 space-y-3">
              {bySubject.map((b, i) => (
                <li key={b.label}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{b.label}</span>
                    <span className="tabular-nums text-graytext">{hoursAndMinutes(b.value)}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-pill bg-paper-2">
                    <div className="grow-bar h-2 rounded-pill bg-accent" style={{ width: `${(b.value / maxSubject) * 100}%`, animationDelay: `${i * 60}ms` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-graytext">
              Nothing yet this week.{" "}
              <Link href="/focus" className="font-semibold text-accent underline-offset-4 hover:underline">
                Start a focus session
              </Link>{" "}
              or add time below.
            </p>
          )}
        </section>

        <form onSubmit={add} className="min-w-0 rounded-object border border-grayline bg-paper p-5" aria-labelledby="add-title">
          <h2 id="add-title" className="text-title font-semibold">
            Add time you studied
          </h2>
          <p className="mt-1 text-sm text-graytext">For revision away from the app: a textbook chapter, notes, a class.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="text-sm font-medium">
              Subject
              <select className={INPUT} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">No subject</option>
                {subjects.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Day
              <input type="date" className={INPUT} value={form.day} max={istDay(new Date())} onChange={(e) => setForm({ ...form, day: e.target.value })} />
            </label>
          </div>
          <fieldset className="mt-3">
            <legend className="text-sm font-medium">Minutes</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={form.minutes === q}
                  onClick={() => setForm({ ...form, minutes: q })}
                  className={cn(
                    "press rounded-pill border px-3.5 py-1.5 text-sm font-medium",
                    form.minutes === q ? "border-accent bg-accent text-on-accent" : "border-control-line text-ink hover:bg-paper-2",
                  )}
                >
                  {q}
                </button>
              ))}
              <input
                aria-label="Other number of minutes"
                inputMode="numeric"
                className="w-24 rounded-pill border-[1.5px] border-control-line bg-paper px-3 py-1.5 text-sm outline-none focus:border-accent"
                value={form.minutes}
                onChange={(e) => setForm({ ...form, minutes: Number(e.target.value.replace(/\D/g, "")) || 0 })}
              />
            </div>
          </fieldset>
          {error && (
            <p role="alert" className="mt-3 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button type="submit" loading={saving}>
              <Plus className="h-4 w-4" aria-hidden /> Add {hoursAndMinutes(Math.max(0, Math.round(form.minutes)))}
            </Button>
            <Button href="/focus" variant="secondary">
              <Timer className="h-4 w-4" aria-hidden /> Focus timer
            </Button>
          </div>
        </form>
      </div>

      {sessions.length > 0 && (
        <section className="mt-8" aria-labelledby="recent-title">
          <h2 id="recent-title" className="text-title font-semibold">
            Recent sessions
          </h2>
          <ul className="mt-3 divide-y divide-grayline rounded-object border border-grayline bg-paper">
            {sessions.slice(0, 12).map((s) => (
              <li key={s.id} className="flex items-center gap-4 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    {hoursAndMinutes(s.minutes)} · {s.subject_name ?? "No subject"}
                  </div>
                  <div className="text-sm text-graytext">
                    {fmtDay(istDay(s.ended_at))} · {s.kind === "focus" ? "Focus timer" : "Added by you"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => remove(s.id)}
                  className="press grid h-9 w-9 place-items-center rounded-pill text-graymute hover:bg-paper-2 hover:text-danger"
                  aria-label={`Remove ${hoursAndMinutes(s.minutes)} on ${fmtDay(istDay(s.ended_at))}`}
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
