import { describe, expect, it } from "vitest";
import { MAX_PHOTO_BYTES, ReadReply, cleanMarkInput, cleanPhotos, lostMarkRow, readPrompt, schemeText } from "../../lib/snap";

const jpg = (bytes: number) => `data:image/jpeg;base64,${"A".repeat(Math.ceil((bytes * 4) / 3))}`;

describe("snap and mark", () => {
  it("accepts 1 to 3 small photos and nothing else", () => {
    expect(cleanPhotos([jpg(1000)], 3, true)).toEqual({ ok: true, photos: [jpg(1000)] });
    expect(cleanPhotos([], 3, true).ok).toBe(false);
    expect(cleanPhotos(undefined, 2, false)).toEqual({ ok: true, photos: [] });
    expect(cleanPhotos([jpg(10), jpg(10), jpg(10), jpg(10)], 3, true)).toEqual({ ok: false, error: "Up to 3 photos at a time." });
    expect(cleanPhotos(["data:image/gif;base64,AAAA"], 3, true).ok).toBe(false);
    expect(cleanPhotos(["https://example.com/a.jpg"], 3, true).ok).toBe(false);
    expect(cleanPhotos([jpg(MAX_PHOTO_BYTES + 10)], 3, true)).toEqual({ ok: false, error: expect.stringMatching(/too large/) });
  });
  it("tolerates a messy reading reply", () => {
    expect(ReadReply.parse({ question: "Q", answer: "A", marks: "4" })).toEqual({ question: "Q", answer: "A", scheme: "", marks: 4, unclear: [] });
    expect(ReadReply.parse({ question: "Q", answer: "A", marks: 99 }).marks).toBeNull();
  });
  it("tells the reader which photos are the scheme", () => {
    expect(readPrompt(1, 0)).toMatch(/No mark scheme photo/);
    expect(readPrompt(2, 1)).toMatch(/first 2 photos.*last photo is the official mark scheme/);
  });
  it("needs a question, an answer and a sensible total", () => {
    expect(cleanMarkInput({ question: "", answer: "x", maxMarks: 2 }).ok).toBe(false);
    expect(cleanMarkInput({ question: "q", answer: " ", maxMarks: 2 }).ok).toBe(false);
    expect(cleanMarkInput({ question: "q", answer: "a", maxMarks: 0 }).ok).toBe(false);
    expect(cleanMarkInput({ question: "q", answer: "a", maxMarks: 31 }).ok).toBe(false);
    const ok = cleanMarkInput({ question: " q ", answer: "a", maxMarks: "4", subject: "Physics", subjectId: "nope" });
    expect(ok).toEqual({ ok: true, input: { subject: "Physics", subjectId: null, question: "q", answer: "a", scheme: "", maxMarks: 4 } });
  });
  it("lost marks become a Win back row; full marks don't", () => {
    const input = { subject: "Physics", subjectId: null, question: "State F = ma", answer: "F = m", scheme: "", maxMarks: 2 };
    expect(lostMarkRow(input, { marks: 2, max: 2, why: "" }, "1. force\n2. mass x acc", "u1")).toBeNull();
    expect(lostMarkRow(input, { marks: 1, max: 2, why: "No acceleration" }, "1. force\n2. mass x acc", "u1")).toMatchObject({ user_id: "u1", marks_lost: 1, max_marks: 2, subject_name: "Physics", why: "No acceleration" });
    expect(schemeText([" a ", "b"])).toBe("1. a\n2. b");
  });
});
