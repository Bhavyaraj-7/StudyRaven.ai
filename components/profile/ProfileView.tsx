"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { Award, CalendarDays, Flame, Lock, Pencil, Share2, Target, Timer, TimerReset, Trophy, Users } from "lucide-react";
import type { Milestone } from "@/lib/milestones";
import { cn } from "@/lib/utils";

const EASE = [0.16, 1, 0.3, 1] as const;

function Count({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const still = useReducedMotion();
  const [n, setN] = useState(still ? value : 0);
  useEffect(() => {
    if (!inView) return;
    if (still) return setN(value);
    const c = animate(0, value, { duration: 0.9, ease: EASE, onUpdate: setN });
    return () => c.stop();
  }, [inView, value, still]);
  return (
    <span ref={ref}>
      {Math.round(n).toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

export interface ProfileData {
  initials: string;
  name: string;
  line: string;
  since: string | null;
  goal: { target: string | null; text: string | null };
  stats: { streak: number; wonBack: number; mocks: number; hours: number };
  subjects: { name: string; code: string | null; days: number | null; latest: number | null }[];
  milestones: Milestone[];
  parents: number;
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** The student's own page: who they are, what they're aiming for, how far they've come. */
export default function ProfileView({ d }: { d: ProfileData }) {
  const earned = d.milestones.filter((m) => m.earned).length;
  const STATS = [
    { label: "Day streak", value: d.stats.streak, icon: Flame },
    { label: "Marks won back", value: d.stats.wonBack, icon: Trophy },
    { label: "Mocks marked", value: d.stats.mocks, icon: TimerReset },
    { label: "Hours studied", value: d.stats.hours, icon: Timer },
  ];

  return (
    <div className="space-y-4">
      {/* Hero */}
      <motion.section
        className="relative overflow-hidden rounded-object border border-grayline bg-paper p-6 sm:p-8"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        aria-labelledby="profile-name"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <motion.div
            className="grid h-24 w-24 shrink-0 place-items-center rounded-pill bg-accent font-display text-h2 font-semibold text-on-accent shadow-card"
            initial={{ scale: 0.6, rotate: -8 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
            aria-hidden
          >
            {d.initials}
          </motion.div>
          <div className="min-w-0 flex-1">
            <h2 id="profile-name" className="break-words text-h3 font-semibold md:text-h2">
              {d.name || "Your profile"}
            </h2>
            <p className="mt-1 text-graytext">{d.line}</p>
            {d.since && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-graymute">
                <CalendarDays className="h-4 w-4" aria-hidden /> Studying with StudyRavenAI since {d.since}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-col">
            <Link href="/settings#profile" className="press inline-flex h-11 items-center gap-2 rounded-pill border-[1.5px] border-control-line px-5 text-[15px] font-semibold hover:bg-paper-2">
              <Pencil className="h-4 w-4" aria-hidden /> Edit profile
            </Link>
            <Link href="/stats#share-title" className="press inline-flex h-11 items-center gap-2 rounded-pill bg-accent px-5 text-[15px] font-semibold text-on-accent">
              <Share2 className="h-4 w-4" aria-hidden /> Share progress
            </Link>
          </div>
        </div>

        {(d.goal.target || d.goal.text) && (
          <motion.div
            className="mt-6 flex items-start gap-3 rounded-object bg-study-tint p-4"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.25 }}
          >
            <Target className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
            <div className="min-w-0">
              <div className="font-semibold">{d.goal.target ? `Aiming for ${d.goal.target}` : "Your goal"}</div>
              {d.goal.text && <p className="mt-0.5 break-words text-sm text-graytext">&ldquo;{d.goal.text}&rdquo;</p>}
            </div>
          </motion.div>
        )}
      </motion.section>

      {/* Numbers */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {STATS.map((s, i) => (
          <motion.div
            key={s.label}
            className="rounded-object border border-grayline bg-paper p-4"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.15 + i * 0.06 }}
            whileHover={{ y: -2 }}
          >
            <s.icon className="h-5 w-5 text-accent" aria-hidden />
            <div className="mt-3 font-display text-h3 font-semibold tabular-nums">
              <Count value={s.value} />
            </div>
            <div className="text-sm text-graytext">{s.label}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Milestones */}
        <section className="min-w-0 rounded-object border border-grayline bg-paper p-5" aria-labelledby="ms-title">
          <div className="flex items-center justify-between gap-3">
            <h2 id="ms-title" className="font-semibold">
              Milestones
            </h2>
            <span className="rounded-pill bg-paper-2 px-3 py-1 text-xs font-semibold text-graytext">
              {earned} of {d.milestones.length} earned
            </span>
          </div>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {d.milestones.map((m, i) => (
              <motion.li
                key={m.key}
                className={cn("flex items-start gap-3 rounded-object border p-3", m.earned ? "border-accent/40 bg-study-tint" : "border-grayline")}
                initial={{ opacity: 0, scale: 0.94 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ type: "spring", stiffness: 260, damping: 22, delay: i * 0.05 }}
              >
                <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-pill", m.earned ? "bg-accent text-on-accent" : "bg-paper-2 text-graymute")}>
                  {m.earned ? <Award className="h-4 w-4" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm font-semibold", !m.earned && "text-graytext")}>
                    {m.title}
                    <span className="sr-only">{m.earned ? " (earned)" : " (not yet)"}</span>
                  </span>
                  <span className="block text-xs text-graymute">{m.earned ? (m.date ? fmt(m.date) : "Earned") : m.detail}</span>
                  {!m.earned && m.progress > 0 && (
                    <span className="mt-1.5 block h-1 overflow-hidden rounded-pill bg-paper-2">
                      <motion.span
                        className="block h-full rounded-pill bg-accent"
                        style={{ width: `${m.progress * 100}%`, originX: 0 }}
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true }}
                        transition={{ type: "spring", stiffness: 140, damping: 22, delay: 0.2 + i * 0.05 }}
                      />
                    </span>
                  )}
                </span>
              </motion.li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-graymute">Earned from your own work. Nobody is ranked against anyone else.</p>
        </section>

        <div className="space-y-4">
          {/* Subjects */}
          <section className="min-w-0 rounded-object border border-grayline bg-paper p-5" aria-labelledby="subj-title">
            <div className="flex items-center justify-between">
              <h2 id="subj-title" className="font-semibold">
                Subjects
              </h2>
              <Link href="/subjects" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
                Manage
              </Link>
            </div>
            {d.subjects.length === 0 ? (
              <p className="mt-3 text-sm text-graytext">
                No subjects yet. <Link href="/subjects" className="font-semibold text-accent underline-offset-4 hover:underline">Add them</Link> to get countdowns and plans.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-grayline">
                {d.subjects.map((s, i) => (
                  <motion.li
                    key={s.name}
                    className="py-3"
                    initial={{ opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.35, delay: i * 0.05 }}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-medium">
                        {s.name}
                        {s.code && <span className="ml-2 font-mono text-xs text-graymute">{s.code}</span>}
                      </span>
                      <span className="shrink-0 text-sm text-graytext">
                        {s.days === null ? "No exam date" : s.days < 0 ? "Exam done" : s.days === 0 ? "Exam today" : `Exam in ${s.days} ${s.days === 1 ? "day" : "days"}`}
                      </span>
                    </div>
                    {s.latest !== null && (
                      <div className="mt-2 flex items-center gap-3">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-pill bg-paper-2">
                          <motion.span
                            className="block h-full rounded-pill bg-accent"
                            style={{ width: `${Math.max(2, s.latest * 100)}%`, originX: 0 }}
                            initial={{ scaleX: 0 }}
                            whileInView={{ scaleX: 1 }}
                            viewport={{ once: true }}
                            transition={{ type: "spring", stiffness: 140, damping: 22, delay: 0.1 + i * 0.05 }}
                          />
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-right text-xs text-graytext">Latest mock {Math.round(s.latest * 100)}%</span>
                      </div>
                    )}
                  </motion.li>
                ))}
              </ul>
            )}
          </section>

          {/* Parents */}
          <section className="rounded-object border border-grayline bg-paper p-5" aria-labelledby="par-title">
            <h2 id="par-title" className="flex items-center gap-2 font-semibold">
              <Users className="h-4 w-4 text-accent" aria-hidden /> Weekly summary for a parent
            </h2>
            <p className="mt-1 text-sm text-graytext">
              {d.parents > 0
                ? `${d.parents} ${d.parents === 1 ? "parent gets" : "parents get"} your weekly summary. Never your answers or chats.`
                : "Send a parent a short weekly summary: mocks, scores, streak. Never your answers or chats."}
            </p>
            <Link href="/settings#parents" className="mt-3 inline-block text-sm font-semibold text-accent underline-offset-4 hover:underline">
              {d.parents > 0 ? "Manage" : "Invite a parent"}
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
