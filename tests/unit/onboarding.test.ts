import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, daysUntil, parseDraft, rowsFor, stepError, subjectsFor, switchBoard, type Draft } from "../../lib/onboarding";

const today = "2026-11-30";
const d = (o: Partial<Draft>): Draft => ({ ...EMPTY_DRAFT, ...o });

describe("onboarding wizard", () => {
  it("needs a first name and one subject, nothing else", () => {
    expect(stepError(1, d({ name: "  " }), today)).toMatch(/first name/);
    expect(stepError(1, d({ name: "Aarav" }), today)).toBeNull();
    expect(stepError(3, d({ subjects: [] }), today)).toMatch(/at least one/);
    expect(stepError(3, d({ subjects: ["Physics"] }), today)).toBeNull();
    expect(stepError(4, d({ subjects: ["Physics"], dates: {} }), today)).toBeNull();
  });
  it("refuses exam dates in the past", () => {
    expect(stepError(4, d({ subjects: ["Physics"], dates: { Physics: "2026-11-01" } }), today)).toMatch(/in the past/);
    expect(stepError(4, d({ subjects: ["Physics"], dates: { Physics: "2027-05-12" } }), today)).toBeNull();
  });
  it("uses each board's own codes and grades", () => {
    expect(subjectsFor("cambridge").find((s) => s.name === "Physics")?.code).toBe("0625");
    expect(subjectsFor("edexcel").find((s) => s.name === "Physics")?.code).toBe("4PH1");
    expect(subjectsFor("edexcel").find((s) => s.name === "Drama")?.code).toBe("");
    expect(stepError(5, d({ board: "ib", target: "A*" }), today)).toMatch(/target/);
    expect(stepError(5, d({ board: "ib", target: "7" }), today)).toBeNull();
  });
  it("switching board drops subjects the new board doesn't have and fixes the target", () => {
    const next = switchBoard(d({ board: "cambridge", subjects: ["Physics", "Additional Mathematics"], dates: { Physics: "2027-05-12", "Additional Mathematics": "2027-05-20" }, target: "A*" }), "ib");
    expect(next.subjects).toEqual(["Physics"]);
    expect(next.dates).toEqual({ Physics: "2027-05-12" });
    expect(next.target).toBe("7");
    const keep = switchBoard(d({ board: "cambridge", subjects: ["Physics"], target: "A*" }), "edexcel");
    expect(keep.subjects).toEqual(["Physics"]);
    expect(keep.target).toBe("9");
  });
  it("writes the profile, subjects with codes and dates, and a goal note", () => {
    const rows = rowsFor(d({ name: " Aarav ", grade: 10, board: "edexcel", subjects: ["Physics", "Drama"], dates: { Physics: "2027-05-12" }, target: "8" }), "u1");
    expect(rows.profile).toEqual({ name: "Aarav", grade: 10, curriculum: "IGCSE", country: "India" });
    expect(rows.subjects).toEqual([
      { user_id: "u1", name: "Physics", code: "4PH1", exam_date: "2027-05-12" },
      { user_id: "u1", name: "Drama", code: null, exam_date: null },
    ]);
    expect(rows.note.title).toBe("Goal: target grade 8 · Pearson Edexcel");
  });
  it("counts days and survives a broken saved draft", () => {
    expect(daysUntil("2026-12-09", today)).toBe(9);
    expect(parseDraft("{not json")).toEqual(EMPTY_DRAFT);
    expect(parseDraft(JSON.stringify({ name: "Riya", board: "ib", target: "A*", grade: 99 }))).toMatchObject({ name: "Riya", board: "ib", target: "7", grade: 10 });
  });
});
