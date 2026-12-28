import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { StudentsPage } from "@/components/students/StudentsPage";

export const Route = createFileRoute("/students")({
  component: () => (
    <DashboardLayout>
      <StudentsPage />
    </DashboardLayout>
  ),
});
