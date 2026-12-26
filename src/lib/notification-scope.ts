export type NotificationScope = "student" | "teacher" | "admin" | "auto";

export function resolveNotificationScope(pathname?: string | null): NotificationScope {
  const path = String(pathname || "").trim().toLowerCase();
  if (path === "/student" || path.startsWith("/student/") || path === "/results" || path.startsWith("/results/")) {
    return "student";
  }
  if (path === "/admin" || path.startsWith("/admin/")) {
    return "admin";
  }
  if (path === "/teacher" || path.startsWith("/teacher/")) {
    return "teacher";
  }
  return "auto";
}

export function parseNotificationScope(raw?: string | null): NotificationScope {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "student" || v === "teacher" || v === "admin") return v;
  return "auto";
}

export interface EffectiveAudienceInput {
  scope: NotificationScope;
  staffRole: "admin" | "teacher" | null;
  hasStudent: boolean;
}

/**
 * Decides the single strict audience role for GET /api/notifications so that
 * viewing /student on a browser that ALSO holds an Admin or Teacher cookie
 * NEVER leaks Admin enquiries or other classes' alerts into Student Corner.
 */
export function resolveEffectiveNotificationRole(
  input: EffectiveAudienceInput
): "admin" | "teacher" | "student" | "guest" {
  const { scope, staffRole, hasStudent } = input;
  if (scope === "student") {
    return hasStudent ? "student" : "guest";
  }
  if (scope === "admin") {
    return staffRole === "admin" ? "admin" : "guest";
  }
  if (scope === "teacher") {
    return staffRole === "teacher" ? "teacher" : "guest";
  }
  // Auto scope (public pages like /, /about, /hall-of-fame):
  if (staffRole === "admin") return "admin";
  if (staffRole === "teacher") return "teacher";
  if (hasStudent) return "student";
  return "guest";
}
