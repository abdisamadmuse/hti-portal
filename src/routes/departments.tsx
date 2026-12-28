import { createFileRoute } from "@tanstack/react-router";

import { DashboardLayout } from "@/components/DashboardLayout";
import { DepartmentsPage } from "@/components/departments/DepartmentsPage";

export const Route = createFileRoute("/departments")({
  component: DepartmentsRoute,
});

function DepartmentsRoute() {
  return (
    <DashboardLayout>
      <DepartmentsPage />
    </DashboardLayout>
  );
}
