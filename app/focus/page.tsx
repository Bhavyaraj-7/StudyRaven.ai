"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Brain, Coffee, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import AppLayout from "@/components/layout/AppLayout";
import Button from "@/components/ui/Button";
import { supabaseBrowser } from "@/lib/supabase";
import { hoursAndMinutes, istDay } from "@/lib/study-log";
import { cn } from "@/lib/utils";

const FOCUS_MIN = 25;
const BREAK_MIN = 5;
const R = 120;
const CIRC = 2 * Math.PI * R;

const todayKey = () => `focus_sessions_${istDay(new Date())}`;

/**
 * Focus: 25 minutes of work, 5 of rest. The clock counts to a fixed end
 * time, so it stays right even if the tab sleeps. A finished focus session
 * is saved to the Study log (with its subject) when signed in.
 */
export default function FocusPage() {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(FOCUS_MIN * 60);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [today, setToday] = useState({ sessions: 0, minutes: 0 });
  const [saved, setSaved] = useState<string | null>(null);
  const userId = useRef<string | null>(null);
  const finishing = useRef(false);
  const total = (mode === "focus" ? FOCUS_MIN : BREAK_MIN) * 60;
  const running = endsAt !== null;

  const loadToday = useCallback(async () => {
    const local = Number(window.localStorage.getItem(todayKey()) ?? 0);
    const sb = supabaseBrowser();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) return setToday({ sessions: local, minutes: local * FOCUS_MIN });
    userId.current = user.id;
    const since = new Date(Date.parse(`${istDay(new Date())}T00:00:00+05:30`)).toISOString();
    const [subs, s] = await Promise.all([
      sb.from("subjects").select("name").eq("user_id", user.id),
      sb.from("study_sessions").select("minutes, kind").eq("user_id", user.id).gte("ended_at", since),
    ]);
    setSubjects((subs.data ?? []).map((r) => r.name as string));
    if (s.error) return setToday({ sessions: local, minutes: local * FOCUS_MIN });
    const rows = (s.data ?? []) as { minutes: number; kind: string }[];
    setToday({ sessions: rows.filter((r) => r.kind === "focus").length, minutes: rows.reduce((n, r) => n + r.minutes, 0) });
  }, []);

  useEffect(() => {
    loadToday();
    try {
      // ?subject= comes from Rook ("Start a Physics focus session").
      const fromLink = new URLSearchParams(window.location.search).get("subject");
      setSubject(fromLink?.slice(0, 60) || (window.localStorage.getItem("sr-focus-subject") ?? ""));
    } catch {
      // storage blocked
    }
  }, [loadToday]);

  const finish = useCallback(async () => {
    // The clock can report zero twice before React re-renders; save once.
    if (finishing.current) return;
    finishing.current = true;
    setEndsAt(null);
    if (mode === "focus") {
      try {
        window.localStorage.setItem(todayKey(), String(Number(window.localStorage.getItem(todayKey()) ?? 0) + 1));
      } catch {
        // storage blocked
      }
      if (userId.current) {
        await supabaseBrowser()
          .from("study_sessions")
          .insert({ user_id: userId.current, minutes: FOCUS_MIN, subject_name: subject || null, kind: "focus", ended_at: new Date().toISOString() });
        setSaved(subject ? `${FOCUS_MIN} minutes of ${subject} saved to your study log.` : `${FOCUS_MIN} minutes saved to your study log.`);
      }
      await loadToday();
      setMode("break");
      setLeft(BREAK_MIN * 60);
    } else {
      setMode("focus");
      setLeft(FOCUS_MIN * 60);
    }
    finishing.current = false;
  }, [mode, subject, loadToday]);

  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const s = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) finish();
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [endsAt, finish]);

  useEffect(() => {
    document.title = running ? `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")} · Focus` : "Focus — StudyRavenAI";
  }, [left, running]);

  function toggle() {
    setSaved(null);
    if (running) {
      setEndsAt(null);
    } else {
      setEndsAt(Date.now() + left * 1000);
    }
  }

  function reset() {
    setEndsAt(null);
    setMode("focus");
    setLeft(FOCUS_MIN * 60);
  }

  function skip() {
    setEndsAt(null);
    setMode((m) => (m === "focus" ? "break" : "focus"));
    setLeft((mode === "focus" ? BREAK_MIN : FOCUS_MIN) * 60);
  }

  function pickSubject(s: string) {
    setSubject(s);
    try {
      window.localStorage.setItem("sr-focus-subject", s);
    } catch {
      // storage blocked
    }
  }

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const progress = 1 - left / total;

  return (
    <AppLayout title="Focus">
      <p className="text-graytext">25 minutes of deep work, 5 minutes of rest. Pick a subject, then start.</p>

      <div className="mx-auto mt-8 max-w-md text-center">
        {subjects.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Subject for this session">
            {["", ...subjects].map((s) => (
              <button
                key={s || "none"}
                type="button"
                aria-pressed={subject === s}
                disabled={running}
                onClick={() => pickSubject(s)}
                className={cn(
                  "press rounded-pill border px-3.5 py-1.5 text-sm font-medium disabled:opacity-50",
                  subject === s ? "border-accent bg-accent text-on-accent" : "border-control-line text-ink hover:bg-paper-2",
                )}
              >
                {s || "Any subject"}
              </button>
            ))}
          </div>
        )}

        <div className="mt-6 inline-flex items-center gap-2 text-sm text-graytext">
          {mode === "focus" ? <Brain className="h-4 w-4 text-accent" aria-hidden /> : <Coffee className="h-4 w-4 text-accent" aria-hidden />}
          {mode === "focus" ? `Focus session${subject ? ` · ${subject}` : ""}` : "Break: step away from the screen"}
        </div>

        <div className="relative mx-auto mt-4 aspect-square w-full max-w-[300px]">
          <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90" aria-hidden>
            <circle cx="140" cy="140" r={R} fill="none" stroke="rgb(var(--grayline))" strokeWidth="10" />
            <circle
              cx="140"
              cy="140"
              r={R}
              fill="none"
              stroke="rgb(var(--accent))"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - progress)}
              style={{ transition: "stroke-dashoffset 300ms linear" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="font-display text-[64px] font-semibold tabular-nums leading-none" role="timer" aria-live="off">
              {mm}:{ss}
            </div>
            <div className="mt-2 text-sm text-graymute">{running ? (mode === "focus" ? "Stay with it" : "Resting") : "Paused"}</div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <Button onClick={toggle} size="lg">
            {running ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            {running ? "Pause" : left === total ? "Start" : "Resume"}
          </Button>
          <button
            type="button"
            onClick={reset}
            aria-label="Reset the timer"
            className="press grid h-12 w-12 place-items-center rounded-pill border-[1.5px] border-control-line hover:bg-paper-2"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={skip}
            aria-label={mode === "focus" ? "Skip to the break" : "Skip the break"}
            className="press grid h-12 w-12 place-items-center rounded-pill border-[1.5px] border-control-line hover:bg-paper-2"
          >
            <SkipForward className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <p aria-live="polite" className="mt-4 min-h-[1.5em] text-sm font-medium text-accent">
          {saved}
        </p>

        <div className="mt-4 rounded-object border border-grayline bg-paper p-4 text-sm">
          <span className="font-semibold">Today:</span> {today.sessions} focus session{today.sessions === 1 ? "" : "s"} ·{" "}
          {hoursAndMinutes(today.minutes)} studied ·{" "}
          <Link href="/log" className="font-semibold text-accent underline-offset-4 hover:underline">
            See your study log
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}
