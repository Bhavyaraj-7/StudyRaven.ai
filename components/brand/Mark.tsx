import { useId } from "react";

/**
 * The StudyRaven mark (§5.5): a raven made from one examiner's tick. Three
 * options for the founder to choose from; each comes in two weights and is
 * a single colour (currentColor), so it works as ink on paper or paper on
 * ink. The eye is a true hole (an SVG mask), not a painted dot.
 */
export type MarkOption = "beak" | "perch" | "stamp";
export type MarkWeight = "regular" | "bold";

const STROKE: Record<MarkWeight, number> = { regular: 10, bold: 14 };

type P = [number, number];
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k];
const unit = (a: P, b: P): P => {
  const d: P = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(d[0], d[1]);
  return [d[0] / l, d[1] / l];
};
const pts = (...p: P[]) => p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

interface Geometry {
  stroke: string;
  t: number;
  fills: { kind: "circle"; c: P; r: number }[];
  polys: string[];
  eye: { c: P; r: number };
  ring?: string;
}

const rot = (u: P, deg: number): P => {
  const a = (deg * Math.PI) / 180;
  return [u[0] * Math.cos(a) - u[1] * Math.sin(a), u[0] * Math.sin(a) + u[1] * Math.cos(a)];
};

/** A small round head at the end of the tick's long arm, with a raven's beak angled slightly down. */
function headAndBeak(at: P, u: P, t: number, headScale: number, beakScale: number) {
  const r = t * headScale;
  const ub = rot(u, 22);
  const nb: P = [-ub[1], ub[0]];
  const base = add(at, ub, r * 0.3);
  return {
    head: { kind: "circle" as const, c: at, r },
    beak: pts(add(base, nb, -r * 0.72), add(at, ub, r + t * beakScale), add(base, nb, r * 0.5)),
    eye: { c: add(add(at, nb, -r * 0.32), ub, r * 0.05), r: t * 0.2 },
  };
}

/** Option A: the tick's long arm ends in a small raven head and beak. Tick first, bird second. */
function beak(t: number): Geometry {
  const p0: P = [14, 58];
  const p1: P = [38, 82];
  const p2: P = [76, 38];
  const h = headAndBeak(p2, unit(p1, p2), t, 0.82, 1.55);
  return {
    t,
    stroke: `M${p0} L${p1} L${p2}`,
    fills: [{ kind: "circle", c: p0, r: t / 2 }, h.head],
    polys: [h.beak],
    eye: h.eye,
  };
}

/** Option B: a round head on the tick's long arm, heavy beak forward, tail as the short arm. Bird first. */
function perch(t: number): Geometry {
  const p0: P = [12, 54];
  const p1: P = [34, 78];
  const head: P = [64, 38];
  const r = t * 1.08;
  const p2 = add(head, unit(head, p1), r * 0.55);
  const h = headAndBeak(head, [1, -0.12], t, 1.08, 2.0);
  return {
    t,
    stroke: `M${p0} L${p1} L${p2}`,
    fills: [{ kind: "circle", c: p0, r: t / 2 }, { kind: "circle", c: head, r }],
    polys: [h.beak],
    eye: { c: [head[0] + r * 0.18, head[1] - r * 0.3], r: t * 0.24 },
  };
}

/** Option C: the raven tick inside an examiner's stamp ring, its beak breaking out at the top right. */
function stamp(t: number): Geometry {
  const p0: P = [27, 54];
  const p1: P = [43, 70];
  const p2: P = [66, 44];
  const h = headAndBeak(p2, unit(p1, p2), t, 0.75, 2.2);
  const R = 42;
  // Arc from -12° round the long way to -62°, leaving a gap for the beak.
  const a0 = (-12 * Math.PI) / 180;
  const a1 = (-62 * Math.PI) / 180;
  const start: P = [50 + R * Math.cos(a0), 50 + R * Math.sin(a0)];
  const end: P = [50 + R * Math.cos(a1), 50 + R * Math.sin(a1)];
  return {
    t,
    stroke: `M${p0} L${p1} L${p2}`,
    fills: [{ kind: "circle", c: p0, r: t / 2 }, h.head],
    polys: [h.beak],
    eye: h.eye,
    ring: `M${start[0].toFixed(2)},${start[1].toFixed(2)} A${R},${R} 0 1 1 ${end[0].toFixed(2)},${end[1].toFixed(2)}|${t * 0.5}`,
  };
}

const BUILD: Record<MarkOption, (t: number) => Geometry> = { beak, perch, stamp };

export default function Mark({
  option = "beak",
  weight = "regular",
  size = 32,
  title,
  className,
}: {
  option?: MarkOption;
  weight?: MarkWeight;
  size?: number;
  /** Give a title when the mark stands alone (it becomes an image with that name). */
  title?: string;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const g = BUILD[option](STROKE[weight]);
  const [ringPath, ringWidth] = g.ring?.split("|") ?? [];
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      fill="none"
    >
      <mask id={`eye-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <rect width="100" height="100" fill="white" />
        <circle cx={g.eye.c[0]} cy={g.eye.c[1]} r={g.eye.r} fill="black" />
      </mask>
      <g mask={`url(#eye-${id})`} fill="currentColor">
        <path d={g.stroke} stroke="currentColor" strokeWidth={g.t} strokeLinejoin="round" strokeLinecap="butt" fill="none" />
        {g.fills.map((f, i) => (
          <circle key={i} cx={f.c[0]} cy={f.c[1]} r={f.r} />
        ))}
        {g.polys.map((p, i) => (
          <polygon key={i} points={p} strokeLinejoin="round" />
        ))}
        {ringPath && <path d={ringPath} stroke="currentColor" strokeWidth={Number(ringWidth)} strokeLinecap="round" fill="none" />}
      </g>
    </svg>
  );
}

/** Mark + "StudyRaven" wordmark, as used in headers and footers. */
export function Logo({ option = "beak", size = 28, className }: { option?: MarkOption; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-semibold tracking-tight ${className ?? ""}`}>
      <Mark option={option} weight="bold" size={size} />
      <span>StudyRaven</span>
    </span>
  );
}
