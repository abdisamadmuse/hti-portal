import { apiBlobRequest, apiRequest } from "@/lib/api";
import type {
  ExcelImportPreview,
  ExcelImportResult,
  ClassMarksImportPreview,
  ClassMarksImportResult,
  ManualEntrySheet,
  ManualMarkSavePayload,
  ManualMarkSaveSummary,
  MarkFilters,
  MarkHistoryResponse,
  StudentMark,
  LegacyImportPreview,
  LegacyImportResult,
  LegacyBatchPublicationResult,
  LegacyNgStatus,
  LegacySubjectMapping,
  AnnualMarksTemplateRequest,
  AnnualMarksImportPreview,
  AnnualMarksImportResult,
} from "@/types/exam-results";
import type { ApiItemResponse, ApiListResponse } from "@/lib/types";

export function downloadMarksTemplate({
  examId,
  classId,
  subjectId,
  classSectionId,
}: {
  examId: number;
  classId: number;
  subjectId: number;
  classSectionId?: number;
}) {
  const query = new URLSearchParams({
    examId: String(examId),
    classId: String(classId),
    subjectId: String(subjectId),
  });
  if (classSectionId) query.set("classSectionId", String(classSectionId));
  return apiBlobRequest(`/exam-marks/template?${query.toString()}`);
}

export function downloadClassMarksTemplate({
  examId,
  classId,
  classSectionId,
}: {
  examId: string | number;
  classId: string | number;
  classSectionId?: string | number;
}) {
  const query = new URLSearchParams({
    examId: String(examId),
    classId: String(classId),
    includeTotals: "false",
  });
  if (classSectionId) query.set("classSectionId", String(classSectionId));
  return apiBlobRequest(`/exam-marks/class-template?${query.toString()}`);
}

function fileBody(file: File) {
  const body = new FormData();
  body.append("file", file);
  return body;
}
export function downloadAnnualMarksTemplate(input: AnnualMarksTemplateRequest) {
  const query = new URLSearchParams();
  Object.entries(input).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });
  return apiBlobRequest(`/exam-marks/annual-template?${query}`);
}
export const previewAnnualMarksImport = (file: File) =>
  apiRequest<AnnualMarksImportPreview>("/exam-marks/annual-import/preview", {
    method: "POST",
    body: fileBody(file),
  });
export const importAnnualMarks = (file: File) =>
  apiRequest<AnnualMarksImportResult>("/exam-marks/annual-import/confirm", {
    method: "POST",
    body: fileBody(file),
  });
export const previewExcelMarksImport = (file: File) =>
  apiRequest<ExcelImportPreview>("/exam-marks/import/preview", {
    method: "POST",
    body: fileBody(file),
  });
export const confirmExcelMarksImport = (file: File) =>
  apiRequest<ExcelImportResult>("/exam-marks/import/confirm", {
    method: "POST",
    body: fileBody(file),
  });
export const previewClassMarksImport = (file: File) =>
  apiRequest<ClassMarksImportPreview>("/exam-marks/class-import/preview", {
    method: "POST",
    body: fileBody(file),
  });
export const confirmClassMarksImport = (file: File) =>
  apiRequest<ClassMarksImportResult>("/exam-marks/class-import/confirm", {
    method: "POST",
    body: fileBody(file),
  });

export function getManualEntrySheet({
  examId,
  classId,
  subjectId,
}: {
  examId: number;
  classId: number;
  subjectId: number;
}) {
  const query = new URLSearchParams({
    examId: String(examId),
    classId: String(classId),
    subjectId: String(subjectId),
  });
  return apiRequest<ManualEntrySheet>(`/exam-marks/entry-sheet?${query}`);
}
export const saveManualMarks = (payload: ManualMarkSavePayload) =>
  apiRequest<ManualMarkSaveSummary>("/exam-marks/manual", {
    method: "POST",
    body: JSON.stringify(payload),
  });
export function getMarks(filters: MarkFilters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined) query.set(key, String(value));
  });
  return apiRequest<ApiListResponse<StudentMark> | StudentMark[]>(
    `/exam-marks${query.size ? `?${query}` : ""}`,
  );
}
export const updateMark = (
  markId: number,
  payload: Partial<{
    theoryMark: number | null;
    practicalMark: number | null;
    monthlyAssessmentMark: number | null;
    markStatus: string;
    remarks: string;
    reason: string;
  }>,
) =>
  apiRequest<ApiItemResponse<StudentMark> & { message?: string }>(`/exam-marks/${markId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
export const getMarkHistory = (markId: number) =>
  apiRequest<MarkHistoryResponse>(`/exam-marks/${markId}/history`);

export function previewLegacyMarksImport(input: {
  file: File;
  academicYearId: number;
  termId: number;
  examId: number;
  departmentId: number;
  classId: number;
  classSectionId?: number;
  ngStatus: LegacyNgStatus;
}) {
  const body = new FormData();
  body.append("file", input.file);
  body.append("academicYearId", String(input.academicYearId));
  body.append("termId", String(input.termId));
  body.append("examId", String(input.examId));
  body.append("departmentId", String(input.departmentId));
  body.append("classId", String(input.classId));
  if (input.classSectionId) body.append("classSectionId", String(input.classSectionId));
  body.append("ngStatus", input.ngStatus);
  return apiRequest<LegacyImportPreview>("/legacy-results/import/preview", {
    method: "POST",
    body,
  });
}
export const commitLegacyMarksImport = (input: {
  importToken: string;
  subjectMappings: LegacySubjectMapping[];
  studentMappings: Array<{ row: number; legacyStudentKey: string | null }>;
  ngStatus: LegacyNgStatus;
  updateExisting: boolean;
}) =>
  apiRequest<LegacyImportResult>("/legacy-results/import/commit", {
    method: "POST",
    body: JSON.stringify({
      ...input,
      subjectMappings: input.subjectMappings.map(({ excelHeading, examSubjectId }) => ({
        excelHeading,
        examSubjectId,
      })),
    }),
  });

export const publishLegacyResultBatch = (batchId: number) =>
  apiRequest<LegacyBatchPublicationResult>(`/legacy-results/batches/${batchId}/publish`, {
    method: "POST",
  });
