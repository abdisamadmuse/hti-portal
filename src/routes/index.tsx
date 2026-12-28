import "@/components/dashboard/AcademicDashboard.css";
import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardPage } from "@/components/dashboard/DashboardPage";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <DashboardLayout>
      <DashboardPage />
    </DashboardLayout>
  );
}
