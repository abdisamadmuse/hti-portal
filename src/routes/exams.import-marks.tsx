import { createFileRoute } from "@tanstack/react-router";
import { MarksPage } from "@/components/exams/marks/MarksPage";
import { marksSearch } from "@/lib/marks-entry";
export const Route = createFileRoute("/exams/import-marks")({
  validateSearch: marksSearch,
  component: function ImportRoute() {
    return <MarksPage importing selection={Route.useSearch()} />;
  },
});
