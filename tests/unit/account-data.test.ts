import { describe, expect, it } from "vitest";
import { DELETE_CONFIRMATION, USER_TABLES, exportFilename, redact } from "../../lib/account-data";

describe("account data", () => {
  it("never hands out tokens or secrets, even to the owner", () => {
    expect(redact({ id: "u1", name: "Aarav", google_refresh_token: "x", api_secret: "y", password_hash: "z" })).toEqual({ id: "u1", name: "Aarav" });
  });
  it("covers each student table once, including parents and profiles", () => {
    const names = USER_TABLES.map((t) => t.table);
    expect(new Set(names).size).toBe(names.length);
    for (const t of ["profiles", "mock_tests", "mistakes", "parent_links", "college_chats", "user_papers"]) expect(names).toContain(t);
    expect(USER_TABLES.find((t) => t.table === "parent_links")?.column).toBe("student_id");
  });
  it("names the file by date and needs the exact word to delete", () => {
    expect(exportFilename(new Date("2026-11-30T10:00:00Z"))).toBe("studyravenai-data-2026-11-30.json");
    expect(DELETE_CONFIRMATION).toBe("DELETE");
  });
});
