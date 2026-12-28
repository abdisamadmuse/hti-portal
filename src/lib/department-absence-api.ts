import { ApiError, apiRequest, apiBlobRequest } from "./api";

export interface AbsenceFilters {
  academicYearId: string;
  date: string;
  departmentId: string;
  classId: string;
  classSectionId: string;
  termId: string;
}
export interface DepartmentAbsenceReport {
  selectedDate: string;
  historyStart: string;
  historyEnd: string;
  formula: string;
  totals: { students: number; fullDay: number; halfDay: number };
  departments: Array<{
    departmentId: number;
    departmentName: string;
    students: Array<{
      studentId: number;
      fullName: string;
      admissionNo: string;
      className: string;
      departmentId: number;
      beforeBreak: string | null;
      afterBreak: string | null;
      selectedDateAbsentDays: number | string | null;
      monthlyAbsentDays: number | string | null;
      absentDatesCount: number;
      history: Array<{ date: string; sessions: string[]; absentDays: number | string | null }>;
    }>;
  }>;
}
export function absenceReportPath(filters: AbsenceFilters, format?: "pdf" | "xlsx") {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  if (format) params.set("format", format);
  return `/attendance/daily/absence-report?${params}`;
}
export async function getDepartmentAbsenceReport(filters: AbsenceFilters, signal: AbortSignal) {
  try {
    return await apiRequest<DepartmentAbsenceReport>(absenceReportPath(filters), { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      throw new ApiError(
        "The server returned 404 for the Department Absence Report. Confirm that GET /api/attendance/daily/absence-report is deployed on the configured backend and that the selected academic year exists. No absence data was returned.",
        404,
        error.details,
      );
    }
    throw error;
  }
}
export const downloadDepartmentAbsenceReport = (filters: AbsenceFilters, format: "pdf" | "xlsx") =>
  apiBlobRequest(absenceReportPath(filters, format));
