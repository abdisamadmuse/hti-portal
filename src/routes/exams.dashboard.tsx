import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/exams/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/exams/manage", replace: true });
  },
});
