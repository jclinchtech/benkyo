import { describe, expect, it } from "vitest";
import { isAdminRole, normalizeRole } from "@/lib/auth/roles";

describe("administrator role boundaries", () => {
  it("accepts both administrator roles", () => {
    expect(isAdminRole("superadmin")).toBe(true);
    expect(isAdminRole("admin")).toBe(true);
    expect(normalizeRole("superadmin")).toBe("superadmin");
  });

  it("does not grant administrator access to other or unknown roles", () => {
    for (const role of ["learner", "content_author", "owner", "", "SUPERADMIN"]) {
      expect(isAdminRole(role)).toBe(false);
    }
    expect(normalizeRole("unexpected")).toBe("learner");
  });
});
