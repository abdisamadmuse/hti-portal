import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { GradingScales } from "@/components/exam-results/GradingScales";
export const Route = createFileRoute("/grading-scales")({
  component: () => (
    <DashboardLayout>
      <GradingScales />
    </DashboardLayout>
  ),
});
