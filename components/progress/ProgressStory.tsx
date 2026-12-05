"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate, motion, useInView, useReducedMotion } from "motion/react";
import { ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, FileCheck2, History, Target, TimerReset, Trophy } from "lucide-react";
import type { Event, Gap, GapStatus, NextGoal } from "@/lib/progress";
import ExplainerVideos from "@/components/shared/ExplainerVideos";
import { hoursAndMinutes } from "@/lib/study-log";
import { cn } from "@/lib/utils";

export interface Kpi {
  label: string;
  value: number | null;
  kind: "pct1" | "int" | "minutes";
  delta: { text: string; up: boolean } | null;
  hint: string;
}

const SPRING = { type: "spring", stiffness: 140, damping: 22 } as const;
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const pct = (p: number) => `${Math.round(p * 100)}%`;

/** A number that springs up from zero once it scrolls into view (Motion). */
function Num({ value, kind }: { value: number; kind: Kpi["kind"] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (!inView) return;
    if (still) return setShown(value);
    const c = animate(0, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1], onUpdate: setShown });
    return () => c.stop();
  }, [inView, value, still]);
  if (kind === "minutes") return <span ref={ref}>{hoursAndMinutes(Math.round(shown))}</span>;
  if (kind === "pct1") {
    const [whole, dec] = shown.toFixed(1).split(".");
    return (
      <span ref={ref}>
        {whole}
        <span className="text-graymute">.{dec}</span>
        <span className="ml-0.5 text-[0.55em] text-graymute">%</span>
      </span>
    );
  }
  return <span ref={ref}>{Math.round(shown).toLocaleString("en-IN")}</span>;
}

/** A bar that grows from its start with a spring when it scrolls into view. */
function Bar({ value, tone, delay = 0, label }: { value: number; tone: "accent" | "soft" | "ink"; delay?: number; label?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-pill bg-paper-2" role={label ? "img" : undefined} aria-label={label}>
      <motion.div
        className={cn("h-full rounded-pill", tone === "accent" ? "bg-accent" : tone === "ink" ? "bg-ink" : "bg-accent/35")}
        style={{ width: `${Math.max(2, value * 100)}%`, originX: 0 }}
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ ...SPRING, delay }}
      />
    </div>
  );
}

const Card = ({ className, children, labelledBy }: { className?: string; children: React.ReactNode; labelledBy?: string }) => (
  <motion.section
    aria-labelledby={labelledBy}
    className={cn("min-w-0 rounded-object border border-grayline bg-paper p-5", className)}
    initial={{ opacity: 0, y: 14 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-40px" }}
    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
  >
    {children}
  </motion.section>
);

const STATUS: Record<GapStatus, { label: string; cls: string }> = {
  closed: { label: "Closed", cls: "bg-accent text-on-accent" },
  improved: { label: "Improved", cls: "border border-accent/50 text-accent" },
  kept: { label: "Kept", cls: "border border-control-line text-ink" },
  slipped: { label: "Slipped", cls: "border border-danger/40 text-danger" },
  open: { label: "Still open", cls: "bg-paper-2 text-graytext" },
};

const EVENT_ICON = { mock: TimerReset, wonback: Trophy, paper: FileCheck2 } as const;

export default function ProgressStory({
  kpis,
  ba,
  predicted,
  gaps,
  time,
  events,
  goal,
  videos = false,
}: {
  kpis: Kpi[];
  ba: { first: { pct: number; date: string }; latest: { pct: number; date: string }; change: number } | null;
  predicted: string | null;
  gaps: Gap[];
  time: { focus: number; manual: number; mocks: number };
  events: Event[];
  goal: NextGoal;
  /** YouTube explainers are switched on (YOUTUBE_API_KEY is set). */
  videos?: boolean;
}) {
  const timeMax = Math.max(1, time.focus, time.manual);
  return (
    <div className="space-y-4">
      {/* Big numbers, each against the 30 days before */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k, i) => (
          <Card key={k.label} className="p-4">
            <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}>
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm text-graytext">{k.label}</span>
                {k.delta && (
                  <span className={cn("inline-flex items-center gap-0.5 rounded-pill px-2 py-0.5 text-xs font-semibold", k.delta.up ? "bg-accent/10 text-accent" : "bg-danger/10 text-danger")}>
                    {k.delta.up ? <ArrowUpRight className="h-3 w-3" aria-hidden /> : <ArrowDownRight className="h-3 w-3" aria-hidden />}
                    {k.delta.text}
                  </span>
                )}
              </div>
              <div className="mt-2 font-display text-h3 font-semibold tabular-nums">{k.value === null ? "–" : <Num value={k.value} kind={k.kind} />}</div>
              <div className="mt-0.5 text-xs text-graymute">{k.hint}</div>
            </motion.div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Before and after */}
        <Card labelledBy="ba-title" className="p-0">
          <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr]">
            <div className="divide-y divide-grayline border-b border-grayline sm:border-b-0 sm:border-r">
              {ba ? (
                [
                  { label: `First mock · ${fmtDate(ba.first.date)}`, value: pct(ba.first.pct), icon: History },
                  { label: `Latest · ${fmtDate(ba.latest.date)}`, value: pct(ba.latest.pct), icon: CheckCircle2 },
                  { label: "Change", value: `${ba.change > 0 ? "+" : ""}${ba.change}`, icon: ba.change >= 0 ? ArrowUpRight : ArrowDownRight },
                ].map((t) => (
                  <div key={t.label} className="flex items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <div className="text-xs text-graytext">{t.label}</div>
                      <div className={`font-display text-h3 font-semibold tabular-nums${t.label === "Change" ? " text-accent" : ""}`}>{t.value}</div>
                    </div>
                    <t.icon className="h-5 w-5 text-accent" aria-hidden />
                  </div>
                ))
              ) : (
                <p className="px-5 py-6 text-sm text-graytext">Take two mocks to see your before and after.</p>
              )}
            </div>
            <div className="p-5">
              <h2 id="ba-title" className="font-semibold">
                Before and after
              </h2>
              {ba ? (
                <div className="mt-5 space-y-5">
                  {[
                    { label: `First mock · ${fmtDate(ba.first.date)}`, v: ba.first.pct, tone: "soft" as const },
                    { label: `Latest · ${fmtDate(ba.latest.date)}`, v: ba.latest.pct, tone: "accent" as const },
                  ].map((r, i) => (
                    <div key={r.label}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="text-graytext">{r.label}</span>
                        <span className="font-semibold tabular-nums">{pct(r.v)}</span>
                      </div>
                      <Bar value={r.v} tone={r.tone} delay={i * 0.12} label={`${r.label}: ${pct(r.v)}`} />
                    </div>
                  ))}
                  {predicted && (
                    <p className="text-xs text-graymute">
                      Latest predicted grade: <span className="font-semibold text-ink">{predicted}</span>. A prediction, not a result.
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-sm text-graytext">Your first and latest mock scores will sit side by side here.</p>
              )}
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          {/* Suggested next goal */}
          <motion.div
            className="rounded-object bg-inverse p-5 text-on-inverse"
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-on-inverse/70">
              <Target className="h-4 w-4" aria-hidden /> Suggested next goal
            </div>
            <h2 className="mt-2 text-title font-semibold">{goal.title}</h2>
            <p className="mt-1 text-sm text-on-inverse/75">{goal.detail}</p>
            <motion.div whileHover={{ x: 2 }} whileTap={{ scale: 0.98 }} className="mt-4 inline-block">
              <Link href={goal.href} className="inline-flex h-11 items-center gap-2 rounded-pill bg-paper px-5 text-[15px] font-semibold text-ink">
                {goal.cta}
              </Link>
            </motion.div>
            {videos && goal.topic && (
              <ExplainerVideos topic={goal.topic.name} subject={goal.topic.subject} tone="inverse" className="mt-4 block" />
            )}
          </motion.div>

          {/* Time this month */}
          <Card labelledBy="time-title">
            <div className="flex items-center justify-between">
              <h2 id="time-title" className="font-semibold">
                Study time this month
              </h2>
              <Clock className="h-4 w-4 text-accent" aria-hidden />
            </div>
            <div className="mt-1 font-display text-h3 font-semibold tabular-nums">{hoursAndMinutes(time.focus + time.manual)}</div>
            <div className="mt-4 space-y-3 text-sm">
              {[
                { label: "Focus timer", v: time.focus },
                { label: "Time you added", v: time.manual },
              ].map((r, i) => (
                <div key={r.label}>
                  <div className="mb-1 flex justify-between">
                    <span className="text-graytext">{r.label}</span>
                    <span className="tabular-nums">{hoursAndMinutes(r.v)}</span>
                  </div>
                  <Bar value={r.v / timeMax} tone={i === 0 ? "accent" : "soft"} delay={i * 0.1} />
                </div>
              ))}
              <p className="pt-1 text-xs text-graymute">
                Plus {time.mocks} {time.mocks === 1 ? "mock" : "mocks"} marked. <Link href="/log" className="font-semibold text-accent underline-offset-4 hover:underline">Study log</Link>
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Every gap, before and after */}
      <Card labelledBy="gaps-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="gaps-title" className="font-semibold">
            Every gap, before and after
          </h2>
          {gaps.length > 0 && (
            <span className="rounded-pill bg-paper-2 px-3 py-1 text-xs font-semibold text-graytext">
              {gaps.filter((g) => g.status === "closed" || g.status === "kept").length} of {gaps.length} at 80% or more
            </span>
          )}
        </div>
        {gaps.length === 0 ? (
          <p className="mt-3 text-sm text-graytext">Topics from your mocks appear here, with your first and latest score in each.</p>
        ) : (
          <ul className="mt-4 divide-y divide-grayline">
            {gaps.map((g, i) => (
              <motion.li
                key={g.key}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto_auto]"
                initial={{ opacity: 0, x: -8 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05, duration: 0.35 }}
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">{g.topic}</div>
                  <div className="text-xs text-graymute">{g.subject}</div>
                </div>
                <div className="relative order-3 col-span-2 sm:order-none sm:col-span-1">
                  <div className="h-2 overflow-hidden rounded-pill bg-paper-2" role="img" aria-label={`${g.topic}: ${pct(g.first)} then ${pct(g.latest)}`}>
                    <motion.div
                      className="h-full rounded-pill bg-accent"
                      style={{ width: `${Math.max(2, g.latest * 100)}%`, originX: 0 }}
                      initial={{ scaleX: g.latest > 0 ? g.first / g.latest : 0 }}
                      whileInView={{ scaleX: 1 }}
                      viewport={{ once: true }}
                      transition={{ ...SPRING, delay: 0.15 + i * 0.05 }}
                    />
                  </div>
                </div>
                <span className="text-sm tabular-nums text-graytext">
                  {g.seen > 1 ? (
                    <>
                      {pct(g.first)} <span aria-hidden>→</span>
                      <span className="sr-only">to</span> <span className="font-semibold text-ink">{pct(g.latest)}</span>
                    </>
                  ) : (
                    <span className="font-semibold text-ink">{pct(g.latest)}</span>
                  )}
                </span>
                <span className={cn("justify-self-end whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-semibold", STATUS[g.status].cls)}>{STATUS[g.status].label}</span>
              </motion.li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-graymute">From the topic breakdown of each marked mock. A gap is closed at 80% or more.</p>
      </Card>

      {/* How you got here */}
      <Card labelledBy="how-title">
        <h2 id="how-title" className="font-semibold">
          How you got here
        </h2>
        {events.length === 0 ? (
          <p className="mt-3 text-sm text-graytext">Mocks, past papers and marks you win back show up here as you go.</p>
        ) : (
          <ol className="relative mt-4 space-y-1 before:absolute before:bottom-3 before:left-4 before:top-3 before:w-px before:bg-grayline">
            {events.map((e, i) => {
              const Icon = EVENT_ICON[e.kind];
              return (
                <motion.li
                  key={`${e.date}-${i}`}
                  className="relative flex items-center gap-3 py-2"
                  initial={{ opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06, duration: 0.35 }}
                >
                  <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-pill border border-grayline bg-paper text-accent">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="w-14 shrink-0 text-xs text-graymute">{fmtDate(e.date)}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{e.title}</span>
                  <span className="shrink-0 rounded-pill bg-paper-2 px-2.5 py-0.5 text-xs tabular-nums text-graytext">{e.detail}</span>
                </motion.li>
              );
            })}
          </ol>
        )}
      </Card>
    </div>
  );
}
