import { createFileRoute } from "@tanstack/react-router";
import { FileBarChart } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { PlaceholderPage } from "@/components/PlaceholderPage";

export const Route = createFileRoute("/reports")({
  component: () => (
    <DashboardLayout>
      <PlaceholderPage title="Reports" description="Institutional analytics and exports." icon={FileBarChart} />
    </DashboardLayout>
  ),
});