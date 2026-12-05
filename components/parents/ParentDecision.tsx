"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Stroke from "@/components/ui/Stroke";
import type { ParentStatus } from "@/lib/parents";

/** The parent's choice. The consent sentence is exactly what they agree to. */
export default function ParentDecision({ token, student, initial }: { token: string; student: string; initial: ParentStatus }) {
  const [status, setStatus] = useState<ParentStatus>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);

  async function send(action: "agree" | "decline" | "stop") {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch("/api/parents/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
      setStatus(data.status);
      setChanged(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-10 rounded-object border border-grayline bg-study-tint p-6 sm:p-8">
      {status === "active" ? (
        <div role="status">
          <p className="flex items-center gap-2 text-lg font-semibold">
            <span className="text-examiner">
              <Stroke variant="tick" play={changed} width={20} strokeWidth={3} />
            </span>
            You&apos;ll get {student}&apos;s summary once a week.
          </p>
          <p className="mt-2 text-sm text-graytext">The first one arrives about a week from when you agreed.</p>
          <div className="mt-6">
            <Button variant="secondary" onClick={() => send("stop")} loading={busy === "stop"}>
              Stop weekly summaries
            </Button>
          </div>
        </div>
      ) : (
        <div>
          {status !== "invited" && (
            <p role="status" className="mb-4 font-semibold">
              {status === "declined" ? "You said no thanks." : "Weekly summaries are stopped."} We won&apos;t email you
              summaries.
            </p>
          )}
          <p className="font-medium">
            I am {student}&apos;s parent or guardian, and I agree to StudyRavenAI emailing me this weekly summary of their
            study activity.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => send("agree")} loading={busy === "agree"}>
              {status === "invited" ? "I agree" : "Start weekly summaries"}
            </Button>
            {status === "invited" && (
              <Button variant="secondary" onClick={() => send("decline")} loading={busy === "decline"}>
                No thanks
              </Button>
            )}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-input border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
