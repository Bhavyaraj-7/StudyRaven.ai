import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The StudyRavenAI raven in a mortarboard (the founder's artwork, cut out to a
 * transparent PNG). The raven is black, so on dark surfaces it sits on a
 * light tile: always when `onDark`, and in dark mode everywhere else.
 */
export default function LogoMark({
  size = 28,
  onDark = false,
  label,
  className,
}: {
  size?: number;
  /** The surface behind it is dark even in light mode (e.g. the footer). */
  onDark?: boolean;
  /** Name it when it stands alone; leave empty when "StudyRavenAI" is next to it. */
  label?: string;
  className?: string;
}) {
  const inner = Math.round(size * 0.9);
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-input",
        onDark ? "bg-on-inverse" : "dark:bg-on-inverse",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Image src="/brand/studyraven-logo-128.png" alt={label ?? ""} width={inner} height={inner} unoptimized priority />
    </span>
  );
}
