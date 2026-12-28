import { createFileRoute } from "@tanstack/react-router";
import { ExamPage } from "@/components/exams/ExamPage";
export const Route = createFileRoute("/exams/manage")({
  component: ExamPage,
});
