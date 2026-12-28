import { createFileRoute } from "@tanstack/react-router";
import { marksSearch } from "@/lib/marks-entry";
import { ResultWorkspace } from "@/components/exam-results/ResultWorkspace";
export const Route = createFileRoute("/results/term")({
  validateSearch: marksSearch,
  component: function Page() {
    return <ResultWorkspace mode="term" selection={Route.useSearch()} />;
  },
});
