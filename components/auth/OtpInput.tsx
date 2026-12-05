"use client";

import { useRef } from "react";

/**
 * Six boxes for the email code (§9.1). The first box carries
 * autocomplete="one-time-code" so phones offer the code from the email;
 * pasting anywhere fills every box; typing moves on, Backspace moves back.
 */
export default function OtpInput({
  value,
  onChange,
  onComplete,
  disabled,
  length = 6,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  disabled?: boolean;
  length?: number;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  function set(next: string) {
    const clean = next.replace(/\D/g, "").slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    refs.current[Math.min(clean.length, length - 1)]?.focus();
  }

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1}`}
          maxLength={length}
          onChange={(e) => {
            const typed = e.target.value.replace(/\D/g, "");
            if (!typed) return;
            // A paste or an autofill lands in one box: spread it out.
            if (typed.length > 1) return set(value.slice(0, i) + typed);
            set(value.slice(0, i) + typed + value.slice(i + 1));
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              const at = d ? i : i - 1;
              if (at < 0) return;
              onChange(value.slice(0, at) + value.slice(at + 1));
              refs.current[at]?.focus();
            } else if (e.key === "ArrowLeft") refs.current[i - 1]?.focus();
            else if (e.key === "ArrowRight") refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => {
            e.preventDefault();
            set(e.clipboardData.getData("text"));
          }}
          className="h-14 w-full min-w-0 rounded-input border-[1.5px] border-control-line bg-paper text-center font-display text-title font-semibold tabular-nums text-ink outline-none transition-colors focus:border-accent disabled:opacity-60"
        />
      ))}
    </div>
  );
}
