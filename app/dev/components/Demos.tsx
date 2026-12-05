"use client";

import { useState } from "react";
import Segmented from "@/components/ui/Segmented";
import Progress from "@/components/ui/Progress";
import Stroke from "@/components/ui/Stroke";
import Button from "@/components/ui/Button";
import Celebrate from "@/components/ui/Celebrate";
import PenLoader from "@/components/ui/PenLoader";
import MarkedScore from "@/components/mocks/MarkedScore";
import QuestionReceipts from "@/components/mocks/QuestionReceipts";
import WelcomeOverlay, { type WelcomeMode } from "@/components/welcome/WelcomeOverlay";

const SUBJECTS = ["Physics", "Chemistry", "Maths", "Biology", "Economics"].map((s) => ({ value: s, label: s }));

export function SegmentedDemo() {
  const [v, setV] = useState("Physics");
  return <Segmented label="Subject" options={SUBJECTS} value={v} onChange={setV} />;
}

export function ProgressDemo() {
  const [v, setV] = useState(35);
  return (
    <div className="space-y-4">
      <Progress label="Profile strength" value={v} />
      <Button variant="secondary" onClick={() => setV((x) => (x >= 100 ? 10 : x + 25))}>
        Add progress
      </Button>
    </div>
  );
}

export function StrokeDemo() {
  const [run, setRun] = useState(0);
  return (
    <div className="flex flex-wrap items-center gap-8" key={run}>
      <span className="text-examiner">
        <Stroke variant="tick" play width={40} />
      </span>
      <span className="relative inline-flex items-center justify-center text-examiner">
        <span className="absolute font-display text-h3 tabular-nums text-examiner">31</span>
        <Stroke variant="circle" play delayMs={200} width={110} />
      </span>
      <span className="text-accent">
        <Stroke variant="underline" play delayMs={400} width={140} />
      </span>
      <Button variant="quiet" onClick={() => setRun((r) => r + 1)}>
        Replay
      </Button>
    </div>
  );
}

export function MarkedDemo() {
  const [run, setRun] = useState(0);
  const [party, setParty] = useState(0);
  return (
    <div className="space-y-4">
      <div key={`marked-${run}`}>
        <MarkedScore
          score={31}
          maxScore={40}
          predictedGrade="A"
          feedback="Strong on forces and energy. Two method marks dropped on units in question 4."
        />
      </div>
      <div className="mt-4">
        <MarkedScore
          score={22}
          maxScore={40}
          predictedGradeNote="Predicted grades for this subject appear once our marking has been checked against teachers."
        />
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <Button variant="secondary" onClick={() => setRun((r) => r + 1)}>
          Replay marking
        </Button>
        <Button variant="secondary" onClick={() => setParty((p) => p + 1)}>
          Celebrate
        </Button>
        <PenLoader label="Marking your answers" />
      </div>
      <Celebrate key={`party-${party}`} fire={party > 0} />
    </div>
  );
}

export function AlertDemo() {
  const [n, setN] = useState(0);
  return (
    <div className="space-y-4">
      <Button variant="secondary" onClick={() => setN((x) => x + 1)}>
        Show an error
      </Button>
      {n > 0 && (
        <div key={n} role="alert" className="max-w-md rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          That file is over 10 MB. Try a smaller PDF.
        </div>
      )}
    </div>
  );
}

export function WelcomeDemo() {
  const [mode, setMode] = useState<WelcomeMode | null>(null);
  return (
    <div className="flex flex-wrap gap-4">
      <Button variant="secondary" onClick={() => setMode("film")}>
        Play welcome film
      </Button>
      <Button variant="secondary" onClick={() => setMode("still")}>
        Show still version
      </Button>
      {mode && (
        <WelcomeOverlay
          name="Aarav Mehta"
          subjects={["Physics", "Chemistry", "Economics", "Additional Maths"]}
          mode={mode}
          onClose={() => setMode(null)}
        />
      )}
    </div>
  );
}

export function ReceiptsDemo() {
  return (
    <QuestionReceipts
      receipts={[
        { q: 1, marks: 2, max: 2, hit: ["Resultant force equals mass × acceleration", "Acceleration is in the direction of the force"], missed: [], why: "" },
        {
          q: 2,
          marks: 1,
          max: 3,
          hit: ["Names thermal (heat) energy as the wasted store"],
          missed: ["States energy is transferred to the surroundings", "Links friction to the heating"],
          why: "Named the energy store but didn't explain where it goes or why.",
        },
        { q: 3, marks: 0, max: 1, hit: [], missed: ["Unit of force: newton (N)"], why: "No answer was given." },
      ]}
      questions={[
        { q: 1, text: "State Newton's second law of motion.", marks: 2 },
        { q: 2, text: "A car brakes to a stop. Explain what happens to its kinetic energy.", marks: 3 },
        { q: 3, text: "Give the SI unit of force.", marks: 1 },
      ]}
      scheme={[
        { q: 1, answer: "Resultant force = mass × acceleration (1); acceleration in direction of resultant force (1)" },
        { q: 2, answer: "Kinetic energy transferred to thermal energy (1) of brakes/surroundings (1) by friction / work done (1)" },
        { q: 3, answer: "newton / N" },
      ]}
      answers={{ "1": "F = ma, and the acceleration is the same way as the force.", "2": "It turns into heat energy." }}
    />
  );
}
