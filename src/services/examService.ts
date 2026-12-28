import { apiRequest } from "@/lib/api";
import type { ApiItemResponse, ApiListResponse } from "@/lib/types";
import type {
  Exam,
  ExamFilters,
  ExamInput,
  ExamStatus,
  PublicationResponse,
} from "@/types/exam-results";

export function getExams(filters: ExamFilters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const suffix = query.size ? `?${query.toString()}` : "";
  return apiRequest<ApiListResponse<Exam>>(`/exams${suffix}`);
}
export const getExam = (id: number) => apiRequest<ApiItemResponse<Exam>>(`/exams/${id}`);
export const createExam = (data: ExamInput) =>
  apiRequest<ApiItemResponse<Exam> & { message: string }>("/exams", {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateExam = ({ id, data }: { id: number; data: ExamInput }) =>
  apiRequest<ApiItemResponse<Exam> & { message: string }>(`/exams/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
export const updateExamStatus = ({ id, status }: { id: number; status: ExamStatus }) =>
  apiRequest<ApiItemResponse<Exam> & { message: string }>(`/exams/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
export const deleteExam = (id: number) =>
  apiRequest<{ message: string }>(`/exams/${id}`, { method: "DELETE" });
export const publishExamResults = (examId: number) =>
  apiRequest<PublicationResponse>(`/exams/${examId}/publish`, { method: "PATCH" });
export const unpublishExamResults = (examId: number) =>
  apiRequest<PublicationResponse>(`/exams/${examId}/unpublish`, { method: "PATCH" });

export interface ExamReadiness {
  examId: number;
  status: "Open";
  readyToPublish: boolean;
  classes: number;
  errors: import("@/types/exam-results").PublicationError[];
}
export const getExamReadiness = (examId: number, options?: RequestInit) =>
  apiRequest<{ data: ExamReadiness }>(`/exams/${examId}/readiness`, options);

export function setClassPublication(examId: number, classId: number, publish: boolean) {
  return apiRequest<PublicationResponse>(
    "/exams/" + examId + "/classes/" + classId + (publish ? "/publish" : "/unpublish"),
    { method: "PATCH" },
  );
}
