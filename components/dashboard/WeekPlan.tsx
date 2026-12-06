"use client";

import { useEffect, useState } from "react";
import { Loader2, RefreshCw, Clock, Upload, CalendarClock } from "lucide-react";
import type { DayPlan } from "@/types";
import { Skeleton } from "@/components/shared/Skeleton";
import { readSavedPlan, savePlan, SCHEDULE_MAX } from "@/lib/week-plan";

/**
 * The 7-day plan on Home. A plan is kept on this device for a week, so
 * opening Home doesn't ask the AI for a new one (and use up a try) every
 * time. "Regenerate" makes a fresh one.
 */
export default function WeekPlan({ userId }: { userId: string }) {
  const [plan, setPlan] = useState<DayPlan[] | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showSchedule, setShowSchedule] = useState(false);
  const [testSchedule, setTestSchedule] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/study-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ test_schedule: testSchedule }),
      });
      // A timeout can come back as an HTML page, not JSON.
      const data = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(data?.plan)) {
        throw new Error(data?.error ?? "We couldn't make your plan. Try again in a minute.");
      }
      const saved = savePlan(userId, data.plan);
      setPlan(saved.plan);
      setMade(saved.made);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setFileName(f.name);
    setError(null);
    setReading(true);
    try {
      const isPdf = f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
      const text = isPdf ? await (await import("@/lib/pdf")).extractPdfText(f, SCHEDULE_MAX) : await f.text();
      if (!text.trim()) throw new Error("empty");
      setTestSchedule(text.slice(0, SCHEDULE_MAX));
    } catch {
      setFileName(null);
      setError("We couldn't read any text in that file (a scanned PDF has none). Type your test dates in the box instead.");
    } finally {
      setReading(false);
    }
  }

  useEffect(() => {
    const saved = readSavedPlan(userId);
    if (saved) {
      setPlan(saved.plan);
      setMade(saved.made);
      setLoading(false);
    } else {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const madeLabel = made
    ? new Date(made).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })
    : null;

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">This week&apos;s plan</h2>
          {madeLabel && !loading && <p className="mt-0.5 text-xs text-graymute">Made {madeLabel}</p>}
        </div>
        <button
          onClick={load}
          disabled={loading || reading}
          className="inline-flex items-center gap-1 text-sm text-graytext hover:text-ink disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
          Regenerate
        </button>
      </div>

      <div className="mb-4 rounded-xl border border-grayline bg-paper p-4">
        <button
          onClick={() => setShowSchedule((s) => !s)}
          aria-expanded={showSchedule}
          className="inline-flex flex-wrap items-center gap-x-2 text-left text-sm font-medium text-graytext hover:text-ink"
        >
          <CalendarClock className="h-4 w-4" aria-hidden />
          {showSchedule ? "Hide" : "Add"} your test schedule
          <span className="font-normal text-graymute">(optional, helps us prioritise your plan)</span>
        </button>

        {showSchedule && (
          <div className="mt-4 space-y-3">
            <textarea
              value={testSchedule}
              onChange={(e) => setTestSchedule(e.target.value.slice(0, SCHEDULE_MAX))}
              placeholder={"Type your test dates, e.g.\nMaths: 12 March\nPhysics: 18 March"}
              aria-label="Your test schedule"
              rows={3}
              className="w-full resize-none rounded-lg border border-grayline bg-paper px-4 py-3 text-sm outline-none focus:border-ink"
            />
            <label className="block">
              <span className="text-xs text-graymute">Or upload your test schedule (PDF or text file)</span>
              <div className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-grayline px-4 py-2.5 hover:border-ink focus-within:border-ink">
                {reading ? <Loader2 className="h-4 w-4 animate-spin text-graytext" aria-hidden /> : <Upload className="h-4 w-4 text-graytext" aria-hidden />}
                <span className="min-w-0 truncate text-sm text-graytext">{reading ? "Reading…" : (fileName ?? "Choose file")}</span>
                <input type="file" onChange={onFile} className="sr-only" accept=".pdf,.txt,.md,application/pdf,text/plain" />
              </div>
            </label>
            <button
              onClick={load}
              disabled={loading || reading}
              className="rounded-lg bg-ink px-4 py-2 text-sm text-paper disabled:opacity-50"
            >
              {loading ? "Generating…" : "Generate plan with this schedule"}
            </button>
            <p className="text-xs text-graymute">
              Don&apos;t have your schedule handy? Leave this empty and we&apos;ll build your plan from your subjects instead.
            </p>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      )}

      {plan && !loading && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          {plan.map((day, d) => (
            <div key={`${day.day}-${d}`} className="rounded-xl border border-grayline bg-paper p-4">
              <div className="mb-3 font-semibold">{day.day}</div>
              <ul className="space-y-2">
                {day.tasks.map((t, i) => (
                  <li key={i} className="text-sm">
                    <div className="font-medium">{t.title}</div>
                    <div className="mt-0.5 inline-flex items-center gap-2 text-xs text-graymute">
                      {t.subject && <span>{t.subject}</span>}
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-3 w-3" aria-hidden /> {t.minutes}m
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
