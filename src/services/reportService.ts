import { apiBlobRequest, apiRequest } from "@/lib/api";
import type {
  DepartmentAnalysis,
  ReportDownloadResult,
  SubjectAnalysis,
} from "@/types/exam-results";

function safeFilename(value: string) {
  return [...value]
    .map((character) =>
      character.charCodeAt(0) < 32 || '\\/:*?"<>|'.includes(character) ? "_" : character,
    )
    .join("")
    .replace(/\s+/g, "_");
}
function filenameFrom(headers: Headers, fallback: string) {
  const value = headers.get("content-disposition") ?? "";
  const encoded = value.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const plain = value.match(/filename="?([^";]+)"?/i)?.[1];
  try {
    return safeFilename(decodeURIComponent(encoded ?? plain ?? fallback));
  } catch {
    return safeFilename(plain ?? fallback);
  }
}
async function download(endpoint: string, fallback: string): Promise<ReportDownloadResult> {
  const { blob, headers } = await apiBlobRequest(endpoint);
  const filename = filenameFrom(headers, fallback);
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
  return { filename, contentType: blob.type };
}
export const downloadClassResultExcel = ({
  examId,
  classId,
  fallbackName,
}: {
  examId: number;
  classId: number;
  fallbackName?: string;
}) =>
  download(
    `/reports/class/${classId}/excel?examId=${examId}`,
    fallbackName ?? `exam_${examId}_class_${classId}_results.xlsx`,
  );
const studentPath = (studentId: number, examId: number) =>
  `/reports/student/${studentId}/pdf?examId=${examId}`;
export const previewStudentReport = (studentId: number, examId: number) =>
  apiBlobRequest(studentPath(studentId, examId));
export const downloadStudentReportCard = ({
  examId,
  studentId,
  fallbackName,
}: {
  examId: number;
  studentId: number;
  fallbackName?: string;
}) =>
  download(
    studentPath(studentId, examId),
    fallbackName ?? `student_${studentId}_exam_${examId}_report.pdf`,
  );
export const getSubjectAnalysis = ({
  examId,
  classId,
  subjectId,
}: {
  examId: number;
  classId: number;
  subjectId: number;
}) =>
  apiRequest<SubjectAnalysis>(
    `/reports/subject/${subjectId}/analysis?examId=${examId}&classId=${classId}`,
  );
export const getDepartmentAnalysis = ({
  examId,
  departmentId,
}: {
  examId: number;
  departmentId: number;
}) =>
  apiRequest<DepartmentAnalysis>(`/reports/department/${departmentId}/analysis?examId=${examId}`);
