import { apiRequest } from "@/lib/api";
import { getStudents, type StudentQuery } from "@/lib/students-api";
import type { AttendanceFilters } from "@/lib/attendance-api";
import { collectPages } from "@/lib/dashboard-summary";
import type { ApiListResponse, Attendance, Department } from "@/lib/types";

type DashboardCounts = Record<"Present" | "Absent" | "Late" | "Permission", number>;
export interface DashboardAttendance {
  date: string;
  session: "BeforeBreak" | "AfterBreak";
  counts: DashboardCounts & { Free?: number };
  recorded: number;
  percentages: Record<keyof DashboardCounts, number | null> & { Free?: number | null };
  presentPercentage: number | null;
  hasData: boolean;
}
export interface DashboardDepartment {
  id: number;
  name: string;
  code: string;
  total: number;
  vocational: number;
  secondary: number;
  other: number;
  classes: Array<{
    id: number;
    name: string;
    departmentId: number;
    academicYearId: number;
    programId: number;
    shift: string;
    total: number;
    vocational: number;
    secondary: number;
    other: number;
  }>;
}
export interface DashboardData {
  filters: {
    academicYearId: number | null;
    departmentIds: number[];
    date: string;
    session: DashboardAttendance["session"];
    trendSession: DashboardAttendance["session"];
    weekStart: string;
    weekEnd: string;
    timezone: string;
  };
  students: {
    total: number;
    male: number;
    female: number;
    vocational: { total: number; male: number; female: number };
    secondary: { total: number; male: number; female: number };
    other: { total: number; male: number; female: number };
  };
  departments: DashboardDepartment[];
  todayAttendance: DashboardAttendance;
  weeklyAttendance: Array<DashboardAttendance & { dayName: string }>;
  upcomingActivities: Array<{ id?: number; title?: string; name?: string; date?: string }>;
  upcomingActivitiesAvailable: boolean;
  definitions: Record<string, string>;
}
export interface DashboardFilters {
  academicYearId?: number;
  date: string;
  session: DashboardAttendance["session"];
  trendSession: DashboardAttendance["session"];
  weekStart: string;
}
export async function getDashboard(filters: DashboardFilters, signal?: AbortSignal) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value != null) query.set(key, String(value));
  });
  const response = await apiRequest<{ data: DashboardData }>(`/dashboard?${query}`, { signal });
  return response.data;
}

export const getDashboardStudents = (filters: StudentQuery) =>
  collectPages((page) => getStudents({ ...filters, page, limit: 100 }));

export async function getDashboardAttendance(filters: AttendanceFilters) {
  const dailyQuery = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined) dailyQuery.set(key, String(value));
  });
  const first = await apiRequest<ApiListResponse<Attendance>>(`/attendance/daily?${dailyQuery}`);
  // The existing attendance endpoint can return an unpaginated list.
  if (first.totalPages == null && first.total == null && first.page == null) return first.data;
  return collectPages<Attendance>((page) => {
    if (page === 1) return Promise.resolve(first);
    const query = new URLSearchParams({
      page: String(page),
      limit: String(first.limit ?? Math.max(first.data.length, 1)),
    });
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined) query.set(key, String(value));
    });
    return apiRequest<ApiListResponse<Attendance>>(`/attendance/daily?${query}`);
  });
}

export async function getDashboardDepartments() {
  const response = await apiRequest<ApiListResponse<Department> | Department[]>("/departments");
  return Array.isArray(response) ? response : response.data;
}
