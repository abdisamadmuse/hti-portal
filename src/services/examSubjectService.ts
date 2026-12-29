import { apiRequest } from "@/lib/api";
import type { ApiItemResponse, ApiListResponse } from "@/lib/types";
import type { ExamSubject, ExamSubjectInput, ExamSubjectUpdate } from "@/types/exam-results";

export const getExamSubjects = (examId: number) =>
  apiRequest<ApiListResponse<ExamSubject> | ExamSubject[]>(`/exams/${examId}/subjects`);
export const getExamSubjectById = (id: number) =>
  apiRequest<ApiItemResponse<ExamSubject> | ExamSubject>(`/exam-subjects/${id}`);
export const createExamSubject = (examId: number, payload: ExamSubjectInput) =>
  apiRequest<ApiItemResponse<ExamSubject> & { message?: string }>(`/exams/${examId}/subjects`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const updateExamSubject = (id: number, payload: ExamSubjectUpdate) =>
  apiRequest<ApiItemResponse<ExamSubject> & { message?: string }>(`/exam-subjects/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
export const deleteExamSubject = (id: number) =>
  apiRequest<{ message?: string }>(`/exam-subjects/${id}`, { method: "DELETE" });

export const getClassExamSubjects = (classId: number) =>
  apiRequest<ApiListResponse<ExamSubject> | ExamSubject[]>(
    `/exam-subjects?classId=${classId}&isActive=true`,
  );
