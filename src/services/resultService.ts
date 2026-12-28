import { apiRequest } from "@/lib/api";
import type {
  ClassResultResponse,
  ResultCalculationPayload,
  ResultCalculationResponse,
  StudentResultResponse,
} from "@/types/exam-results";
export const calculateClassResults = (payload: ResultCalculationPayload) =>
  apiRequest<ResultCalculationResponse>("/results/calculate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export const getClassResults = ({ examId, classId }: ResultCalculationPayload) =>
  apiRequest<ClassResultResponse>(`/results/class/${classId}?examId=${examId}`);
export const getStudentResults = (studentId: number, examId?: number) =>
  apiRequest<StudentResultResponse>(
    `/results/student/${studentId}${examId ? `?examId=${examId}` : ""}`,
  );
