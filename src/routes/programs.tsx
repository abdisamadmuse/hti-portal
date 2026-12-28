import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ProgramsPage } from "@/components/programs/ProgramsPage";

export const Route = createFileRoute("/programs")({
  component: ProgramsRoute,
});
function ProgramsRoute() { return <DashboardLayout><ProgramsPage /></DashboardLayout>; }
