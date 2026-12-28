import { apiRequest } from "@/lib/api";
import type {
  ApiItemResponse,
  ApiListResponse,
  TeacherAssignment,
  TeacherAssignmentInput,
} from "@/lib/types";

export function getTeacherAssignments(filters?: Partial<TeacherAssignmentInput>) {
  const query = new URLSearchParams();
  if (filters)
    Object.entries(filters).forEach(
      ([key, value]) => value !== undefined && value !== null && query.set(key, String(value)),
    );
  return apiRequest<ApiListResponse<TeacherAssignment>>(
    `/teacher-assignments${query.size ? `?${query}` : ""}`,
  );
}
export const getTeacherAssignment = (id: number) =>
  apiRequest<ApiItemResponse<TeacherAssignment>>(`/teacher-assignments/${id}`);
export const createTeacherAssignment = (data: TeacherAssignmentInput) =>
  apiRequest<ApiItemResponse<TeacherAssignment> & { message?: string }>("/teacher-assignments", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateTeacherAssignment = ({
  id,
  data,
}: {
  id: number;
  data: Partial<TeacherAssignmentInput>;
}) =>
  apiRequest<ApiItemResponse<TeacherAssignment> & { message?: string }>(
    `/teacher-assignments/${id}`,
    { method: "PUT", body: JSON.stringify(data) },
  );
export const deleteTeacherAssignment = (id: number) =>
  apiRequest<{ message: string }>(`/teacher-assignments/${id}`, { method: "DELETE" });
