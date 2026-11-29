import { describe, expect, it } from "vitest";
import lines from "../../content/crew-lines.json";
import { crewLine } from "../../lib/crew";

const all = Object.entries(lines as Record<string, Record<string, string[]>>).flatMap(([who, moments]) =>
  Object.entries(moments).flatMap(([moment, list]) => list.map((line) => ({ who, moment, line }))),
);

describe("Ink Crew lines", () => {
  it("are 12 words or fewer, as the bubbles need", () => {
    for (const { who, moment, line } of all) expect(line.split(/\s+/).length, `${who}.${moment}: ${line}`).toBeLessThanOrEqual(12);
  });
  it("never shame the student", () => {
    for (const { line } of all) expect(line).not.toMatch(/\b(fail(ed|ure)?|bad|lazy|wrong again|disappoint\w*|stupid|useless)\b/i);
  });
  it("every character can greet, cheer and comfort", () => {
    for (const who of ["rook", "bolt", "sprout", "quill", "spark", "nova", "wing"]) {
      for (const moment of ["greet", "cheer", "oops"] as const) expect(crewLine(who as never, moment).length).toBeGreaterThan(0);
    }
  });
  it("vary by seed and fall back to a greeting", () => {
    expect(crewLine("rook", "greet", 0)).not.toBe(crewLine("rook", "greet", 1));
    expect(crewLine("bolt", "steady")).toBe(crewLine("bolt", "greet"));
  });
});
