import { describe, expect, it } from "vitest";
import { isAdminRole, isStaffRole, normalizeRole } from "@/lib/auth/roles";

describe("administrator and staff role boundaries", () => {
  it("accepts administrator and staff roles accurately", () => {
    expect(isAdminRole("superadmin")).toBe(true);
    expect(isAdminRole("admin")).toBe(true);
    expect(isStaffRole("support")).toBe(true);
    expect(isStaffRole("content_author")).toBe(true);
    expect(normalizeRole("superadmin")).toBe("superadmin");
  });

  it("does not grant administrator access to other or unknown roles", () => {
    for (const role of ["learner", "content_author", "support", "owner", "", "SUPERADMIN"]) {
      expect(isAdminRole(role)).toBe(false);
    }
    expect(isStaffRole("owner")).toBe(false);
    expect(normalizeRole("unexpected")).toBe("learner");
  });
});
