import { createFileRoute } from "@tanstack/react-router";
import { MarksPage } from "@/components/exams/marks/MarksPage";
import { marksSearch } from "@/lib/marks-entry";
export const Route = createFileRoute("/exams/marks-entry")({
  validateSearch: marksSearch,
  component: function EntryRoute() {
    return <MarksPage importing={false} selection={Route.useSearch()} />;
  },
});
