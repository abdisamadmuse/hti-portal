import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { AttendancePage } from "@/components/attendance/AttendancePage";

export const Route = createFileRoute("/attendance")({
  component: () => (
    <DashboardLayout>
      <AttendancePage />
    </DashboardLayout>
  ),
});
