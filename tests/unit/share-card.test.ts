import { describe, expect, it } from "vitest";
import { cleanName, headline, shareText, shareUrl } from "../../lib/share-card";

const n = (o: Partial<{ wonBackAll: number; wonBackWeek: number; streak: number; mocksMonth: number }>) => ({ wonBackAll: 0, wonBackWeek: 0, streak: 0, mocksMonth: 0, ...o });

describe("share card", () => {
  it("leads with this week's marks, then all-time, then streak, then mocks", () => {
    expect(headline(n({ wonBackWeek: 4, wonBackAll: 12 }))).toEqual({ big: "4", label: "marks won back this week" });
    expect(headline(n({ wonBackAll: 1 }))).toEqual({ big: "1", label: "mark won back so far" });
    expect(headline(n({ streak: 6 }))).toEqual({ big: "6", label: "days in a row studying" });
    expect(headline(n({ streak: 1, mocksMonth: 2 }))).toEqual({ big: "2", label: "mocks marked this month" });
    expect(headline(n({}))).toBeNull();
  });
  it("the message and link are honest and tagged", () => {
    expect(shareText(n({ wonBackWeek: 3 }))).toBe("3 marks won back this week on StudyRavenAI. Marked against the real mark scheme.");
    expect(shareUrl("https://www.studyravenai.com")).toBe("https://www.studyravenai.com/?utm_source=share_card&utm_medium=social&utm_campaign=marks_won_back");
  });
  it("shows only a clean first name", () => {
    expect(cleanName("  Riya Sharma ")).toBe("Riya");
    expect(cleanName("<b>Hacker</b>")).toBe("bHackerb");
    expect(cleanName(null)).toBe("");
  });
});
