import { apiRequest } from "@/lib/api";
import type { ApiItemResponse, ApiListResponse, Teacher, TeacherInput } from "@/lib/types";

export const getTeachers = () => apiRequest<ApiListResponse<Teacher> | Teacher[]>("/teachers");
export const getTeacher = (id: number) =>
  apiRequest<ApiItemResponse<Teacher> | Teacher>(`/teachers/${id}`);
export const getTeachersByDepartment = (departmentId: number) =>
  apiRequest<ApiListResponse<Teacher> | Teacher[]>(`/teachers/department/${departmentId}`);
export const createTeacher = (data: TeacherInput) =>
  apiRequest<ApiItemResponse<Teacher> & { message?: string }>("/teachers", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateTeacher = ({ id, data }: { id: number; data: Partial<TeacherInput> }) =>
  apiRequest<ApiItemResponse<Teacher> & { message?: string }>(`/teachers/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteTeacher = (id: number) =>
  apiRequest<{ message?: string }>(`/teachers/${id}`, { method: "DELETE" });

export interface TeacherAttendanceAccountResult {
  message: string;
  data: {
    user: {
      id: number;
      fullName: string;
      username: string;
      phone: string;
      role: string;
      teacherId: number;
    };
    temporaryPassword: string;
  };
}

export const createTeacherAttendanceAccount = (teacherId: number) =>
  apiRequest<TeacherAttendanceAccountResult>(`/teachers/${teacherId}/attendance-account`, {
    method: "POST",
    body: JSON.stringify({}),
  });
