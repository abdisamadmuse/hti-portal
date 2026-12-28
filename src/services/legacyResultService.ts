import { apiRequest } from "@/lib/api";

export type LegacyBatch = {
  id: number;
  academicYearId: number;
  termId: number;
  termName?: string;
  examId: number;
  departmentId: number;
  classId: number;
  classSectionId: number | null;
  sourceFilename: string;
  worksheetName: string;
  status: "Draft" | "Validated" | "Published" | "Archived";
  publishedAt: string | null;
  createdAt: string;
};

export type LegacyResultSubject = {
  id: number;
  excelHeading: string;
  displayOrder: number;
  examSubjectId: number;
  subject: { id: number; name: string; code: string } | null;
};

export type LegacyResultMark = {
  id: number;
  mark: number | null;
  markStatus: "Present" | "Missing" | "Absent" | "Cheated";
  rawValue: string | null;
  subject: LegacyResultSubject;
};

export type LegacyResultStudent = {
  id: number;
  registeredStudentId: number | null;
  admissionNo: string | null;
  resultReference: string;
  studentName: string;
  total: number | null;
  result: string | null;
  marks: LegacyResultMark[];
};

export type LegacyBatchDetails = {
  batch: LegacyBatch;
  subjects: LegacyResultSubject[];
  students: LegacyResultStudent[];
};

export type LegacyAcademicProgress = LegacyBatchDetails & {
  termResults: Array<{
    batchId: number;
    termId: number;
    termName: string;
    publishedAt: string | null;
    student: LegacyResultStudent;
    subjects: LegacyResultSubject[];
  }>;
  profile: {
    studentName: string;
    resultReference: string;
    admissionNo: string | null;
    academicYear: string | null;
    department: string | null;
    className: string | null;
  };
};

export const getLegacyBatches = () =>
  apiRequest<{ count: number; data: LegacyBatch[] }>("/legacy-results/batches");

export const getLegacyBatch = (batchId: number) =>
  apiRequest<LegacyBatchDetails>(`/legacy-results/batches/${batchId}`);

export const publishLegacyBatch = (batchId: number) =>
  apiRequest<{ batchId: number; status: "Published"; publishedAt: string; message: string }>(
    `/legacy-results/batches/${batchId}/publish`,
    { method: "POST" },
  );

export type LegacyMarkCorrection = {
  mark: number | null;
  markStatus: LegacyResultMark["markStatus"];
  reason: string;
};

export const updateLegacyMark = (batchId: number, markId: number, correction: LegacyMarkCorrection) =>
  apiRequest<unknown>(`/legacy-results/batches/${batchId}/marks/${markId}`, {
    method: "PATCH",
    body: JSON.stringify(correction),
  });

export const getPublicLegacyResult = (reference: string) => {
  const query = new URLSearchParams({ reference: reference.trim() });
  return apiRequest<{
    batch: LegacyBatch;
    student: LegacyResultStudent;
    subjects: LegacyResultSubject[];
    termResults?: LegacyAcademicProgress["termResults"];
    profile?: LegacyAcademicProgress["profile"];
  }>(`/legacy-results/public?${query}`).then(({ batch, student, subjects, termResults, profile }) => ({
    batch, students: [student], subjects,
    termResults: termResults ?? [{ batchId: batch.id, termId: batch.termId, termName: batch.termName || `Term ${batch.termId}`, publishedAt: batch.publishedAt, student, subjects }],
    profile: profile ?? { studentName: student.studentName, resultReference: student.resultReference, admissionNo: student.admissionNo, academicYear: null, department: null, className: null },
  }));
};
