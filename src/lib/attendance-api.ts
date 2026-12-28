import { apiRequest } from "@/lib/api";
import type {
  Attendance,
  AttendanceInput,
  AttendanceSession,
  AttendanceStatus,
  ApiItemResponse,
  ApiListResponse,
  TeacherAssignment,
} from "@/lib/types";

export interface AttendanceFilters {
  studentId?: number;
  academicYearId?: number;
  termId?: number;
  classId?: number;
  departmentId?: number;
  subjectId?: number;
  status?: string;
  attendanceSession?: string;
  attendanceDate?: string;
}

export interface AttendanceRosterStudent {
  id: number;
  admissionNo: string;
  fullName: string;
  gender?: string;
  attendance: { id: number; status: AttendanceStatus; remarks?: string } | null;
}

export interface SubjectAttendanceInput {
  assignmentId: number;
  date: string;
  session: AttendanceSession;
  records: Array<{ studentId: number; status: AttendanceStatus; remarks?: string }>;
}

export const attendanceKeys = {
  all: ["attendance"] as const,
  student: (id: number) => ["attendance", "student", id] as const,
  assignments: (academicYearId: number) => ["attendance", "assignments", academicYearId] as const,
  roster: (assignmentId: number, date: string, session: AttendanceSession) =>
    ["attendance", "roster", assignmentId, date, session] as const,
};
function buildQuery(filters: AttendanceFilters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}
export function getAttendance(filters: AttendanceFilters = {}) {
  return apiRequest<ApiListResponse<Attendance> & { message: string }>(
    `/attendance${buildQuery(filters)}`,
  );
}

export function getAttendanceAssignments(academicYearId: number) {
  return apiRequest<ApiListResponse<TeacherAssignment>>(
    `/attendance/assignments?${new URLSearchParams({ academicYearId: String(academicYearId) })}`,
  );
}

export function getAttendanceRoster({
  assignmentId,
  date,
  session,
}: {
  assignmentId: number;
  date: string;
  session: AttendanceSession;
}) {
  const query = new URLSearchParams({
    assignmentId: String(assignmentId),
    date,
    session,
  });
  return apiRequest<ApiListResponse<AttendanceRosterStudent> & { assignmentId: number }>(
    `/attendance/roster?${query}`,
  );
}

export function markSubjectAttendance(data: SubjectAttendanceInput) {
  return apiRequest<{ message: string; count: number; data: Attendance[] }>("/attendance/mark", {
    method: "POST",
    body: JSON.stringify(data),
  });
}
export function getAttendanceByClass(classId: number, filters: AttendanceFilters = {}) {
  return apiRequest<ApiListResponse<Attendance> & { message: string }>(
    `/attendance/class/${classId}${buildQuery(filters)}`,
  );
}
export function getAttendanceByStudent(studentId: number, filters: AttendanceFilters = {}) {
  return apiRequest<ApiListResponse<Attendance> & { message: string }>(
    `/attendance/student/${studentId}${buildQuery(filters)}`,
  );
}
export function createAttendance(data: AttendanceInput) {
  return apiRequest<ApiItemResponse<Attendance> & { message: string }>("/attendance", {
    method: "POST",
    body: JSON.stringify(data),
  });
}
export function submitBulkAttendance(attendances: AttendanceInput[]) {
  return apiRequest<ApiListResponse<Attendance> & { message: string }>("/attendance/bulk", {
    method: "POST",
    body: JSON.stringify({ attendances }),
  });
}
export function updateAttendance({ id, data }: { id: number; data: Partial<AttendanceInput> }) {
  return apiRequest<ApiItemResponse<Attendance> & { message: string }>(`/attendance/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}
export function deleteAttendance(id: number) {
  return apiRequest<{ message: string; data: Attendance }>(`/attendance/${id}`, {
    method: "DELETE",
  });
}
