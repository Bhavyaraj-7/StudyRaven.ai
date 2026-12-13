"use client";

import { useMemo, useRef, useState } from "react";
import CountUp from "@/components/ui/CountUp";
import { cn } from "@/lib/utils";

/**
 * Admin charts (dataviz rules): one series per chart in the accent blue, a
 * 2px line over a ~10% wash, hairline gridlines, a crosshair + tooltip on
 * lines and a per-mark tooltip on bars and cells, values at the bar tip,
 * and every chart's numbers in a table. No dual axes, no rainbow.
 */
const fmt = (n: number, kind: "int" | "pct" | "inr" | "dec" = "int") =>
  kind === "pct"
    ? `${Math.round(n * 100)}%`
    : kind === "inr"
      ? `₹${Math.round(n).toLocaleString("en-IN")}`
      : kind === "dec"
        ? n.toFixed(1)
        : Math.round(n).toLocaleString("en-IN");

const niceMax = (v: number) => {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v) ?? v;
};

const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer select-none text-graytext hover:text-ink">Show the numbers</summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-input border border-grayline">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-paper-2 text-graytext">
            <tr>
              {head.map((h) => (
                <th key={h} className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-grayline">
                {r.map((c, j) => (
                  <td key={j} className={cn("px-3 py-1.5", j > 0 && "tabular-nums")}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Card({ title, sub, children, className }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-object border border-grayline bg-paper p-5", className)}>
      <h3 className="font-semibold">{title}</h3>
      {sub && <p className="mt-0.5 break-words text-sm text-graytext">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function StatTile({
  label,
  value,
  kind = "int",
  delta,
  hint,
}: {
  label: string;
  value: number | null;
  kind?: "int" | "pct" | "inr" | "dec";
  delta?: number | null;
  hint?: string;
}) {
  return (
    <div className="rounded-object border border-grayline bg-paper p-4">
      <p className="text-sm text-graytext">{label}</p>
      <p className="mt-1 font-display text-h3 font-semibold tabular-nums">
        {value === null ? (
          "–"
        ) : kind === "int" ? (
          <CountUp value={value} />
        ) : (
          fmt(value, kind)
        )}
      </p>
      <p className="mt-1 min-h-[1.25rem] text-xs text-graymute">
        {delta !== undefined && delta !== null ? (
          <span className={delta >= 0 ? "font-semibold text-accent" : "font-semibold text-ink"}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(Math.round(delta * 100))}% vs previous period
          </span>
        ) : (
          hint
        )}
      </p>
    </div>
  );
}

/** Single-series line over time with a crosshair tooltip. */
export function LineChart({ data, kind = "int", label, height = 180 }: { data: { day: string; value: number }[]; kind?: "int" | "pct" | "dec"; label: string; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = height;
  const pad = { l: 36, r: 12, t: 10, b: 22 };
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const x = (i: number) => pad.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(" ");
  const area = data.length ? `${line} L${x(data.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z` : "";
  const ticks = [0, max / 2, max];
  const last = data.length - 1;

  function move(e: React.PointerEvent) {
    const box = ref.current?.getBoundingClientRect();
    if (!box || !data.length) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(last, i)));
  }

  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div>
      <div ref={ref} className="relative" onPointerMove={move} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${label}: ${fmt(total, kind === "pct" ? "int" : kind)} in total over ${data.length} days`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--grayline))" strokeWidth={1} />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="rgb(var(--graymute))">
                {fmt(t, kind)}
              </text>
            </g>
          ))}
          {data.length > 0 && (
            <>
              <text x={x(0)} y={H - 6} fontSize="11" fill="rgb(var(--graymute))">
                {shortDay(data[0].day)}
              </text>
              <text x={x(last)} y={H - 6} fontSize="11" textAnchor="end" fill="rgb(var(--graymute))">
                {shortDay(data[last].day)}
              </text>
            </>
          )}
          <path d={area} fill="rgb(var(--accent) / 0.1)" />
          <path d={line} fill="none" stroke="rgb(var(--accent))" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="draw-line" pathLength={1} />
          {data.length > 0 && <circle cx={x(last)} cy={y(data[last].value)} r={4} fill="rgb(var(--accent))" stroke="rgb(var(--paper))" strokeWidth={2} />}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="rgb(var(--graymute))" strokeWidth={1} />
              <circle cx={x(hover)} cy={y(data[hover].value)} r={4} fill="rgb(var(--accent))" stroke="rgb(var(--paper))" strokeWidth={2} />
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-0 rounded-input border border-grayline bg-paper px-3 py-2 text-sm shadow-card"
            style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > last / 2 ? "-105%" : "5%"})` }}
          >
            <div className="font-semibold tabular-nums">{fmt(data[hover].value, kind)}</div>
            <div className="text-xs text-graytext">{shortDay(data[hover].day)}</div>
          </div>
        )}
      </div>
      <Table head={["Day", label]} rows={data.map((d) => [shortDay(d.day), fmt(d.value, kind)])} />
    </div>
  );
}

/** Horizontal bars, one colour, value at the tip, tooltip with the extra detail. */
export function BarList({ rows, kind = "int", empty }: { rows: { label: string; value: number; note?: string }[]; kind?: "int" | "pct"; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-graytext">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="group" title={r.note ? `${r.label}: ${fmt(r.value, kind)} · ${r.note}` : `${r.label}: ${fmt(r.value, kind)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{r.label}</span>
            <span className="shrink-0 tabular-nums text-graytext">
              <span className="font-semibold text-ink">{fmt(r.value, kind)}</span>
              {r.note && <span className="ml-2 text-xs">{r.note}</span>}
            </span>
          </div>
          <div className="mt-1 h-3 rounded-r-[2px] bg-paper-2">
            <div
              className="grow-bar h-3 rounded-r-[2px] bg-accent transition-opacity group-hover:opacity-80"
              style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Vertical columns (e.g. weekly actives, a histogram), per-column tooltip, value on the last cap. */
export function Columns({
  data,
  label,
  xLabel = "Week",
  allLabels = false,
}: {
  data: { label: string; value: number }[];
  label: string;
  /** Heading for the first column of the number table. */
  xLabel?: string;
  /** Label every column (for a few buckets) instead of just the ends. */
  allLabels?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const W = 640;
  const H = 170;
  const pad = { l: 36, b: 22, t: 16 };
  const band = (W - pad.l) / Math.max(1, data.length);
  const bw = Math.min(24, band * 0.6);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W} y1={y(t)} y2={y(t)} stroke="rgb(var(--grayline))" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="rgb(var(--graymute))">
              {fmt(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad.l + band * i + band / 2;
          const top = y(d.value);
          const h = y(0) - top;
          return (
            <g key={d.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} tabIndex={0} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
              <rect x={pad.l + band * i} y={pad.t} width={band} height={H - pad.t - pad.b} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${cx - bw / 2} ${y(0)} V${top + 4} Q${cx - bw / 2} ${top} ${cx - bw / 2 + 4} ${top} H${cx + bw / 2 - 4} Q${cx + bw / 2} ${top} ${cx + bw / 2} ${top + 4} V${y(0)} Z`}
                  fill="rgb(var(--accent))"
                  opacity={hover === null || hover === i ? 1 : 0.55}
                  className="grow-col"
                />
              )}
              {(hover === i || i === data.length - 1 || allLabels) && (
                <text x={cx} y={top - 5} textAnchor="middle" fontSize="11" fontWeight="600" fill="rgb(var(--ink))">
                  {fmt(d.value)}
                </text>
              )}
              {(allLabels || i === 0 || i === data.length - 1) && (
                <text x={cx} y={H - 6} textAnchor="middle" fontSize="11" fill="rgb(var(--graymute))">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <Table head={[xLabel, label]} rows={data.map((d) => [d.label, fmt(d.value)])} />
    </div>
  );
}

/** Retention cohorts: one hue, light to dark, with a scale legend and a tooltip per cell. */
export function CohortHeatmap({ cohorts }: { cohorts: { week: string; size: number; retained: (number | null)[] }[] }) {
  const [tip, setTip] = useState<string | null>(null);
  const weeks = cohorts[0]?.retained.length ?? 0;
  const body = useMemo(() => cohorts, [cohorts]);
  if (!cohorts.length) return <p className="text-sm text-graytext">No sign-ups in this period yet.</p>;
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-separate border-spacing-[2px] text-xs">
          <thead>
            <tr className="text-graytext">
              <th className="px-2 py-1 text-left font-medium">Signed up (week of)</th>
              <th className="px-2 py-1 text-right font-medium">Students</th>
              {Array.from({ length: weeks }, (_, k) => (
                <th key={k} className="px-1 py-1 font-medium">
                  Wk {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((c) => (
              <tr key={c.week}>
                <td className="whitespace-nowrap px-2 py-1">{shortDay(c.week)}</td>
                <td className="px-2 py-1 text-right tabular-nums">{c.size}</td>
                {c.retained.map((r, k) => (
                  <td
                    key={k}
                    tabIndex={r === null ? -1 : 0}
                    onPointerEnter={() => r !== null && setTip(`${shortDay(c.week)} cohort, week ${k}: ${fmt(r, "pct")} active`)}
                    onFocus={() => r !== null && setTip(`${shortDay(c.week)} cohort, week ${k}: ${fmt(r, "pct")} active`)}
                    onPointerLeave={() => setTip(null)}
                    className="h-8 min-w-[40px] rounded-[2px] text-center tabular-nums"
                    style={
                      r === null
                        ? { background: "transparent" }
                        : { background: `rgb(var(--accent) / ${0.08 + r * 0.92})`, color: r > 0.5 ? "rgb(var(--on-accent))" : "rgb(var(--ink))" }
                    }
                  >
                    {r === null ? "" : fmt(r, "pct")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-graytext">
        <span aria-live="polite">{tip ?? "Share of each week's new students who were active N weeks later."}</span>
        <span className="flex items-center gap-1">
          0%
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((v) => (
            <span key={v} className="inline-block h-3 w-4 rounded-[2px]" style={{ background: `rgb(var(--accent) / ${0.08 + v * 0.92})` }} />
          ))}
          100%
        </span>
      </div>
    </div>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hourName = (h: number) => (h === 0 ? "12am" : h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`);

/** When things happen: IST weekday by hour, one hue from light to dark, a tooltip per cell. */
export function WeekHourHeatmap({ grid, label }: { grid: number[][]; label: string }) {
  const [tip, setTip] = useState<string | null>(null);
  const max = Math.max(1, ...grid.flat());
  const total = grid.flat().reduce((n, v) => n + v, 0);
  let best = { d: 0, h: 0, v: 0 };
  grid.forEach((row, d) => row.forEach((v, h) => v > best.v && (best = { d, h, v })));
  if (!total) return <p className="text-sm text-graytext">Nothing recorded in this period yet.</p>;
  const shade = (v: number) => (v ? `rgb(var(--accent) / ${0.12 + (0.88 * v) / max})` : "rgb(var(--paper-2))");
  return (
    <div>
      <p className="mb-3 text-sm">
        Busiest: <span className="font-semibold">{DAYS[best.d]} {hourName(best.h)}</span>
        <span className="text-graytext"> ({fmt(best.v)} of {fmt(total)})</span>
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] table-fixed border-separate border-spacing-[2px] text-xs" aria-label={`${label} by day and hour, India time`}>
          <thead>
            <tr className="text-graymute">
              <th className="w-10" />
              {Array.from({ length: 24 }, (_, h) => (
                <th key={h} className="whitespace-nowrap px-0 text-left font-medium">
                  {h % 3 === 0 ? hourName(h) : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row, d) => (
              <tr key={DAYS[d]}>
                <th className="pr-2 text-left font-medium text-graytext">{DAYS[d]}</th>
                {row.map((v, h) => {
                  const text = `${DAYS[d]} ${hourName(h)}: ${fmt(v)} ${label.toLowerCase()}`;
                  return (
                    <td
                      key={h}
                      tabIndex={v ? 0 : -1}
                      aria-label={text}
                      onPointerEnter={() => setTip(text)}
                      onFocus={() => setTip(text)}
                      onPointerLeave={() => setTip(null)}
                      className="h-6 min-w-[20px] rounded-[2px]"
                      style={{ background: shade(v) }}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-graytext">
        <span aria-live="polite">{tip ?? "India time. Darker means more."}</span>
        <span className="flex items-center gap-1">
          Fewer
          {[0.15, 0.35, 0.55, 0.75, 1].map((v) => (
            <span key={v} className="inline-block h-3 w-4 rounded-[2px]" style={{ background: `rgb(var(--accent) / ${0.12 + 0.88 * v})` }} />
          ))}
          More
        </span>
      </div>
      <Table
        head={["Day", "Total", "Busiest hour"]}
        rows={grid.map((row, d) => {
          const top = row.reduce((bi, v, i) => (v > row[bi] ? i : bi), 0);
          const sum = row.reduce((n, v) => n + v, 0);
          return [DAYS[d], fmt(sum), sum ? hourName(top) : "–"];
        })}
      />
    </div>
  );
}
