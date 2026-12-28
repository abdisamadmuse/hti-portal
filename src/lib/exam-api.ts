import type { AcademicYear, ApiListResponse, Term } from "./types";
import type { Exam, ExamStatus, ExamType, PublicationResponse } from "@/types/exam-results";
import type { QueryClient } from "@tanstack/react-query";
import {
  createExam,
  updateExam,
  deleteExam,
  updateExamStatus,
  unpublishExamResults,
} from "@/services/examService";

export type Reference = number | string | { id?: number; _id?: number; name?: string };
export function id(ref?: Reference | null): number {
  return Number(typeof ref === "object" ? (ref?.id ?? ref?._id) : ref) || 0;
}
export function label(ref: Reference, rows: Reference[] = []) {
  const match = rows.find((r) => id(r) === id(ref));
  return (
    (typeof ref === "object" && ref?.name) ||
    (typeof match === "object" && match?.name) ||
    (id(ref) ? "#" + id(ref) : "—")
  );
}
export function rows<T>(response?: T[] | { data: T[] }) {
  return Array.isArray(response) ? response : (response?.data ?? []);
}
export function syncExam(client: QueryClient, result: PublicationResponse) {
  const exam = result.data ?? result.exam;
  if (!exam?.status || !id(exam)) return;
  client.setQueryData(["exams", "details", id(exam)], { data: exam });
  client.setQueriesData<ApiListResponse<Exam> | Exam[]>({ queryKey: ["exams", "list"] }, (old) => {
    if (!old) return old;
    const data = rows(old).map((row) => (id(row) === id(exam) ? { ...row, ...exam } : row));
    return Array.isArray(old) ? data : { ...old, data };
  });
}
export type Catalog = { years: AcademicYear[]; terms: Term[] };
export const types: Record<ExamType, string> = {
  ContinuousAssessment: "Continuous Assessment",
  Midterm: "Midterm",
  Final: "Final",
  Supplementary: "Supplementary",
  Other: "Other",
};
export const colors: Record<ExamStatus, string> = {
  Draft: "#b45309",
  Open: "#2563eb",
  Published: "#059669",
  Closed: "#64748b",
};
export const statuses = Object.keys(colors) as ExamStatus[];
export const actions = {
  Draft: ["View Details", "Edit Exam", "Open Exam", "Delete Exam"],
  Open: ["View Details", "Check Readiness", "Return to Draft", "Close Exam"],
  Published: ["View Details", "Unpublish Results"],
  Closed: ["View Details", "Reopen Exam"],
} as const;
export type Action = (typeof actions)[ExamStatus][number];
export function transition(exam: Exam, action: Action) {
  if (!(actions[exam.status] as readonly Action[]).includes(action))
    throw new Error("This action is unavailable for the current status.");
  const key = id(exam);
  switch (action) {
    case "Delete Exam":
      return deleteExam(key);
    case "Unpublish Results":
      return unpublishExamResults(key);
    case "Open Exam":
    case "Reopen Exam":
      return updateExamStatus({ id: key, status: "Open" });
    case "Close Exam":
      return updateExamStatus({ id: key, status: "Closed" });
    case "Return to Draft":
      return updateExamStatus({ id: key, status: "Draft" });
    default:
      throw new Error("Invalid exam transition");
  }
}
export const date = (v?: string) =>
  v
    ? new Date(v.slice(0, 10) + "T00:00:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

export const options = (items: (Reference & { name: string })[]) =>
  Object.fromEntries(items.map((x) => [String(id(x)), x.name]));

export function saveDraft(
  exam: Exam | undefined,
  refs: Catalog,
  {
    academic,
    term,
    name,
    type,
    start,
    end,
  }: Record<"academic" | "term" | "name" | "type" | "start" | "end", string>,
) {
  const terms = refs.terms.filter((t) => id(t.academicYearId) === Number(academic));
  if (exam && exam.status !== "Draft") throw new Error("Only draft exams may be edited.");
  if (!academic || !refs.years.some((y) => id(y) === Number(academic)))
    throw new Error("Choose a valid academic year.");
  if (!term || !terms.some((t) => id(t) === Number(term)))
    throw new Error("Choose a term for this academic year.");
  if (!name.trim() || !Object.hasOwn(types, type))
    throw new Error("Enter an exam name and select an exam type.");
  if (start && end && end < start) throw new Error("End date cannot be earlier than start date.");
  const data = {
    name: name.trim(),
    academicYearId: Number(academic),
    termId: Number(term),
    examType: type as ExamType,
    startDate: start || null,
    endDate: end || null,
  };
  return exam ? updateExam({ id: id(exam), data }) : createExam(data);
}
