import { createFileRoute } from "@tanstack/react-router";
import { Settings } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { PlaceholderPage } from "@/components/PlaceholderPage";

export const Route = createFileRoute("/settings")({
  component: () => (
    <DashboardLayout>
      <PlaceholderPage title="Settings" description="System configuration and preferences." icon={Settings} />
    </DashboardLayout>
  ),
});