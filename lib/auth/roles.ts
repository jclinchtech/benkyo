export type AppRole = "learner" | "support" | "content_author" | "admin" | "superadmin";

export const STAFF_ROLES: readonly AppRole[] = [
  "support",
  "content_author",
  "admin",
  "superadmin",
];

/** Unknown roles never gain staff privileges. */
export function normalizeRole(role: string | undefined): AppRole {
  if (
    role === "superadmin" ||
    role === "admin" ||
    role === "content_author" ||
    role === "support"
  ) {
    return role;
  }
  return "learner";
}

export function isStaffRole(role: string | undefined): boolean {
  const normalized = normalizeRole(role);
  return STAFF_ROLES.includes(normalized);
}

export function isAdminRole(role: string | undefined): boolean {
  return role === "admin" || role === "superadmin";
}
