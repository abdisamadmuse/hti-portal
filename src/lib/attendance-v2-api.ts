import { apiBlobRequest, apiRequest } from "./api";
import type { AttendanceSession, AttendanceStatus } from "./types";

export type AttendanceKind = "daily" | "lesson";
export interface AttendanceScope {
  id?: number;
  classId: number;
  academicYearId: number;
  termId: number | null;
  departmentId: number;
  subjectId?: number;
  teacherId?: number;
  className?: string;
  termName?: string;
  departmentName?: string;
  subjectName?: string;
  teacherName?: string;
  isActive?: boolean;
}
export function attendanceClassLabel(
  scope: Pick<AttendanceScope, "classId" | "className"> &
    Partial<Pick<AttendanceScope, "departmentId" | "departmentName">>,
) {
  const department =
    scope.departmentName || (scope.departmentId != null ? `Department #${scope.departmentId}` : "");
  return [scope.className || `Class #${scope.classId}`, department].filter(Boolean).join(" · ");
}
export interface AttendanceRecordV2 {
  classSectionId?: number | null;
  id: number;
  studentId: number;
  classId: number;
  termId: number | null;
  subjectId?: number;
  attendanceDate: string;
  attendanceSession: AttendanceSession;
  lessonId?: string;
  status: AttendanceStatus;
  remarks: string;
  revision: number;
  updatedAt: string;
}
export interface AttendanceRosterRow {
  id: number;
  fullName: string;
  admissionNo: string;
  attendance: AttendanceRecordV2 | null;
}
export interface MonthlyAttendanceRow {
  departmentId?: number;
  departmentName?: string;
  classSectionId?: number | null;
  sectionName?: string;
  studentId: number;
  fullName: string;
  admissionNo: string;
  classId: number;
  termId: number | null;
  subjectId?: number;
  className?: string;
  termName?: string;
  subjectName?: string;
  Present: number;
  Absent: number;
  Late: number;
  Permission: number;
  Free?: number;
  eligible?: number;
  recorded: number;
  notTaken: number | null;
  percentage: number | null;
  uniqueAbsentDates: string[];
  coverage: "available" | "unavailable";
}
export interface MonthlyAttendanceReport {
  totals?: {
    students: number;
    percentage?: number | null;
    Present: number;
    Absent: number;
    Late: number;
    Permission: number;
    Free?: number;
    eligible?: number;
    notTaken: number | null;
  };
  context?: {
    classId: number | null;
    classSectionId: number | null;
    sectionName: string | null;
    attendanceDate: string | null;
    attendanceSession: string | null;
  };
  data: MonthlyAttendanceRow[];
  details: AttendanceRecordV2[];
  review: AttendanceRecordV2[];
  followUp: Array<{
    studentId: number;
    fullName?: string;
    subjectId: number;
    subjectName?: string;
    missedLessonsWhileDailyPresent: number;
    message: string;
  }>;
  formula: string;
}
export interface AttendanceAudit {
  id: number;
  actorId: number;
  reason: string;
  createdAt: string;
  before: Partial<AttendanceRecordV2> | null;
  after: Partial<AttendanceRecordV2>;
}
export interface ClassAttendanceAssignment {
  id: number;
  userId: number;
  classId: number;
  className?: string;
  termId: number;
  academicYearId: number;
  isActive: boolean;
}
export interface AttendanceContext {
  classSectionId?: number;
  classId?: number;
  academicYearId?: number;
  termId?: number | null;
  assignmentId?: number;
  date: string;
  session: AttendanceSession;
  lessonId?: string;
}
export const attendanceAdminRoles = ["SuperAdmin", "Director", "DeputyDirector", "StudentAffairs"];
export const getAttendanceSections = (
  kind: AttendanceKind,
  academicYearId: string,
  classId: string,
  signal?: AbortSignal,
) =>
  apiRequest<{ data: Array<{ id: number; name: string }> }>(
    `/attendance/${kind}/sections?${attendanceQuery({ academicYearId, classId })}`,
    { signal },
  );
export const attendanceFormula = "Present ÷ (Present + Absent + Late + Permission) × 100";
export const attendancePercentage = (value: number | null | undefined) =>
  value == null ? "—" : `${Number(value.toFixed(1))}%`;
export const attendanceCoverage = (row: MonthlyAttendanceRow) =>
  row.coverage !== "available" || row.notTaken == null ? "Unavailable" : row.notTaken;
export const schoolToday = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (name: string) => parts.find((p) => p.type === name)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
};
export function attendanceQuery(values: object) {
  return new URLSearchParams(
    Object.entries(values)
      .filter(([, v]) => v !== "" && v != null)
      .map(([k, v]) => [k, String(v)]),
  ).toString();
}
export const getAttendanceScopes = (
  kind: AttendanceKind,
  year: string,
  history = false,
  signal?: AbortSignal,
) =>
  apiRequest<{ data: AttendanceScope[] }>(
    `/attendance/${kind}/scopes?${attendanceQuery({ academicYearId: year, history: history ? 1 : undefined })}`,
    { signal },
  );
export const getAttendanceRosterV2 = (
  kind: AttendanceKind,
  context: AttendanceContext,
  signal?: AbortSignal,
) =>
  apiRequest<{ data: AttendanceRosterRow[] }>(
    `/attendance/${kind}/roster?${attendanceQuery(context)}`,
    { signal },
  );
export const markAttendanceV2 = (
  kind: AttendanceKind,
  body: AttendanceContext & {
    records: Array<{ studentId: number; status: AttendanceStatus; remarks: string }>;
    correctionReason?: string;
    versions: Record<string, number>;
    offline?: boolean;
  },
) => {
  if (kind === "lesson" && body.records.some((record) => record.status === "Free")) {
    return Promise.reject(new Error("Free is available only for daily attendance."));
  }
  return apiRequest<{ data: AttendanceRecordV2[]; count: number }>(`/attendance/${kind}/mark`, {
    method: "POST",
    body: JSON.stringify(body),
  });
};
export const getMonthlyAttendance = (kind: AttendanceKind, query: string, signal?: AbortSignal) =>
  apiRequest<MonthlyAttendanceReport>(`/attendance/${kind}/monthly?${query}`, { signal });
export const exportMonthlyAttendance = (kind: AttendanceKind, query: string) =>
  apiBlobRequest(`/attendance/${kind}/monthly?${query}&format=xlsx`);
export const getAttendanceAudit = (kind: AttendanceKind, id: number) =>
  apiRequest<{ data: AttendanceAudit[] }>(`/attendance/audit/${kind}/${id}`);
export const getClassAttendanceAssignments = (year: string) =>
  apiRequest<{ data: ClassAttendanceAssignment[] }>(
    `/attendance/class-assignments?academicYearId=${encodeURIComponent(year)}`,
  );
export const getAttendanceAssignees = () =>
  apiRequest<{ data: Array<{ id: number; fullName: string }> }>("/attendance/class-assignees");
export const assignAttendanceClass = (body: {
  userId: number;
  classId: number;
  termId: number;
  academicYearId: number;
}) => apiRequest("/attendance/class-assignments", { method: "POST", body: JSON.stringify(body) });
export const revokeAttendanceClass = (id: number) =>
  apiRequest(`/attendance/class-assignments/${id}`, { method: "DELETE" });
