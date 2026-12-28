import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { TeacherProfilePage } from "@/components/teachers/TeacherProfilePage";

export const Route = createFileRoute("/teachers_/$teacherId")({ component: TeacherProfileRoute });

function TeacherProfileRoute() {
  const { teacherId } = Route.useParams();
  return (
    <DashboardLayout>
      <TeacherProfilePage teacherId={Number(teacherId)} />
    </DashboardLayout>
  );
}
