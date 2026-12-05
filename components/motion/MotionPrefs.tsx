"use client";

import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { reduceMotion } from "@/lib/motion";

/**
 * Makes every Motion animation follow the same rule as the CSS ones:
 * Settings › Motion (Match device / On / Reduced), see lib/motion.ts.
 * Before hydration it defers to the device setting.
 */
export default function MotionPrefs({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<"user" | "always" | "never">("user");
  useEffect(() => {
    const update = () => setMode(reduceMotion() ? "always" : "never");
    update();
    // Settings changes the <html data-motion> attribute; follow it live.
    const obs = new MutationObserver(update);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", update);
    return () => {
      obs.disconnect();
      mq.removeEventListener("change", update);
    };
  }, []);
  return <MotionConfig reducedMotion={mode}>{children}</MotionConfig>;
}
