import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { TeacherAssignmentsPage } from "@/components/teachers/TeacherAssignmentsPage";

export const Route = createFileRoute("/teacher-assignments")({
  component: () => (
    <DashboardLayout>
      <TeacherAssignmentsPage />
    </DashboardLayout>
  ),
});
