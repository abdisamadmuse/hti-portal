import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { AttendanceReportsPage } from "@/components/attendance/AttendanceReportsPage";

export const Route = createFileRoute("/attendance_/reports")({
  component: () => (
    <DashboardLayout>
      <AttendanceReportsPage />
    </DashboardLayout>
  ),
});
