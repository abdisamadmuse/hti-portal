import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { TermsPage } from "@/components/terms/TermsPage";
export const Route = createFileRoute("/terms")({ component: TermsRoute });
function TermsRoute() { return <DashboardLayout><TermsPage /></DashboardLayout>; }
