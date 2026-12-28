import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ClassesPage } from "@/components/classes/ClassesPage";

export const Route = createFileRoute("/classes")({
  component: ClassesRoute,
});
function ClassesRoute() { return <DashboardLayout><ClassesPage /></DashboardLayout>; }
