import { BookOpen } from "lucide-react";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useIsFetching } from "@tanstack/react-query";
import {
  MoreHorizontal,
  Plus,
  RefreshCw,
  FilePenLine,
  LockOpen,
  CircleCheck,
  Lock,
  X,
  ClipboardList,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTableToolbar, DataTablePagination } from "@/components/DataTableControls";
import { Skeleton } from "@/components/ui/skeleton";
import { TableRow, TableCell } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStudentYear } from "@/components/students/StudentYearContext";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getTerms } from "@/lib/terms-api";
import { getExams } from "@/services/examService";
import type { Exam } from "@/types/exam-results";
import {
  id,
  options,
  label,
  rows,
  date,
  actions,
  types,
  statuses,
  type Action,
  type Catalog,
} from "@/lib/exam-api";
import { ExamHeading, Grid, Notice, Status, PickField } from "./shared";
import { ExamDialog, type Selection } from "./ExamDialog";

const statusStyles = {
  Draft: { icon: FilePenLine, tone: "amber" },
  Open: { icon: LockOpen, tone: "blue" },
  Published: { icon: CircleCheck, tone: "emerald" },
  Closed: { icon: Lock, tone: "slate" },
};
function ExamTable({
  offset,
  exams,
  refs,
  choose,
}: {
  offset: number;
  exams: Exam[];
  refs: Catalog;
  choose: (s: Selection) => void;
}) {
  if (!exams.length) return <Notice>No exams found for this selection.</Notice>;
  return (
    <Grid
      className="student-directory exam-directory"
      heads={[
        "#",
        "Exam Name",
        "Academic Year",
        "Term",
        "Exam Type",
        "Start Date",
        "End Date",
        "Status",
        "Publication Status",
        "Actions",
      ]}
    >
      {exams.map((e, index) => (
        <TableRow key={id(e)}>
          <TableCell className="text-muted-foreground">{offset + index + 1}</TableCell>
          <TableCell>
            <div className="flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <ClipboardList className="size-4" />
              </span>
              <button
                className="min-w-32 max-w-56 whitespace-normal break-words text-left font-semibold hover:text-primary hover:underline"
                onClick={() => choose({ exam: e, action: "View Details" })}
              >
                {e.name}
              </button>
            </div>
          </TableCell>
          <TableCell data-label="Academic Year">{label(e.academicYearId, refs.years)}</TableCell>
          <TableCell data-label="Term">{label(e.termId, refs.terms)}</TableCell>
          <TableCell data-label="Exam Type">{types[e.examType]}</TableCell>
          <TableCell data-label="Start Date">{date(e.startDate)}</TableCell>
          <TableCell data-label="End Date">{date(e.endDate)}</TableCell>
          <TableCell data-label="Status">
            <Status status={e.status} />
          </TableCell>
          <TableCell data-label="Publication">
            <span
              className={
                "inline-flex items-center gap-1.5 " +
                (e.resultsPublished ? "text-emerald-700" : "text-muted-foreground")
              }
            >
              {e.resultsPublished ? <Eye size={14} /> : <EyeOff size={14} />}
              {e.resultsPublished
                ? "Published"
                : e.publishedClassIds?.length
                  ? "Partially published"
                  : "Unpublished"}
            </span>
          </TableCell>
          <TableCell>
            <div className="flex items-center justify-end">
              <Button
                size="icon"
                variant="ghost"
                className="hidden text-primary md:inline-flex"
                asChild
              >
                <Link
                  title="Configure Subjects"
                  aria-label={"Configure subjects for " + e.name}
                  to="/exams/subjects"
                  search={{ examId: id(e) }}
                >
                  <BookOpen />
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="ghost" aria-label={"Actions for " + e.name}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <Link to="/exams/subjects" search={{ examId: id(e) }}>
                      Configure Subjects
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/exams/marks-entry" search={{ examId: id(e) }}>
                      Enter Marks
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/exams/review" search={{ examId: id(e) }}>
                      Review &amp; Publish
                    </Link>
                  </DropdownMenuItem>
                  {e.status === "Open" && !e.resultsPublished && (
                    <DropdownMenuItem asChild>
                      <Link to="/exams/import-marks" search={{ examId: id(e) }}>
                        Import Marks
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {actions[e.status]
                    .filter(
                      (a) =>
                        !e.publishedClassIds?.length ||
                        !(a === "Close Exam" || a === "Return to Draft"),
                    )
                    .map((action: Action) => (
                      <DropdownMenuItem
                        key={action}
                        className={action === "Delete Exam" ? "text-destructive" : ""}
                        onSelect={() => choose({ exam: e, action })}
                      >
                        {action}
                      </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </TableCell>
        </TableRow>
      ))}
    </Grid>
  );
}
const initial = { search: "", term: "all", type: "all", status: "all", page: 1 };
export function ExamPage() {
  const { yearFilter: year, setYearFilter } = useStudentYear();
  const [pageSize, setPageSize] = useState(10);
  const [filter, setFilter] = useState(initial);
  const [dialog, choose] = useState<Selection | null>(null);
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["exams"] });
  const busy = useIsFetching({ queryKey: ["exams"] }) > 0;
  const yearsQuery = useQuery({ queryKey: ["exams", "years"], queryFn: getAcademicYears });
  const termsQuery = useQuery({ queryKey: ["exams", "terms"], queryFn: getTerms });
  const list = useQuery({
    queryKey: ["exams", "list", year],
    queryFn: () => getExams(year === "all" ? {} : { academicYearId: year }),
  });
  const refs = { years: rows(yearsQuery.data), terms: rows(termsQuery.data) };
  const terms = refs.terms.filter((t) => year === "all" || id(t.academicYearId) === Number(year));
  const matching = rows(list.data)
    .filter(
      (e) =>
        (year === "all" || id(e.academicYearId) === Number(year)) &&
        (filter.term === "all" || id(e.termId) === Number(filter.term)) &&
        (filter.type === "all" || e.examType === filter.type) &&
        e.name.toLowerCase().includes(filter.search.trim().toLowerCase()),
    )
    .sort((a, b) => id(b) - id(a));
  const exams = matching.filter((e) => filter.status === "all" || e.status === filter.status);
  const pages = Math.max(1, Math.ceil(exams.length / pageSize)),
    page = Math.min(filter.page, pages);
  const update = (patch: Partial<typeof initial>) => setFilter({ ...filter, page: 1, ...patch });
  const changeYear = (v: string) => {
    setYearFilter(v);
    update({ term: "all" });
  };
  return (
    <div className="students-page space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ExamHeading icon={ClipboardList} title="Manage Exams">
          Manage exam dates, terms and publication status.
        </ExamHeading>
        <div className="student-page-actions flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void refresh()}>
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Refresh
          </Button>
          <Button
            disabled={!yearsQuery.data || !termsQuery.data}
            onClick={() => choose({ action: "Create Exam" })}
          >
            <Plus />
            Create Exam
          </Button>
        </div>
      </div>

      <div
        className="grid grid-cols-2 gap-2 lg:grid-cols-4"
        role="group"
        aria-label="Filter exams by status"
      >
        {statuses.map((status) => {
          const { icon: Icon, tone } = statusStyles[status];
          const active = filter.status === status;
          return (
            <Card
              key={status}
              className={
                "student-stat stat-" + tone + (active ? " ring-2 ring-[var(--stat-color)]" : "")
              }
            >
              <button
                type="button"
                aria-pressed={active}
                onClick={() => update({ status: active ? "all" : status })}
                className="relative flex w-full items-center gap-3 overflow-hidden rounded-[inherit] p-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-primary sm:px-4 sm:py-3"
              >
                <span className="stat-icon flex size-9 shrink-0 items-center justify-center rounded-xl">
                  <Icon className="size-5" />
                </span>
                <span className="relative z-10">
                  <span className="block text-sm font-medium">{status}</span>
                  {list.isPending ? (
                    <Skeleton className="h-7 w-10" />
                  ) : (
                    <span className="block text-xl font-semibold tabular-nums">
                      {list.error
                        ? "—"
                        : matching.filter((e) => e.status === status).length.toLocaleString()}
                    </span>
                  )}
                </span>
                <span className="stat-decoration" aria-hidden="true">
                  <Icon />
                </span>
              </button>
            </Card>
          );
        })}
      </div>
      <Card className="student-filters">
        <DataTableToolbar
          search={filter.search}
          onSearchChange={(search) => update({ search })}
          placeholder="Search by exam name"
        >
          <PickField
            title="Academic Year"
            items={options(refs.years)}
            all="All years"
            value={year}
            onChange={changeYear}
          />
          <PickField
            title="Term"
            items={options(
              terms.map((t) => ({
                ...t,
                name: t.name + (year === "all" ? " · " + label(t.academicYearId, refs.years) : ""),
              })),
            )}
            all="All terms"
            value={filter.term}
            onChange={(term) => update({ term })}
          />
          <PickField
            title="Exam Type"
            items={types}
            all="All types"
            value={filter.type}
            onChange={(type) => update({ type })}
          />
          <PickField
            title="Exam Status"
            items={Object.fromEntries(statuses.map((s) => [s, s]))}
            all="All statuses"
            value={filter.status}
            onChange={(status) => update({ status })}
          />
          <Button
            variant="ghost"
            className="text-muted-foreground"
            disabled={
              !filter.search &&
              [year, filter.type, filter.term, filter.status].every((v) => v === "all")
            }
            onClick={() => {
              changeYear("all");
              setFilter(initial);
            }}
          >
            <X className="size-4" />
            Reset
          </Button>
        </DataTableToolbar>
      </Card>
      {[yearsQuery, termsQuery].map(
        (q, i) =>
          q.error && (
            <Notice error key={i}>
              {i ? "Terms" : "Academic years"} — {q.error.message}
            </Notice>
          ),
      )}
      <Card className="student-table-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <h3 className="font-semibold">
            Examinations{" "}
            <span className="text-muted-foreground">
              {list.data && "(" + exams.length.toLocaleString() + ")"}
            </span>
          </h3>
          <p aria-live="polite" className="text-xs text-muted-foreground">
            {list.isFetching
              ? "Updating exams…"
              : year === "all"
                ? "All academic years"
                : label(year, refs.years)}
          </p>
        </div>
        <CardContent className="p-0">
          {list.error ? (
            <div className="p-4">
              <Notice error>{list.error.message}</Notice>
            </div>
          ) : list.isPending ? (
            <div role="status" aria-label="Loading exams" className="space-y-3 p-4">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton className="h-12 rounded-lg" key={i} />
              ))}
            </div>
          ) : (
            <>
              <ExamTable
                offset={(page - 1) * pageSize}
                exams={exams.slice((page - 1) * pageSize, page * pageSize)}
                refs={refs}
                choose={choose}
              />
              {exams.length > 0 && (
                <DataTablePagination
                  page={page}
                  pageSize={pageSize}
                  total={exams.length}
                  onPageChange={(page) => update({ page })}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    update({ page: 1 });
                  }}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>
      {dialog && (
        <ExamDialog
          selection={dialog}
          refs={refs}
          year={year}
          close={() => choose(null)}
          saved={() => {
            choose(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}
