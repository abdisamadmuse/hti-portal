import { createFileRoute } from "@tanstack/react-router";
import { AcademicYearsPage } from "@/components/academic-years/AcademicYearsPage";
import { DashboardLayout } from "@/components/DashboardLayout";

export const Route = createFileRoute("/academic-years")({ component: AcademicYearsRoute });
function AcademicYearsRoute() { return <DashboardLayout><AcademicYearsPage /></DashboardLayout>; }
