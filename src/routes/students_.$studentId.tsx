import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { StudentProfilePage } from "@/components/students/StudentProfilePage";

export const Route = createFileRoute("/students_/$studentId")({
  component: () => {
    const { studentId } = Route.useParams();
    return (
      <DashboardLayout>
        <StudentProfilePage studentId={Number(studentId)} />
      </DashboardLayout>
    );
  },
});
