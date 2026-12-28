import { apiRequest } from "@/lib/api";
import type { ApiItemResponse, ApiListResponse, Subject, SubjectInput } from "@/lib/types";

export const getSubjects = () => apiRequest<ApiListResponse<Subject> | Subject[]>("/subjects");
export const getSubject = (id: number) =>
  apiRequest<ApiItemResponse<Subject> | Subject>(`/subjects/${id}`);
export const getGeneralSubjects = () =>
  apiRequest<ApiListResponse<Subject> | Subject[]>("/subjects/general");
export const getCoreSubjects = (departmentId: number) =>
  apiRequest<ApiListResponse<Subject> | Subject[]>(`/subjects/core/${departmentId}`);
export const createSubject = (data: SubjectInput) =>
  apiRequest<ApiItemResponse<Subject> & { message?: string }>("/subjects", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateSubject = ({ id, data }: { id: number; data: Partial<SubjectInput> }) =>
  apiRequest<ApiItemResponse<Subject> & { message?: string }>(`/subjects/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const deleteSubject = (id: number) =>
  apiRequest<{ message?: string }>(`/subjects/${id}`, { method: "DELETE" });
