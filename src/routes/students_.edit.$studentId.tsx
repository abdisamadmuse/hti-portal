import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { NewStudentPage } from "@/components/students/NewStudentPage";

export const Route = createFileRoute("/students_/edit/$studentId")({
  component: () => {
    const { studentId } = Route.useParams();
    return (
      <DashboardLayout>
        <NewStudentPage studentId={Number(studentId)} />
      </DashboardLayout>
    );
  },
});
