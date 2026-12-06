"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";

/** Dashboard nudge, only when something is due today. Silent otherwise. */
export default function WinBackBanner() {
  const [due, setDue] = useState(0);
  const [marks, setMarks] = useState(0);

  useEffect(() => {
    fetch("/api/winback")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setDue(d.due?.length ?? 0);
        // Questions already won back are only up for review: no marks to win.
        setMarks((d.due ?? []).reduce((sum: number, m: { marks_lost: number; won?: boolean }) => sum + (m.won ? 0 : (m.marks_lost ?? 0)), 0));
      })
      .catch(() => {});
  }, []);

  if (!due) return null;
  return (
    <section
      aria-label="Win back marks"
      className="rise-in mt-8 flex flex-wrap items-center justify-between gap-4 rounded-object border border-grayline bg-study-tint p-5"
    >
      <div>
        <p className="font-semibold">
          {marks > 0 ? `${marks} ${marks === 1 ? "mark" : "marks"} to win back today` : `${due} ${due === 1 ? "question" : "questions"} to review today`}
        </p>
        <p className="mt-0.5 text-sm text-graytext">
          {due} {due === 1 ? "question" : "questions"} from your mocks, back for another go.
        </p>
      </div>
      <Button href="/fix">Win them back</Button>
    </section>
  );
}
