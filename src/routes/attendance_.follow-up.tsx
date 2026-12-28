import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { AbsenceFollowUpPage } from "@/components/attendance/AbsenceFollowUpPage";

export const Route = createFileRoute("/attendance_/follow-up")({
  component: () => (
    <DashboardLayout>
      <AbsenceFollowUpPage />
    </DashboardLayout>
  ),
});
