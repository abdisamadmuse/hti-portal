import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { SubjectsPage } from "@/components/subjects/SubjectsPage";

export const Route = createFileRoute("/subjects")({
  component: () => (
    <DashboardLayout>
      <SubjectsPage />
    </DashboardLayout>
  ),
});
