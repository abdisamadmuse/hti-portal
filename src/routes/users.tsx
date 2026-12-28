import { createFileRoute } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/DashboardLayout";
import { UsersPage } from "@/components/users/UsersPage";

export const Route = createFileRoute("/users")({
  component: UsersRoute,
});

function UsersRoute() {
  return (
    <DashboardLayout>
      <UsersPage />
    </DashboardLayout>
  );
}
