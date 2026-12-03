import Link from "next/link";
import { ArrowRight, Check, Flame } from "lucide-react";
import type { TodayItem } from "@/lib/today";
import { cn } from "@/lib/utils";

/**
 * Home's first card: what to do today, in order, ticked by what the
 * student actually did. Duolingo's daily habit, built from their own marks.
 */
export default function TodayPlan({
  items,
  done,
  minutesLeft,
  streak,
  activeToday,
}: {
  items: TodayItem[];
  done: number;
  minutesLeft: number;
  streak: number;
  activeToday: boolean;
}) {
  const all = done === items.length;
  return (
    <section className="rise-in mt-6 rounded-object border border-grayline bg-paper p-5 shadow-card" aria-labelledby="today-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="today-title" className="text-title font-semibold">
            Today
          </h2>
          <p className="mt-0.5 text-sm text-graytext">
            {all ? "All done for today. Nice work." : `${done} of ${items.length} done · about ${minutesLeft} minutes left`}
          </p>
        </div>
        {streak > 0 && (
          <span className={cn("inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-sm font-semibold", activeToday ? "border-accent bg-accent text-on-accent" : "border-accent/40 text-accent")}>
            <Flame className="h-4 w-4" aria-hidden />
            {activeToday ? `${streak}-day streak` : `Keep your ${streak}-day streak`}
          </span>
        )}
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-pill bg-paper-2" aria-hidden>
        <div className="h-full rounded-pill bg-accent transition-[width] duration-large" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>

      <ol className="mt-4 divide-y divide-grayline">
        {items.map((item, i) => (
          <li key={item.key} className="rise-in" style={{ "--delay": `${i * 70}ms` } as React.CSSProperties}>
            <Link href={item.href} className="group flex items-center gap-4 py-3">
              <span
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center rounded-pill border-[1.5px]",
                  item.done ? "pop-in border-accent bg-accent text-on-accent" : "border-control-line text-graymute",
                )}
              >
                {item.done ? <Check className="h-4 w-4" aria-hidden /> : <span className="text-sm font-semibold">{i + 1}</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block font-semibold", item.done && "text-graytext")}>
                  {item.title}
                  <span className="sr-only">{item.done ? " (done)" : ""}</span>
                </span>
                <span className="block text-sm text-graytext">{item.detail}</span>
              </span>
              {!item.done && item.minutes > 0 && <span className="hidden shrink-0 text-sm text-graymute sm:block">{item.minutes} min</span>}
              <ArrowRight className="nudge h-4 w-4 shrink-0 text-accent" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
