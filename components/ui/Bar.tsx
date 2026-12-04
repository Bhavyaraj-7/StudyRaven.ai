import { cn } from "@/lib/utils";

type Props = Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> & {
  /** 0 to 1. */
  value: number;
  /** Classes for the fill, e.g. its colour. */
  fill?: string;
  fillStyle?: React.CSSProperties;
};

/**
 * A thin progress bar. The fill slides with a transform instead of changing
 * width, so the page never re-lays out while it moves, and the track clips it
 * so the rounded end keeps its shape at every value. Pass role="progressbar"
 * and its aria values when the bar is the only place the number is shown.
 */
export default function Bar({ value, fill = "bg-accent", fillStyle, className, ...rest }: Props) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <span aria-hidden={rest.role ? undefined : true} {...rest} className={cn("block h-1.5 overflow-hidden rounded-pill bg-paper-2", className)}>
      <span
        className={cn("block h-full w-full rounded-pill transition-transform duration-medium ease-out", fill)}
        style={{ transform: `translateX(${(v - 1) * 100}%)`, ...fillStyle }}
      />
    </span>
  );
}
