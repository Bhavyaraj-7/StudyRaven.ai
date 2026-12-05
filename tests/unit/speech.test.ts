import { describe, expect, it } from "vitest";
import { pickVoice, speakable, speechChunks } from "@/lib/speech";

describe("speakable", () => {
  it("reads Markdown as plain sentences", () => {
    const md = "## Photosynthesis\n\n**Light** reactions happen in the *thylakoid*.\n- Uses water\n- Makes [ATP](https://x.org)\n\n`6CO2`";
    expect(speakable(md)).toBe("Photosynthesis. Light reactions happen in the thylakoid. Uses water. Makes ATP. 6CO2.");
  });

  it("keeps words with underscores or stars inside them", () => {
    expect(speakable("v_1 and 2*3")).toBe("v_1 and 2*3.");
  });
});

describe("speechChunks", () => {
  it("groups sentences up to the limit", () => {
    expect(speechChunks("One. Two. Three.", 9)).toEqual(["One. Two.", "Three."]);
  });

  it("splits a very long sentence at spaces", () => {
    const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(" ");
    const chunks = speechChunks(long, 100);
    expect(chunks.every((c) => c.length <= 100)).toBe(true);
    expect(chunks.join(" ")).toBe(long);
  });

  it("returns nothing for empty text", () => {
    expect(speechChunks("   ")).toEqual([]);
  });
});

describe("pickVoice", () => {
  it("prefers British, then Indian, then any English", () => {
    expect(pickVoice([{ lang: "en-US" }, { lang: "en-IN" }, { lang: "en-GB" }])?.lang).toBe("en-GB");
    expect(pickVoice([{ lang: "fr-FR" }, { lang: "en-IN" }, { lang: "en-US" }])?.lang).toBe("en-IN");
    expect(pickVoice([{ lang: "hi-IN" }, { lang: "en-US" }])?.lang).toBe("en-US");
    expect(pickVoice([{ lang: "hi-IN" }])).toBeUndefined();
  });
});
