"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StudentRow {
  name: string;
  grade: number | null;
  curriculum: string | null;
  joined: string;
  source: string;
  pro: boolean;
  mocks: number;
  avgScore: number | null;
  lastActive: string | null;
  wonBack: number;
}

type Key = keyof StudentRow;
const COLS: { key: Key; label: string; num?: boolean }[] = [
  { key: "name", label: "Name" },
  { key: "grade", label: "Grade", num: true },
  { key: "curriculum", label: "Board" },
  { key: "joined", label: "Joined" },
  { key: "source", label: "Came from" },
  { key: "pro", label: "Plan" },
  { key: "mocks", label: "Mocks", num: true },
  { key: "avgScore", label: "Avg score", num: true },
  { key: "lastActive", label: "Last active" },
  { key: "wonBack", label: "Marks won back", num: true },
];
const PAGE = 100;
const DAY = 86_400_000;

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
function ago(iso: string | null): string {
  if (!iso) return "Not yet";
  const days = Math.floor((Date.now() - Date.parse(iso)) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return date(iso);
}

/** Every student, searchable and sortable by any column. Admins only; nothing here is exported. */
export default function StudentTable({ rows }: { rows: StudentRow[] }) {
  const [q, setQ] = useState("");
  const [plan, setPlan] = useState<"all" | "pro" | "free" | "inactive">("all");
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "joined", dir: -1 });
  const [shown, setShown] = useState(PAGE);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const cutoff = Date.now() - 14 * DAY;
    const out = rows.filter(
      (r) =>
        (!needle || r.name.toLowerCase().includes(needle)) &&
        (plan === "all" ||
          (plan === "pro" && r.pro) ||
          (plan === "free" && !r.pro) ||
          (plan === "inactive" && (!r.lastActive || Date.parse(r.lastActive) < cutoff))),
    );
    const val = (r: StudentRow) => {
      const v = r[sort.key];
      return v === null || v === undefined ? null : typeof v === "boolean" ? Number(v) : v;
    };
    return out.sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1; // blanks always last
      if (y === null) return -1;
      return (typeof x === "string" ? x.localeCompare(String(y)) : (x as number) - (y as number)) * sort.dir;
    });
  }, [rows, q, plan, sort]);

  const toggle = (key: Key) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "name" || key === "source" || key === "curriculum" ? 1 : -1 }));
    setShown(PAGE);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Search by name</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graymute" aria-hidden />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShown(PAGE);
            }}
            placeholder="Search by name"
            className="w-full rounded-input border border-control-line bg-paper py-2 pl-9 pr-3 text-sm"
          />
        </label>
        <div role="group" aria-label="Filter" className="flex flex-wrap gap-1">
          {(
            [
              ["all", "Everyone"],
              ["pro", "Pro"],
              ["free", "Free"],
              ["inactive", "Not active in 14 days"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={plan === v}
              onClick={() => {
                setPlan(v);
                setShown(PAGE);
              }}
              className={cn(
                "rounded-pill border px-3 py-1.5 text-sm font-medium transition-colors",
                plan === v ? "border-accent bg-accent text-on-accent" : "border-grayline bg-paper text-graytext hover:text-ink",
              )}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm text-graytext" aria-live="polite">
        {list.length.toLocaleString("en-IN")} {list.length === 1 ? "student" : "students"}
      </p>
      <div className="mt-2 overflow-x-auto rounded-input border border-grayline">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-paper-2 text-graytext">
            <tr>
              {COLS.map((c) => {
                const on = sort.key === c.key;
                return (
                  <th key={c.key} aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn("px-3 py-2 font-medium", c.num && "text-right")}>
                    <button type="button" onClick={() => toggle(c.key)} className={cn("inline-flex items-center gap-1 hover:text-ink", on && "text-ink")}>
                      {c.label}
                      {on && (sort.dir === 1 ? <ArrowUp className="h-3.5 w-3.5" aria-hidden /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden />)}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {list.slice(0, shown).map((r, i) => (
              <tr key={i} className="border-t border-grayline">
                <td className="px-3 py-2 font-medium">{r.name}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.grade ?? "–"}</td>
                <td className="px-3 py-2">{r.curriculum ?? "–"}</td>
                <td className="whitespace-nowrap px-3 py-2">{date(r.joined)}</td>
                <td className="px-3 py-2">{r.source}</td>
                <td className="px-3 py-2">
                  {r.pro ? <span className="rounded-pill bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">Pro</span> : <span className="text-graytext">Free</span>}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{r.mocks}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.avgScore === null ? "–" : `${Math.round(r.avgScore * 100)}%`}</td>
                <td className="whitespace-nowrap px-3 py-2">{ago(r.lastActive)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.wonBack}</td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={COLS.length} className="px-3 py-6 text-center text-graytext">
                  No students match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="mt-3 rounded-pill border border-grayline bg-paper px-4 py-2 text-sm font-medium hover:text-ink">
          Show {Math.min(PAGE, list.length - shown)} more
        </button>
      )}
    </div>
  );
}
