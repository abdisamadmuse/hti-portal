import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { TeachersPage } from "@/components/teachers/TeachersPage";

export const Route = createFileRoute("/teachers")({
  component: () => (
    <DashboardLayout>
      <TeachersPage />
    </DashboardLayout>
  ),
});
