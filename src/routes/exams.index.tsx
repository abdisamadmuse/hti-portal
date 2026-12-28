import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/exams/")({
  beforeLoad: () => {
    throw redirect({ to: "/exams/manage", replace: true });
  },
});
