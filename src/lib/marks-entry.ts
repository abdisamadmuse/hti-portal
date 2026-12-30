import {
  assessmentComponents,
  assessmentPayload,
  marksColumns,
  type AssessmentScores,
} from "./exam-assessment";
import { id } from "./exam-api";
import type {
  Exam,
  ExamSubject,
  ManualEntryStudent,
  ManualEntrySheet,
  MarkStatus,
  StudentMark,
} from "@/types/exam-results";

export type Scope = { examId: number; classId: number; subjectId: number };
export type Mode = "single" | "class" | "annual";
export type Selection = Partial<Scope> & {
  year?: number;
  term?: number;
  department?: number;
  section?: number;
  second?: number;
  mode?: Mode;
};
export function marksSearch(input: Record<string, unknown>): Selection {
  const out: Selection = {};
  for (const key of [
    "examId",
    "classId",
    "subjectId",
    "year",
    "term",
    "department",
    "section",
    "second",
  ] as const) {
    const n = Number(input[key]);
    if (Number.isSafeInteger(n) && (n > 0 || (key === "year" && n === 0))) out[key] = n;
  }
  if (input.mode === "annual" || input.mode === "class") out.mode = input.mode;
  return out;
}
export function classAssignments(active: ExamSubject[], classId: number) {
  const assigned = active.filter((a) => classId && id(a.classId) === classId);
  const subjects = assigned.filter((a) => {
    const key = id(a.subjectId);
    return Number.isSafeInteger(key) && key > 0;
  });
  return { subjects, missing: assigned.length - subjects.length };
}
export const canEnter = (exam?: Exam) => exam?.status === "Open" && !exam.resultsPublished;
export function canDownloadTemplate(exam: Exam | undefined, mode: Mode, second?: Exam) {
  if (mode === "annual") return canEnter(exam) && canEnter(second);
  return canEnter(exam) || (exam?.status === "Draft" && !exam.resultsPublished);
}
export const attendance = ["Present", "Absent", "Exempted"] as const;
export type ScoreKey = keyof AssessmentScores;
export type Draft = AssessmentScores & { status: MarkStatus; reason: string };
export type Edits = Record<number, Draft>;
export const blankScores = { theory: "", monthly: "", practical: "" };
export function components(config: ExamSubject) {
  return assessmentComponents
    .filter(([flag]) => config[flag])
    .map(([, max, field, , name]) => ({
      field,
      max: Number(config[max]),
      title:
        field === "theory" ? marksColumns([config]).first : field === "monthly" ? "Monthly" : name,
    }));
}
export function baseline(mark?: StudentMark | null): Draft {
  const status =
    mark?.resultStatus === "Absent" || mark?.resultStatus === "Exempted"
      ? mark.resultStatus
      : mark?.resultStatus === "Pass" || mark?.resultStatus === "Fail"
        ? "Present"
        : (mark?.markStatus ?? "Present");
  const scores = { ...blankScores };
  if (status === "Present")
    for (const [, , field, key] of assessmentComponents) {
      const v = mark?.[key];
      scores[field] = v == null ? "" : String(v);
    }
  return { ...scores, status, reason: "" };
}
export function changed(a: Draft, b: Draft) {
  return (
    a.status !== b.status ||
    assessmentComponents.some(
      ([, , field]) =>
        a[field].trim() !== b[field].trim() &&
        (a[field].trim() === "" ||
          b[field].trim() === "" ||
          Number(a[field]) !== Number(b[field]) ||
          !/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(a[field].trim())),
    )
  );
}
export function inspect(d: Draft, c: ExamSubject) {
  const errors: Partial<Record<ScoreKey | "status", string>> = {};
  if (!attendance.includes(d.status)) errors.status = "Choose a valid attendance status.";
  let cents = 0;
  if (d.status === "Present")
    for (const { field, max } of components(c)) {
      const v = d[field].trim();
      if (!v) errors[field] = "Required";
      else if (!/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(v) || !Number.isFinite(Number(v)))
        errors[field] = "Use 0 or more, up to 2 decimals.";
      else if (Number(v) > max) errors[field] = "Maximum " + max;
      else cents += Math.round(Number(v) * 100);
    }
  const valid = !Object.keys(errors).length;
  const total = valid && d.status === "Present" ? cents / 100 : null;
  return {
    errors,
    valid,
    total,
    percentage: total === null ? null : (total * 100) / Number(c.totalMaxMarks),
    result: !valid
      ? "Pending"
      : total === null
        ? d.status
        : total >= Number(c.passMark)
          ? "Pass"
          : "Fail",
  };
}
export function markRow(student: ManualEntryStudent, draft: Draft | undefined, c: ExamSubject) {
  const original = baseline(student.mark);
  const value = draft ?? original;
  const dirty = !!draft && changed(value, original);
  const check = inspect(value, c);
  const reasonNeeded = dirty && !!student.mark && !value.reason.trim();
  const recorded =
    !!student.mark && inspect(original, c).valid && student.mark.resultStatus !== "Missing";
  const preview = dirty || !recorded;
  return {
    student,
    value,
    dirty,
    recorded,
    reasonNeeded,
    invalid: dirty && (!check.valid || reasonNeeded),
    errors: check.errors,
    total: preview ? check.total : student.mark?.totalMark,
    percentage: preview ? check.percentage : student.mark?.percentage,
    result:
      !dirty && !recorded
        ? "Pending"
        : preview
          ? check.result
          : (student.mark?.resultStatus ?? "Recorded"),
  };
}
export type SheetRow = ReturnType<typeof markRow>;
export function checkSheet(sheet: ManualEntrySheet, scope: Scope) {
  const ids = sheet.students.map(id);
  if (ids.some((n) => !n) || new Set(ids).size !== ids.length)
    throw Error("The sheet has missing or duplicate student IDs. Refresh before entering marks.");
  if (
    id(sheet.exam) !== scope.examId ||
    id(sheet.class) !== scope.classId ||
    id(sheet.subject) !== scope.subjectId
  )
    throw Error("The entry sheet does not match the selected examination, class and subject.");
  const c = sheet.configuration;
  if (
    !components(c).length ||
    components(c).some((k) => !(k.max > 0)) ||
    !(Number(c.totalMaxMarks) > 0) ||
    c.passMark == null ||
    !(Number(c.passMark) >= 0 && Number(c.passMark) <= Number(c.totalMaxMarks))
  )
    throw Error("Invalid assessment settings. Review Exam Subjects.");
  return sheet;
}
export function entryPayload(row: SheetRow, c: ExamSubject) {
  if (!row.dirty || row.invalid) throw Error("Only complete modified rows can be submitted.");
  const scores = assessmentPayload(row.value, row.value.status, c, !!row.student.mark);
  for (const [flag, , , key] of assessmentComponents) if (!c[flag]) delete scores[key];
  return {
    markStatus: row.value.status,
    ...scores,
    ...(row.student.mark ? { reason: row.value.reason.trim() } : {}),
  };
}
export function pasteEdits(
  text: string,
  visible: SheetRow[],
  start: number,
  column: number,
  config: ExamSubject,
) {
  const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  const columns = components(config);
  const patch: Edits = {};
  lines.forEach((line, index) => {
    const row = visible[start + index];
    if (!row || row.value.status !== "Present" || row.student.mark)
      throw Error("Paste only into available unsaved Present rows.");
    const d = { ...row.value };
    line.split("\t").forEach((cell, i) => {
      const col = columns[column + i];
      if (!col) throw Error("Pasted values extend beyond the enabled components.");
      d[col.field] = cell.trim();
    });
    patch[id(row.student)] = d;
  });
  return patch;
}
