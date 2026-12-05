"use client";

import { useState } from "react";
import { ExternalLink, Loader2, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Explainer } from "@/lib/youtube";

/**
 * "Watch a short explainer" for a weak topic. Loads only when asked (each
 * lookup uses YouTube quota) and opens videos on YouTube in a new tab, so no
 * YouTube player or cookies run inside StudyRaven.
 */
export default function ExplainerVideos({
  topic,
  subject,
  tone = "default",
  className,
}: {
  topic: string;
  subject?: string | null;
  /** "inverse" for use on the dark goal card. */
  tone?: "default" | "inverse";
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error" | "off">("idle");
  const [videos, setVideos] = useState<Explainer[]>([]);
  const [error, setError] = useState("");
  const inverse = tone === "inverse";

  async function load() {
    setState("loading");
    try {
      const q = new URLSearchParams({ topic, ...(subject ? { subject } : {}) });
      const res = await fetch(`/api/videos?${q}`);
      const data = (await res.json().catch(() => ({}))) as { videos?: Explainer[]; enabled?: boolean; error?: string };
      if (res.status === 404 && data.enabled === false) return setState("off");
      if (!res.ok) {
        setError(data.error ?? "Videos aren't available right now.");
        return setState("error");
      }
      setVideos(data.videos ?? []);
      setState("done");
    } catch {
      setError("Videos aren't available right now.");
      setState("error");
    }
  }

  if (state === "off") return null;

  if (state === "idle" || state === "loading") {
    return (
      <button
        type="button"
        onClick={load}
        disabled={state === "loading"}
        className={cn(
          "press inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline disabled:opacity-70",
          inverse ? "text-on-inverse" : "text-accent",
          className,
        )}
      >
        {state === "loading" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <PlayCircle className="h-4 w-4" aria-hidden />}
        {state === "loading" ? "Finding videos..." : "Watch a short explainer"}
      </button>
    );
  }

  if (state === "error") {
    return (
      <p role="status" className={cn("text-sm", inverse ? "text-on-inverse/75" : "text-graytext", className)}>
        {error}
      </p>
    );
  }

  if (videos.length === 0) {
    return (
      <p role="status" className={cn("text-sm", inverse ? "text-on-inverse/75" : "text-graytext", className)}>
        No short explainer found for this topic.
      </p>
    );
  }

  return (
    <ul className={cn("space-y-2", className)} aria-label={`Explainer videos for ${topic}`}>
      {videos.map((v) => (
        <li key={v.id}>
          <a
            href={v.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "group flex items-center gap-3 rounded-input p-2 transition-colors",
              inverse ? "hover:bg-on-inverse/10" : "hover:bg-paper-2",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.thumbnail} alt="" loading="lazy" width={96} height={54} className="h-12 w-20 shrink-0 rounded-input object-cover" />
            <span className="min-w-0 flex-1">
              <span className={cn("line-clamp-2 text-sm font-medium", inverse ? "text-on-inverse" : "text-ink")}>{v.title}</span>
              <span className={cn("mt-0.5 block truncate text-xs", inverse ? "text-on-inverse/70" : "text-graymute")}>
                {v.channel}, {v.minutes} min
              </span>
            </span>
            <ExternalLink className={cn("h-4 w-4 shrink-0", inverse ? "text-on-inverse/70" : "text-graymute")} aria-hidden />
            <span className="sr-only"> (opens YouTube in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
