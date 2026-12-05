"use client";

import { useEffect, useRef } from "react";

/**
 * The Ink Crew (§5.6): seven original characters drawn as if with a pen, a
 * 2.5 px rounded ink stroke and flat fills from their area colour, no
 * gradients. One component, so every character shares the same face, arms
 * and pose logic and the API stays stable if an illustrator redraws them:
 *
 *   <Crew name="bolt" pose="cheer" size={96} />
 *
 * Parts carry data-part names (body, eyes, arm-left, arm-right, extras) so
 * CSS can animate them: a slow breath and a blink every 4 to 7 seconds,
 * only while on screen, never under reduced motion. Characters are always
 * aria-hidden; anything they say goes in real text beside them (CrewSays).
 */
import type { CrewName, Pose } from "./types";

export type { CrewName, Pose };

const INK = "rgb(var(--ink))";
const PAPER = "rgb(var(--paper))";
// Stay dark / light in both themes (Rook is a black raven even in dark mode).
const DARK = "rgb(var(--inverse))";
const LIGHT = "rgb(var(--on-inverse))";
const area = (a: string, tone: "deep" | "bright" | "tint") => `rgb(var(--area-${a}-${tone}))`;
const S = { stroke: INK, strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, vectorEffect: "non-scaling-stroke" as const };

type P = [number, number];
interface Spec {
  area: string;
  /** Face centre, gap between eyes, eye radius, mouth height. */
  face: { c: P; gap: number; eye: number; mouthY: number; sclera?: boolean };
  /** Shoulders for the arms; null for a character with no arms (Wing). */
  arms: { l: P; r: P; colour: string; width?: number; outline?: boolean } | null;
  /** Top of the head, for the "oops" hand and the sleep z's. */
  top: P;
  body: (pose: Pose) => React.ReactNode;
  /** Optional face override (Rook's beak replaces a mouth). */
  mouth?: (pose: Pose) => React.ReactNode;
  blink: number;
}

/* ---------- shared parts ---------- */

function Eyes({ spec, pose }: { spec: Spec; pose: Pose }) {
  const { c, gap, eye, sclera } = spec.face;
  const xs = [c[0] - gap / 2, c[0] + gap / 2];
  const happy = pose === "cheer" || pose === "celebrate-big";
  if (pose === "sleep") {
    return (
      <g data-part="eyes">
        {xs.map((x) => (
          <path key={x} d={`M${x - eye} ${c[1]} Q${x} ${c[1] + eye} ${x + eye} ${c[1]}`} fill="none" {...S} stroke={sclera ? LIGHT : INK} />
        ))}
      </g>
    );
  }
  if (happy) {
    return (
      <g data-part="eyes">
        {xs.map((x) => (
          <path key={x} d={`M${x - eye} ${c[1] + 1} Q${x} ${c[1] - eye * 1.2} ${x + eye} ${c[1] + 1}`} fill="none" {...S} stroke={sclera ? LIGHT : INK} />
        ))}
      </g>
    );
  }
  const look: P = pose === "think" ? [1.4, -1.6] : pose === "point" ? [1.6, 0] : [0, 0];
  return (
    <g data-part="eyes">
      {xs.map((x) => (
        <g key={x}>
          {sclera && <circle cx={x} cy={c[1]} r={eye * 1.55} fill={LIGHT} />}
          <circle cx={x + look[0]} cy={c[1] + look[1]} r={eye} fill={sclera ? DARK : INK} />
          <circle cx={x + look[0] - eye * 0.35} cy={c[1] + look[1] - eye * 0.35} r={eye * 0.34} fill={sclera ? LIGHT : PAPER} />
        </g>
      ))}
      {pose === "oops" &&
        xs.map((x, i) => (
          <path key={`b${x}`} d={i === 0 ? `M${x - eye * 1.3} ${c[1] - eye * 2.2} L${x + eye} ${c[1] - eye * 2.9}` : `M${x - eye} ${c[1] - eye * 2.9} L${x + eye * 1.3} ${c[1] - eye * 2.2}`} fill="none" {...S} stroke={sclera ? LIGHT : INK} />
        ))}
    </g>
  );
}

function Mouth({ spec, pose }: { spec: Spec; pose: Pose }) {
  if (spec.mouth) return <>{spec.mouth(pose)}</>;
  const x = spec.face.c[0];
  const y = spec.face.mouthY;
  const w = spec.face.gap * 0.42;
  if (pose === "wave" || pose === "cheer" || pose === "celebrate-big") {
    return <path d={`M${x - w} ${y - 1} Q${x} ${y + w * 1.4} ${x + w} ${y - 1} Z`} fill={INK} {...S} />;
  }
  if (pose === "think") return <path d={`M${x - w * 0.2} ${y + 1} L${x + w * 0.9} ${y - 0.5}`} fill="none" {...S} />;
  if (pose === "oops") return <path d={`M${x - w * 0.8} ${y + 1} Q${x - w * 0.4} ${y - 1.5} ${x} ${y + 1} T${x + w * 0.8} ${y + 1}`} fill="none" {...S} />;
  if (pose === "sleep") return <circle cx={x} cy={y + 1} r={2} fill={INK} />;
  return <path d={`M${x - w * 0.8} ${y} Q${x} ${y + w * 0.8} ${x + w * 0.8} ${y}`} fill="none" {...S} />;
}

function Arms({ spec, pose }: { spec: Spec; pose: Pose }) {
  if (!spec.arms) return null;
  const { l, r, colour, width = 2.5, outline = false } = spec.arms;
  const { c, mouthY } = spec.face;
  const hand = (p: P) => <circle cx={p[0]} cy={p[1]} r={outline ? width / 2 + 1 : 3.4} fill={colour} {...S} />;
  const arm = (part: string, d: string, end: P) => (
    <g data-part={part}>
      {outline && <path d={d} fill="none" {...S} strokeWidth={width + 2.5} />}
      <path d={d} fill="none" {...S} stroke={outline ? colour : INK} strokeWidth={width} />
      {hand(end)}
    </g>
  );
  const down = (s: P, dir: number): [string, P] => {
    const e: P = [s[0] + dir * 7, s[1] + 15];
    return [`M${s[0]} ${s[1]} Q${s[0] + dir * 6} ${s[1] + 6} ${e[0]} ${e[1]}`, e];
  };
  const up = (s: P, dir: number): [string, P] => {
    const e: P = [s[0] + dir * 12, s[1] - 17];
    return [`M${s[0]} ${s[1]} Q${s[0] + dir * 12} ${s[1] - 2} ${e[0]} ${e[1]}`, e];
  };
  let left = down(l, -1);
  let right = down(r, 1);
  if (pose === "wave") right = up(r, 1);
  if (pose === "cheer" || pose === "celebrate-big") {
    left = up(l, -1);
    right = up(r, 1);
  }
  if (pose === "point") right = [`M${r[0]} ${r[1]} L${r[0] + 20} ${r[1] - 3}`, [r[0] + 20, r[1] - 3]];
  if (pose === "think") {
    const chin: P = [c[0] + spec.face.gap * 0.3, mouthY + 7];
    right = [`M${r[0]} ${r[1]} Q${r[0] + 4} ${r[1] + 12} ${chin[0]} ${chin[1]}`, chin];
  }
  if (pose === "oops") {
    const head: P = [spec.top[0] + 10, spec.top[1] + 4];
    right = [`M${r[0]} ${r[1]} Q${r[0] + 12} ${r[1] - 14} ${head[0]} ${head[1]}`, head];
  }
  if (pose === "sleep") {
    left = [`M${l[0]} ${l[1]} L${l[0] + 2} ${l[1] + 10}`, [l[0] + 2, l[1] + 10]];
    right = [`M${r[0]} ${r[1]} L${r[0] - 2} ${r[1] + 10}`, [r[0] - 2, r[1] + 10]];
  }
  return (
    <>
      {arm("arm-left", left[0], left[1])}
      {arm("arm-right", right[0], right[1])}
    </>
  );
}

function Extras({ spec, pose }: { spec: Spec; pose: Pose }) {
  const [tx, ty] = spec.top;
  const tint = area(spec.area, "bright");
  if (pose === "sleep") {
    const z = (x: number, y: number, s: number) => `M${x} ${y} h${s} l${-s} ${s} h${s}`;
    return (
      <g data-part="extras" fill="none" {...S}>
        <path d={z(tx + 18, ty - 4, 7)} />
        <path d={z(tx + 29, ty - 14, 5)} />
      </g>
    );
  }
  if (pose === "think") {
    return (
      <g data-part="extras" fill={PAPER} {...S}>
        <circle cx={tx + 20} cy={ty + 2} r={2.2} />
        <circle cx={tx + 27} cy={ty - 6} r={3.2} />
        <circle cx={tx + 36} cy={ty - 16} r={4.6} />
      </g>
    );
  }
  if (pose === "wave" && spec.arms) {
    const [rx, ry] = spec.arms.r;
    return (
      <g data-part="extras" fill="none" {...S}>
        <path d={`M${rx + 20} ${ry - 26} q4 4 2 9`} />
        <path d={`M${rx + 25} ${ry - 20} q3 3 1 7`} />
      </g>
    );
  }
  if (pose === "oops") return <path data-part="extras" d={`M${tx - 16} ${ty + 8} q-4 6 0 8 q4 -2 0 -8 Z`} fill={area(spec.area, "tint")} {...S} />;
  if (pose === "celebrate-big") {
    const bits: [number, number, number][] = [[14, 30, 20], [100, 26, -25], [20, 96, 35], [104, 92, -15], [60, 6, 10], [8, 62, 50], [112, 58, -40]];
    return (
      <g data-part="extras">
        {bits.map(([x, y, a], i) => (
          <rect key={i} x={x - 4} y={y - 2} width={8} height={4} rx={1} transform={`rotate(${a} ${x} ${y})`} fill={i % 2 ? tint : INK} />
        ))}
      </g>
    );
  }
  return null;
}

/* ---------- the cast ---------- */

const CAST: Record<CrewName, Spec> = {
  // Rook: the raven from the logo, in a mortarboard. Lead of Study & mocks.
  rook: {
    area: "study",
    blink: 4.3,
    face: { c: [57, 50], gap: 14, eye: 2.6, mouthY: 60, sclera: true },
    arms: { l: [36, 76], r: [82, 74], colour: DARK, width: 6, outline: true },
    top: [60, 22],
    mouth: (pose) => {
      const open = pose === "wave" || pose === "cheer" || pose === "celebrate-big";
      return (
        <g data-part="beak">
          <path d="M48 56 C40 57 33 60 27 65 C35 63 42 62 51 61 Z" fill={DARK} {...S} />
          {open ? <path d="M49 62 C42 64 37 67 33 71 C40 70 45 68 51 65 Z" fill={DARK} {...S} /> : null}
          <path d="M33 62 C38 60 43 59 48 59" fill="none" stroke={LIGHT} strokeWidth={1} strokeLinecap="round" />
        </g>
      );
    },
    body: (pose) => (
      <>
        <ellipse cx="60" cy="82" rx="24" ry="26" fill={DARK} {...S} />
        <circle cx="60" cy="50" r="21" fill={DARK} {...S} />
        <path d="M50 104 v6 M54 104 v6 M66 104 v6 M70 104 v6" fill="none" {...S} strokeWidth={2} />
        <g data-part="cap" transform={pose === "oops" ? "rotate(-8 60 30)" : undefined}>
          <path d="M44 34 h32 v-7 h-32 Z" fill={PAPER} {...S} />
          <path d="M30 26 L60 15 L90 26 L60 36 Z" fill={PAPER} {...S} />
          <path d="M60 26 L86 28 L88 42" fill="none" {...S} stroke={area("study", "bright")} />
          <rect x="85" y="41" width="6" height="9" rx="2" fill={area("study", "bright")} {...S} />
        </g>
      </>
    ),
  },
  // Bolt: a small round robot with a pencil antenna. Compete.
  bolt: {
    area: "compete",
    blink: 5.1,
    face: { c: [60, 63], gap: 16, eye: 3.2, mouthY: 72 },
    arms: { l: [31, 72], r: [89, 72], colour: area("compete", "bright") },
    top: [60, 40],
    body: () => (
      <>
        <rect x="31" y="40" width="58" height="56" rx="18" fill={area("compete", "bright")} {...S} />
        <rect x="39" y="50" width="42" height="32" rx="11" fill={PAPER} {...S} />
        <rect x="56.5" y="20" width="7" height="18" rx="1.5" fill={PAPER} {...S} />
        <path d="M56.5 20 L60 12 L63.5 20 Z" fill={INK} {...S} />
        <path d="M56.5 33 h7" fill="none" {...S} />
        <rect x="40" y="96" width="12" height="8" rx="3" fill={INK} {...S} />
        <rect x="68" y="96" width="12" height="8" rx="3" fill={INK} {...S} />
      </>
    ),
  },
  // Sprout: a seedling in a pencil-pot; leaves grow as a profile fills. Profile.
  sprout: {
    area: "profile",
    blink: 6.2,
    face: { c: [60, 86], gap: 16, eye: 3, mouthY: 95 },
    arms: { l: [39, 86], r: [81, 86], colour: area("profile", "bright") },
    top: [60, 40],
    body: (pose) => (
      <>
        <path d="M60 72 C60 62 60 54 60 46" fill="none" {...S} />
        <g data-part="leaves" transform={pose === "cheer" || pose === "celebrate-big" ? "rotate(-6 60 50)" : undefined}>
          <path d="M60 52 C50 40 38 42 34 48 C40 56 52 56 60 52 Z" fill={area("profile", "bright")} {...S} />
          <path d="M60 48 C68 34 82 34 86 40 C80 50 68 52 60 48 Z" fill={area("profile", "bright")} {...S} />
        </g>
        <path d="M36 72 L84 72 L78 108 L42 108 Z" fill={area("profile", "tint")} {...S} />
        <path d="M48 74 V107 M60 74 V107 M72 74 V107" fill="none" {...S} strokeWidth={1.2} opacity={0.5} />
        <path d="M36 72 L42 64 L48 72 L54 64 L60 72 L66 64 L72 72 L78 64 L84 72 Z" fill={PAPER} {...S} />
      </>
    ),
  },
  // Quill: a fountain pen with a scarf; asks questions, never writes for you. Essays.
  quill: {
    area: "essays",
    blink: 5.6,
    face: { c: [60, 68], gap: 13, eye: 2.8, mouthY: 77 },
    arms: { l: [46, 74], r: [74, 74], colour: area("essays", "bright") },
    top: [60, 22],
    body: () => (
      <>
        <rect x="46" y="22" width="28" height="70" rx="13" fill={area("essays", "bright")} {...S} />
        <path d="M46 42 H74" fill="none" {...S} />
        <path d="M72 26 V40" fill="none" {...S} strokeWidth={3} />
        <path d="M49 92 L71 92 L60 113 Z" fill={PAPER} {...S} />
        <path d="M60 99 V110" fill="none" {...S} strokeWidth={1.5} />
        <circle cx="60" cy="98" r="1.6" fill={INK} />
        <rect x="42" y="48" width="36" height="9" rx="4" fill={area("study", "deep")} {...S} />
        <path d="M70 56 C74 62 72 66 78 72 L72 74 C68 68 68 62 64 57" fill={area("study", "deep")} {...S} />
      </>
    ),
  },
  // Spark: a folded-paper star; bold, rehearses with you. Pitch.
  spark: {
    area: "pitch",
    blink: 4.8,
    face: { c: [60, 66], gap: 14, eye: 2.9, mouthY: 75 },
    arms: { l: [33, 70], r: [87, 70], colour: area("pitch", "bright") },
    top: [60, 26],
    body: () => {
      const pts: P[] = Array.from({ length: 10 }, (_, i) => {
        const a = (-90 + i * 36) * (Math.PI / 180);
        const rr = i % 2 ? 19 : 42;
        return [60 + rr * Math.cos(a), 68 + rr * Math.sin(a)];
      });
      return (
        <>
          <path d={`M${pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join(" L")} Z`} fill={area("pitch", "bright")} {...S} />
          {pts
            .filter((_, i) => i % 2 === 0)
            .map((p, i) => (
              <path key={i} d={`M60 68 L${p[0].toFixed(1)} ${p[1].toFixed(1)}`} fill="none" {...S} strokeWidth={1.2} opacity={0.45} />
            ))}
        </>
      );
    },
  },
  // Nova: a firefly whose glow grows with your streak. Streaks & achievements.
  nova: {
    area: "streak",
    blink: 6.6,
    face: { c: [56, 56], gap: 13, eye: 2.8, mouthY: 65 },
    arms: { l: [38, 66], r: [74, 66], colour: area("streak", "bright") },
    top: [56, 34],
    body: (pose) => {
      const big = pose === "celebrate-big";
      return (
        <>
          <g data-part="glow">
            <circle cx="62" cy="92" r={big ? 34 : 22} fill={area("streak", "bright")} opacity={0.18} />
            <circle cx="62" cy="92" r={big ? 24 : 16} fill={area("streak", "bright")} opacity={0.35} />
            <circle cx="62" cy="92" r="11" fill={area("streak", "bright")} {...S} />
          </g>
          <ellipse cx="38" cy="44" rx="14" ry="8" transform="rotate(-30 38 44)" fill={PAPER} {...S} />
          <ellipse cx="76" cy="42" rx="14" ry="8" transform="rotate(30 76 42)" fill={PAPER} {...S} />
          <ellipse cx="56" cy="62" rx="20" ry="22" fill={area("streak", "tint")} {...S} />
          <path d="M50 41 C46 32 42 28 38 28 M62 41 C66 32 70 28 74 28" fill="none" {...S} />
          <circle cx="37" cy="28" r="2.4" fill={INK} />
          <circle cx="75" cy="28" r="2.4" fill={INK} />
        </>
      );
    },
  },
  // Wing: a paper plane, the friendly messenger. Parents & notifications.
  wing: {
    area: "parents",
    blink: 5.3,
    face: { c: [56, 60], gap: 12, eye: 2.6, mouthY: 68 },
    arms: null,
    top: [60, 36],
    body: (pose) => (
      <g transform={pose === "oops" ? "rotate(10 60 60)" : pose === "cheer" || pose === "celebrate-big" ? "translate(0 -4) rotate(-6 60 60)" : undefined}>
        <path d="M14 64 L106 34 L52 78 Z" fill={PAPER} {...S} />
        <path d="M52 78 L106 34 L62 92 Z" fill={area("parents", "tint")} {...S} />
        <path d="M52 78 L58 70" fill="none" {...S} strokeWidth={1.5} />
        {pose === "wave" || pose === "point" ? <path d="M12 82 C4 80 4 92 12 90 C18 88 16 98 8 98" fill="none" {...S} strokeDasharray="3 4" /> : null}
      </g>
    ),
  },
};

export default function Crew({
  name,
  pose = "idle",
  size = 96,
  className,
}: {
  name: CrewName;
  pose?: Pose;
  size?: number;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const spec = CAST[name];

  // Idle motion only while on screen (§5.6).
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-visible", e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const lift = pose === "cheer" || pose === "celebrate-big" ? "translate(0 -3)" : pose === "think" ? "rotate(-3 60 70)" : undefined;
  return (
    <svg
      ref={ref}
      data-crew={name}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden
      className={`crew ${className ?? ""}`}
      style={{ "--blink": `${spec.blink}s`, overflow: "visible" } as React.CSSProperties}
    >
      <g data-part="body" transform={lift}>
        {spec.body(pose)}
        <Arms spec={spec} pose={pose} />
        <Eyes spec={spec} pose={pose} />
        <Mouth spec={spec} pose={pose} />
      </g>
      <Extras spec={spec} pose={pose} />
    </svg>
  );
}
