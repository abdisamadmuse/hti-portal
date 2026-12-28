import { createFileRoute } from "@tanstack/react-router";
import { ExamSubjectsPage } from "@/components/exams/ExamSubjectsPage";
export const Route = createFileRoute("/exams/subjects")({
  validateSearch: (input: Record<string, unknown>): { examId?: number; classId?: number } => {
    const positive = (v: unknown) =>
      Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined;
    return { examId: positive(input.examId), classId: positive(input.classId) };
  },
  component: ExamSubjectsPage,
});
