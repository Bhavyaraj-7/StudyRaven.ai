import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Our type scale (tailwind.config.ts fontSize) and radii. Without this,
// tailwind-merge reads text-h3 as a colour and silently drops it when a
// colour class like text-accent is merged in.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "title", "h3", "h2", "h1", "hero", "body"] }],
      rounded: [{ rounded: ["pill", "object", "input", "paper"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function daysUntil(date: string | Date | null | undefined) {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = d.getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

/** Time-of-day greeting in India time: on Vercel the server clock is UTC. */
export function greeting(now: Date = new Date()) {
  const hour = new Date(now.getTime() + 5.5 * 3_600_000).getUTCHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
