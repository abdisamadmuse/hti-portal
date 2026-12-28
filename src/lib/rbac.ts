import type { AuthUser } from "@/lib/types";
import { isModulePathEnabled } from "@/lib/modules";

export type Permission =
  | "students.create"
  | "students.bulk"
  | "students.edit"
  | "students.delete"
  | "attendance.manage"
  | "attendance.report"
  | "marks.view"
  | "exams.manage"
  | "exams.view"
  | "users.manage";

const rolePaths: Record<AuthUser["role"], string[]> = {
  SuperAdmin: ["*"],
  Director: ["/", "/students", "/attendance"],
  DeputyDirector: [
    "/",
    "/academic-years",
    "/terms",
    "/students",
    "/teachers",
    "/teacher-assignments",
    "/departments",
    "/programs",
    "/classes",
    "/subjects",
    "/attendance",
    "/discipline",
    "/reports",
  ],
  HeadDepartment: [
    "/grading-scales",
    "/results",
    "/students",
    "/teachers",
    "/teacher-assignments",
    "/classes",
    "/subjects",
    "/attendance",
    "/discipline",
  ],
  StudentAffairs: ["/", "/students", "/attendance"],
  AttendanceTaker: ["/attendance"],
  Teacher: ["/attendance"],
  ExamManager: ["/grading-scales", "/exams", "/results", "/discipline"],
};

const rolePermissions: Record<AuthUser["role"], Permission[]> = {
  SuperAdmin: [
    "students.create",
    "students.bulk",
    "students.edit",
    "students.delete",
    "attendance.manage",
    "attendance.report",
    "marks.view",
    "exams.view",
    "exams.manage",
    "users.manage",
  ],
  Director: [
    "students.create",
    "students.bulk",
    "students.edit",
    "students.delete",
    "attendance.manage",
    "attendance.report",
  ],
  DeputyDirector: [
    "students.create",
    "students.bulk",
    "students.edit",
    "students.delete",
    "attendance.manage",
    "attendance.report",
    "marks.view",
    "exams.manage",
  ],
  HeadDepartment: [
    "students.bulk",
    "students.edit",
    "attendance.manage",
    "attendance.report",
    "marks.view",
  ],
  StudentAffairs: [
    "students.create",
    "students.bulk",
    "students.edit",
    "students.delete",
    "attendance.manage",
    "attendance.report",
  ],
  AttendanceTaker: ["attendance.manage", "attendance.report"],
  Teacher: ["attendance.manage", "attendance.report"],
  ExamManager: ["marks.view", "exams.view", "exams.manage"],
};

export function canAccessPath(user: AuthUser, pathname: string) {
  if (!isModulePathEnabled(pathname)) return false;
  if (pathname === "/attendance/follow-up" || pathname.startsWith("/attendance/follow-up/"))
    return ["SuperAdmin", "StudentAffairs", "Director", "DeputyDirector"].includes(user.role);
  if (pathname === "/students/new" && !hasPermission(user, "students.create")) return false;
  if (pathname.includes("/students/edit/") && !hasPermission(user, "students.edit")) return false;
  const paths = rolePaths[user.role] ?? [];
  return (
    paths.includes("*") ||
    paths.some((path) =>
      path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`),
    )
  );
}

export function hasPermission(user: AuthUser, permission: Permission) {
  return rolePermissions[user.role]?.includes(permission) ?? false;
}

export function homeForRole(role: AuthUser["role"]) {
  if (role === "ExamManager") return "/exams/manage" as const;
  if (role === "AttendanceTaker" || role === "Teacher") return "/attendance" as const;
  if (role === "HeadDepartment") return "/students" as const;
  return "/" as const;
}

export function isDepartmentScoped(user: AuthUser) {
  return user.role === "HeadDepartment" || user.role === "AttendanceTaker";
}

export function belongsToUserDepartment(user: AuthUser, value: number | { id: number } | null) {
  if (!isDepartmentScoped(user)) return true;
  const id = typeof value === "number" ? value : (value?.id ?? null);
  if (id === null) return false;
  const assignedDepartmentIds = new Set([
    ...(user.departmentIds ?? []),
    ...(user.departmentId !== null ? [user.departmentId] : []),
  ]);
  return assignedDepartmentIds.has(id);
}
