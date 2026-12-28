import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DisciplinePage } from "@/components/discipline/DisciplinePage";

export const Route = createFileRoute("/discipline")({
  component: () => (
    <DashboardLayout>
      <DisciplinePage />
    </DashboardLayout>
  ),
});
