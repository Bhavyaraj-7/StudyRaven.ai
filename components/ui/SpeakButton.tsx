"use client";

import { useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { pickVoice, speechChunks } from "@/lib/speech";

/**
 * Reads text aloud with the browser's own voice. Hidden where the browser has
 * no speech. Stops when the text changes (next card) or the button goes away.
 */
export default function SpeakButton({
  text,
  label = "Read aloud",
  id,
  className,
}: {
  text: string;
  label?: string;
  id?: string;
  className?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const run = useRef(0);
  // True only while this button's own speech is queued, so it never stops
  // speech another button started (speech is shared across the tab).
  const active = useRef(false);

  useEffect(() => {
    setSupported("speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function");
  }, []);

  useEffect(
    () => () => {
      if (active.current) {
        active.current = false;
        run.current += 1;
        window.speechSynthesis.cancel();
        setSpeaking(false);
      }
    },
    [text],
  );

  function toggle() {
    const synth = window.speechSynthesis;
    const id = ++run.current;
    synth.cancel();
    if (speaking) {
      active.current = false;
      setSpeaking(false);
      return;
    }
    const chunks = speechChunks(text);
    if (chunks.length === 0) return;
    const voice = pickVoice(synth.getVoices());
    const done = () => {
      if (run.current !== id) return;
      active.current = false;
      setSpeaking(false);
    };
    chunks.forEach((chunk, i) => {
      const u = new SpeechSynthesisUtterance(chunk);
      u.lang = voice?.lang ?? "en-GB";
      if (voice) u.voice = voice;
      u.rate = 0.95;
      u.onerror = done;
      if (i === chunks.length - 1) u.onend = done;
      synth.speak(u);
    });
    active.current = true;
    setSpeaking(true);
  }

  if (!supported) return null;
  return (
    <button
      type="button"
      id={id}
      onClick={toggle}
      aria-pressed={speaking}
      className={cn(
        "press inline-flex h-10 items-center gap-2 rounded-pill border border-grayline px-4 text-sm font-semibold text-ink transition-colors hover:bg-paper-2",
        speaking && "border-accent bg-accent/15",
        className,
      )}
    >
      {speaking ? <Square className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
      {speaking ? "Stop" : label}
    </button>
  );
}
