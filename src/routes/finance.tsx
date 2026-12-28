import { createFileRoute } from "@tanstack/react-router";
import { Wallet } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { PlaceholderPage } from "@/components/PlaceholderPage";

export const Route = createFileRoute("/finance")({
  component: () => (
    <DashboardLayout>
      <PlaceholderPage title="Finance" description="Fees, payments and financial reports." icon={Wallet} />
    </DashboardLayout>
  ),
});