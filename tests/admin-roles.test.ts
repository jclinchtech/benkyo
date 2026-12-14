import { describe, expect, it } from "vitest";
import { isAdminRole, isStaffRole, normalizeRole } from "@/lib/auth/roles";
import {
  canAssignStaffRole,
  canEditCurriculum,
  canManageLearners,
  canPublishCurriculum,
  canTransitionLearnerAccount,
  canViewLearners,
  canViewRestrictedOps,
} from "../admin/lib/auth/roles";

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

  it("enforces curriculum, learner lifecycle, and staff assignment privileges", () => {
    expect(canEditCurriculum("content_author")).toBe(true);
    expect(canPublishCurriculum("content_author")).toBe(false);
    expect(canPublishCurriculum("admin")).toBe(true);
    expect(canManageLearners("support")).toBe(false);
    expect(canManageLearners("admin")).toBe(true);
    expect(canViewLearners("content_author")).toBe(false);
    expect(canViewLearners("support")).toBe(true);
    expect(canViewRestrictedOps("support")).toBe(false);
    expect(canViewRestrictedOps("admin")).toBe(true);

    expect(
      canTransitionLearnerAccount({
        actorId: "u2",
        actorRole: "admin",
        targetUserId: "u4",
        targetCurrentRole: "admin",
      })
    ).toBe(false);

    expect(
      canTransitionLearnerAccount({
        actorId: "u1",
        actorRole: "superadmin",
        targetUserId: "u4",
        targetCurrentRole: "admin",
      })
    ).toBe(true);

    expect(
      canAssignStaffRole({
        actorId: "u1",
        actorRole: "superadmin",
        targetUserId: "u1",
        targetCurrentRole: "superadmin",
        nextRole: "learner",
      }).allowed
    ).toBe(false);

    expect(
      canAssignStaffRole({
        actorId: "u2",
        actorRole: "admin",
        targetUserId: "u3",
        targetCurrentRole: "learner",
        nextRole: "admin",
      }).allowed
    ).toBe(false);

    expect(
      canAssignStaffRole({
        actorId: "u2",
        actorRole: "admin",
        targetUserId: "u3",
        targetCurrentRole: "learner",
        nextRole: "content_author",
      }).allowed
    ).toBe(true);

    expect(
      canAssignStaffRole({
        actorId: "u1",
        actorRole: "superadmin",
        targetUserId: "u3",
        targetCurrentRole: "learner",
        nextRole: "admin",
      }).allowed
    ).toBe(true);
  });
});
