import type { Mode, Scope } from "./marks-entry";
import type {
  AnnualMarksImportPreview,
  ClassMarksImportPreview,
  ExcelImportPreview,
  AnnualMarksTerm,
} from "@/types/exam-results";
import { annualTerms, isValidAnnualPreview } from "./annual-marks";
import { id } from "./exam-api";
export type ImportContext = Scope & {
  mode: Mode;
  academicYearId: number;
  classSectionId: number;
  term1ExamId: number;
  term2ExamId: number;
};
export type Preview = ExcelImportPreview | ClassMarksImportPreview | AnnualMarksImportPreview;
export type Part = AnnualMarksTerm | ExcelImportPreview | ClassMarksImportPreview;
export function parts(data: Preview): { label: string; data: Part }[] {
  return "terms" in data
    ? annualTerms(data.terms)
    : [{ label: data.exam?.name ?? "Workbook", data }];
}
export function validatePreview(data: Preview, c: ImportContext) {
  if (data.valid !== true || data.errors?.length)
    return data.message || "The workbook contains errors. Correct them and validate again.";
  const entries = parts(data);
  if (c.mode === "annual") {
    if (!("terms" in data) || !isValidAnnualPreview(data))
      return "Both terms must pass validation.";
  } else if ("terms" in data) return "This workbook has a different import mode.";
  for (const [i, { data: p }] of entries.entries()) {
    if (p.valid === false || p.errors?.length || Number(p.summary?.errors) > 0)
      return "Review the validation errors before confirming.";
    const examId = id(p.exam) || ("examId" in p ? Number(p.examId) : 0);
    if (examId !== (i === 1 ? c.term2ExamId : c.examId))
      return "Workbook examination does not match the selection.";
    const config = "configuration" in p ? p.configuration : undefined;
    if (id(config?.classId ?? ("class" in p ? p.class : undefined)) !== c.classId)
      return "Workbook class does not match the selection.";
    if (c.mode === "single" && id(config?.subjectId) !== c.subjectId)
      return "Workbook subject does not match the selection.";
    if (c.mode !== "single" && config) return "Expected an entire class workbook.";
  }
  return "";
}
export function fileProblem(files: File[]) {
  if (files.length !== 1) return "Choose one workbook at a time.";
  if (!/\.xlsx$/i.test(files[0].name)) return "Only .xlsx workbooks are supported.";
  if (!files[0].size || files[0].size > 10 * 1024 * 1024)
    return "Choose a nonempty workbook up to 10 MB.";
  return "";
}
// The annual preview identifies exams and classes but omits section IDs.
export async function checkSection(file: File, section: number) {
  const xlsx = await import("xlsx");
  const sheets = ["T1 Information", "T2 Information"];
  const workbook = xlsx.read(await file.arrayBuffer(), { sheets, sheetRows: 50 });
  for (const name of sheets) {
    const sheet = workbook.Sheets[name];
    const values = sheet ? xlsx.utils.sheet_to_json<unknown[]>(sheet, { header: 1 }) : [];
    const row = values.find((r) => r[0] === "Class Section ID");
    if (Number(row?.[1]) !== section)
      throw Error(
        "Workbook section does not match the selection. Use the official two-term template.",
      );
  }
}
