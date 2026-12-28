import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { NewStudentPage } from "@/components/students/NewStudentPage";

export const Route = createFileRoute("/students_/new")({
  component: () => (
    <DashboardLayout>
      <NewStudentPage />
    </DashboardLayout>
  ),
});
