import { apiRequest } from "@/lib/api";

export type AnnualSubject = {
  id: number;
  term: "TermOne" | "TermTwo";
  heading: string;
  displayOrder: number;
  maximumMark: number;
};
export type AnnualMark = {
  id: number;
  subject: AnnualSubject;
  mark: number | null;
  markStatus: "Present" | "Missing" | "Absent" | "Cheated";
  rawValue: string | null;
};
export type AnnualStudent = {
  id: number;
  studentReference: string;
  studentName: string;
  termOneTotal: number;
  termTwoTotal: number;
  marks: AnnualMark[];
};
export type AnnualBatch = {
  id: number;
  academicYear: string;
  departmentName: string;
  className: string;
  sectionName: string | null;
  passMark: number;
  sourceFilename: string;
  worksheetName: string;
  status: "Validated" | "Published" | "Archived";
  publishedAt: string | null;
};
export type AnnualDetails = {
  batch: AnnualBatch;
  subjects: AnnualSubject[];
  students: AnnualStudent[];
};
export type AnnualPreviewMark = {
  heading: string;
  term: "TermOne" | "TermTwo";
  mark: number | null;
  markStatus: "Present" | "Missing" | "Absent" | "Cheated";
  rawValue: string;
};
export type AnnualPreview = {
  importToken: string;
  worksheet: string;
  subjects: { termOne: string[]; termTwo: string[] };
  students: Array<{
    row: number;
    studentReference: string;
    studentName: string;
    termOneTotal: number;
    termTwoTotal: number;
    marks: AnnualPreviewMark[];
    errors: string[];
  }>;
  errors: Array<{ row: number; message: string }>;
  summary: {
    students: number;
    termOneSubjects: number;
    termTwoSubjects: number;
    numericMarks: number;
    ngValues: number;
    invalidRows: number;
  };
};

export function previewTemporaryAnnual(input: {
  file: File;
  academicYear: string;
  departmentName: string;
  className: string;
  sectionName?: string;
  passMark: number;
  ngStatus: "Missing" | "Absent";
}) {
  const body = new FormData();
  body.append("file", input.file);
  Object.entries(input).forEach(([key, value]) => {
    if (key !== "file" && value) body.append(key, String(value));
  });
  return apiRequest<AnnualPreview>("/temporary-annual-results/import/preview", {
    method: "POST",
    body,
  });
}
export const commitTemporaryAnnual = (importToken: string, replaceExisting: boolean) =>
  apiRequest<{ batchId: number; status: string; message: string }>(
    "/temporary-annual-results/import/commit",
    { method: "POST", body: JSON.stringify({ importToken, replaceExisting }) },
  );
export const getTemporaryAnnualBatches = () =>
  apiRequest<{ count: number; data: AnnualBatch[] }>("/temporary-annual-results/batches");
export const getTemporaryAnnualBatch = (id: number) =>
  apiRequest<AnnualDetails>(`/temporary-annual-results/batches/${id}`);
export const publishTemporaryAnnual = (id: number) =>
  apiRequest(`/temporary-annual-results/batches/${id}/publish`, { method: "POST" });
export const updateTemporaryAnnualBatch = (
  id: number,
  input: { departmentName: string; className: string; passMark: number },
) =>
  apiRequest<{ batch: AnnualBatch; message?: string }>(`/temporary-annual-results/batches/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
export const deleteTemporaryAnnualBatch = (id: number) =>
  apiRequest<{ message?: string }>(`/temporary-annual-results/batches/${id}`, {
    method: "DELETE",
  });
export const updateTemporaryAnnualMark = (
  batchId: number,
  markId: number,
  input: { mark: number | null; markStatus: AnnualMark["markStatus"] },
) =>
  apiRequest<{ message: string }>(`/temporary-annual-results/batches/${batchId}/marks/${markId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
export const getPublicTemporaryAnnualResult = (studentId: string) =>
  apiRequest<{ batch: AnnualBatch; subjects: AnnualSubject[]; student: AnnualStudent }>(
    `/temporary-annual-results/public?${new URLSearchParams({ reference: studentId.trim() })}`,
  );
