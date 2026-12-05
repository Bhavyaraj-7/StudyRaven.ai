import { describe, expect, it } from "vitest";
import { cn } from "../../lib/utils";

describe("cn", () => {
  it("keeps our custom text sizes next to a colour", () => {
    expect(cn("font-display text-h3", "text-accent")).toBe("font-display text-h3 text-accent");
    expect(cn("text-title", "text-graytext")).toBe("text-title text-graytext");
  });
  it("still lets a later size or radius win", () => {
    expect(cn("text-h3", "text-h2")).toBe("text-h2");
    expect(cn("rounded-object", "rounded-pill")).toBe("rounded-pill");
  });
});
