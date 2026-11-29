import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseAdmin: () => ({}) }));

import { PaperImport, ScriptsImport, answerRows, firstError, paperRow } from "@/lib/accuracy/import";
import { METHOD, runRow, toMarkedAnswers } from "@/lib/accuracy/runs";
import { DEFAULT_BAR, computeAccuracy } from "@/lib/accuracy/metrics";

const paper = {
  subject_label: "Physics (0625-style)",
  title: "Set 1",
  grade_boundaries: [{ grade: "A", min: 3 }, { grade: "B", min: 2 }],
  questions: [
    { number: 1, question_text: "Q1", max_marks: 2, mark_points: [{ id: "M1", text: "a", marks: 1 }, { id: "M2", text: "b", marks: 1 }] },
    { number: 2, question_text: "Q2", max_marks: 1, mark_points: [{ id: "M1", text: "c", marks: 1 }] },
  ],
};

describe("paper import", () => {
  it("accepts a well-formed paper and derives the subject and total", () => {
    const p = PaperImport.parse(paper);
    expect(paperRow(p, "u1")).toMatchObject({ subject_key: "physics", max_marks: 3, subject_label: "Physics (0625-style)" });
  });
  it("refuses repeated questions, short marking points and impossible boundaries", () => {
    const dup = PaperImport.safeParse({ ...paper, questions: [paper.questions[0], paper.questions[0]] });
    expect(dup.success).toBe(false);
    const short = PaperImport.safeParse({ ...paper, questions: [{ ...paper.questions[0], max_marks: 3 }] });
    expect(short.success ? "" : firstError(short.error)).toContain("add up to 2");
    const high = PaperImport.safeParse({ ...paper, grade_boundaries: [{ grade: "A*", min: 99 }] });
    expect(high.success ? "" : firstError(high.error)).toContain("above the paper total");
  });
});

describe("script import", () => {
  const ok = { paper_id: "3f2b8c1e-9a4d-4b7e-8c21-5d6f7a8b9c0d", scripts: [{ label: "S-001", consent_confirmed: true, answers: { "1": "x" } }] };
  it("needs anonymous codes and confirmed consent", () => {
    expect(ScriptsImport.safeParse(ok).success).toBe(true);
    expect(ScriptsImport.safeParse({ ...ok, scripts: [{ ...ok.scripts[0], label: "Aarav Mehta" }] }).success).toBe(false);
    expect(ScriptsImport.safeParse({ ...ok, scripts: [{ ...ok.scripts[0], consent_confirmed: false }] }).success).toBe(false);
  });
  it("keeps blank answers for unanswered questions and rejects unknown ones", () => {
    const q = new Map([
      [1, "q1"],
      [2, "q2"],
    ]);
    const { rows, errors } = answerRows([{ id: "s1", label: "S-001" }], ScriptsImport.parse(ok).scripts, q);
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { script_id: "s1", question_id: "q1", answer_text: "x" },
      { script_id: "s1", question_id: "q2", answer_text: "" },
    ]);
    const bad = answerRows([{ id: "s1", label: "S-001" }], [{ ...ScriptsImport.parse(ok).scripts[0], answers: { "9": "y" } }], q);
    expect(bad.errors[0]).toContain("no question 9");
  });
});

describe("runs", () => {
  it("count only consented scripts and split AI from teacher marks", () => {
    const marked = toMarkedAnswers([
      { id: "a1", script_id: "s1", script: { consent_confirmed: true, paper_id: "p" }, question: { id: "q1", max_marks: 2 }, marks: [{ marker_type: "ai", marks_awarded: 2 }, { marker_type: "teacher", marks_awarded: 1 }, { marker_type: "teacher", marks_awarded: 2 }] },
      { id: "a2", script_id: "s2", script: { consent_confirmed: false, paper_id: "p" }, question: { id: "q1", max_marks: 2 }, marks: [] },
    ]);
    expect(marked).toEqual([{ scriptId: "s1", questionId: "q1", maxMarks: 2, ai: 2, teachers: [1, 2] }]);
  });
  it("grade each script against its own paper's boundaries", () => {
    const answers = [
      { scriptId: "s1", questionId: "q", maxMarks: 3, ai: 3, teachers: [3] },
      { scriptId: "s2", questionId: "q", maxMarks: 3, ai: 3, teachers: [3] },
    ];
    const r = computeAccuracy(answers, (id) => (id === "s1" ? [{ grade: "A", min: 3 }] : []), { ...DEFAULT_BAR, minScripts: 1 });
    expect(r.gradeExact).toBe(1);
    expect(r.gradeWithin1).toBe(1);
  });
  it("save unpublished, with the method spelled out", () => {
    const r = computeAccuracy([], []);
    const row = runRow({ key: "physics", label: "Physics" }, r, DEFAULT_BAR, "u1");
    expect(row).toMatchObject({ published: false, passed: false, scripts: 0, method: METHOD });
  });
});
