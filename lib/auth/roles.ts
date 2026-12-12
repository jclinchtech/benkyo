export type AppRole = "learner" | "content_author" | "admin" | "superadmin";

/** Unknown roles never gain staff privileges. */
export function normalizeRole(role: string | undefined): AppRole {
  if (role === "superadmin" || role === "admin" || role === "content_author") return role;
  return "learner";
}

export function isAdminRole(role: string | undefined): boolean {
  return role === "admin" || role === "superadmin";
}
