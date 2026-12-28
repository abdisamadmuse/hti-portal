import { classPublished } from "@/lib/exam-publication";
import { useQuery, useQueryClient, useIsFetching } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, ClipboardCheck, GraduationCap, Files, RefreshCw } from "lucide-react";
import { getStoredUser } from "@/lib/auth";
import { useStudentYear } from "@/components/students/StudentYearContext";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getTerms } from "@/lib/terms-api";
import { getClasses } from "@/lib/classes-api";
import { getExams } from "@/services/examService";
import { getExamSubjects } from "@/services/examSubjectService";
import { apiRequest } from "@/lib/api";
import type { Department, ApiListResponse } from "@/lib/types";
import type { Selection } from "@/lib/marks-entry";
import { id, label, rows } from "@/lib/exam-api";
import { classLabel } from "@/lib/exam-configuration";
import { ExamHeading, Notice, Status } from "../exams/shared";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { Review } from "./Review";
import { Results } from "./Results";
import { Picker, Stats } from "./common";

const pages = {
  dashboard: [
    "Exam Dashboard",
    LayoutDashboard,
    "Track marks and results across configured classes.",
  ],
  review: [
    "Review & Publish",
    ClipboardCheck,
    "Publish a ready class independently or publish all classes together.",
  ],
  term: ["Term Results", GraduationCap, "Review class performance and individual subject results."],
  cards: ["Report Cards", Files, "Preview, print and download student reports."],
} as const;
export function ResultWorkspace({
  mode,
  selection: s,
}: {
  mode: keyof typeof pages;
  selection: Selection;
}) {
  const user = getStoredUser();
  const manager = user?.role === "SuperAdmin" || user?.role === "ExamManager";
  const review = mode === "dashboard" || mode === "review";
  const [title, Icon, description] = pages[mode];
  const client = useQueryClient();
  const busy = useIsFetching({ queryKey: ["exams"] }) > 0;
  const navigate = useNavigate();
  const change = (search: Selection) => void navigate({ to: ".", search, replace: true });
  const { yearFilter, setYearFilter } = useStudentYear();
  const years = useQuery({ queryKey: ["exams", "years"], queryFn: getAcademicYears });
  const terms = useQuery({ queryKey: ["exams", "terms"], queryFn: getTerms });
  const exams = useQuery({ queryKey: ["exams", "list", "all"], queryFn: () => getExams() });
  const classes = useQuery({ queryKey: ["exams", "classes"], queryFn: getClasses });
  const departments = useQuery({
    queryKey: ["exams", "departments"],
    queryFn: () => apiRequest<ApiListResponse<Department> | Department[]>("/departments"),
  });
  const available = rows(exams.data).filter(
    (e) => manager || classPublished(e) || !!e.publishedClassIds?.length,
  );
  const selected = available.find((e) => id(e) === s.examId);
  const year = s.year ?? (id(selected?.academicYearId) || Number(yearFilter) || 0);
  const term = s.term ?? id(selected?.termId);
  const list = available.filter(
    (e) => (!year || id(e.academicYearId) === year) && (!term || id(e.termId) === term),
  );
  const exam = list.find((e) => id(e) === s.examId);
  const examId = id(exam);
  const configs = useQuery({
    queryKey: ["exams", "configs", examId],
    queryFn: () => getExamSubjects(examId),
    enabled: !!exam,
    refetchOnMount: "always",
  });
  const active = rows(configs.data).filter((c) => c.isActive);
  const allowedDepartments = [user?.departmentId, ...(user?.departmentIds ?? [])]
    .map(id)
    .filter(Boolean);
  const options = rows(classes.data).filter(
    (c) =>
      (manager ||
        (allowedDepartments.includes(id(c.departmentId)) && classPublished(exam, id(c)))) &&
      active.some((a) => id(a.classId) === id(c)),
  );
  const deps = rows(departments.data).filter((d) =>
    options.some((c) => id(c.departmentId) === id(d)),
  );
  const filtered = options.filter((c) => !s.department || id(c.departmentId) === s.department);
  const target = filtered.find((c) => id(c) === s.classId);
  const classId = id(target) || undefined;
  const scope = { examId, classId, department: s.department };
  const queries = [years, terms, exams, classes, departments, configs];
  const error = queries.find((q) => q.error)?.error;
  const period = exam
    ? [
        label(exam.academicYearId, rows(years.data)),
        label(exam.termId, rows(terms.data)),
        exam.name,
      ].join(" · ")
    : "";
  const group = (key: number) => {
    const c = options.find((c) => id(c) === key);
    return c ? classLabel(c) : "Class #" + key;
  };
  const dept = (key: number) => label(key, rows(departments.data));
  if (!manager && (review || user?.role !== "HeadDepartment"))
    return <Notice error>Access denied.</Notice>;
  return (
    <div className="students-page min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ExamHeading icon={Icon} title={title}>
          {description}
        </ExamHeading>
        <div className="student-page-actions flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => client.invalidateQueries({ queryKey: ["exams"] })}
          >
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Refresh
          </Button>
          {exam && (
            <>
              {manager && mode !== "review" && (
                <Button asChild>
                  <Link to="/exams/review" search={scope}>
                    Review &amp; Publish
                  </Link>
                </Button>
              )}
              {mode !== "term" && (
                <Button variant="outline" asChild>
                  <Link to="/results/term" search={scope}>
                    Term Results
                  </Link>
                </Button>
              )}
              {mode !== "cards" && (
                <Button variant="outline" asChild>
                  <Link to="/results/report-cards" search={scope}>
                    Report Cards
                  </Link>
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      <div className="student-table-card grid grid-cols-2 gap-3 border bg-card p-4 md:grid-cols-3 xl:grid-cols-5">
        <Picker
          title="Academic Year"
          value={year}
          options={rows(years.data)}
          empty="All years"
          change={(v) => {
            setYearFilter(v || "all");
            change({ year: Number(v) });
          }}
        />
        <Picker
          title="Term"
          value={term}
          options={rows(terms.data).filter((t) => !year || id(t.academicYearId) === year)}
          empty="All terms"
          change={(v) => change({ year, term: Number(v) || undefined })}
        />
        <Picker
          title="Examination"
          value={examId}
          options={list.map((e) => ({ id: id(e), name: e.name + " · " + e.status }))}
          empty="Select exam"
          change={(v) => change({ examId: Number(v) || undefined, year, term: term || undefined })}
        />
        <Picker
          title="Department"
          value={s.department}
          options={deps}
          empty="All departments"
          change={(v) => change({ examId, department: Number(v) || undefined })}
        />
        <Picker
          title="Class"
          value={classId}
          options={filtered.map((c) => ({
            id: id(c),
            name:
              mode === "review" && s.department
                ? group(id(c))
                : group(id(c)) + " · " + dept(id(c.departmentId)),
          }))}
          empty={review ? "All classes" : "Select class"}
          change={(v) => change({ ...scope, classId: Number(v) || undefined })}
        />
      </div>
      {error ? (
        <Notice error>{error.message}</Notice>
      ) : queries.some((q) => q.isLoading) || (!manager && exams.isFetching) ? (
        <Skeleton className="h-48" />
      ) : !exam && mode === "dashboard" && list.length ? (
        <>
          <Stats
            items={{
              Examinations: list.length,
              ...Object.fromEntries(
                ["Draft", "Open", "Published", "Closed"].map((status) => [
                  status,
                  list.filter((e) => e.status === status).length,
                ]),
              ),
            }}
          />
          <div className="student-table-card divide-y overflow-hidden border bg-card">
            <h3 className="p-4 font-semibold">Examinations</h3>
            {list.map((e) => (
              <Link
                key={id(e)}
                to="/exams/dashboard"
                search={{ examId: id(e) }}
                className="flex flex-wrap items-center gap-3 p-4 text-sm hover:bg-emerald-50"
              >
                <strong>{e.name}</strong>
                <span className="text-muted-foreground">
                  {label(e.academicYearId, rows(years.data))} / {label(e.termId, rows(terms.data))}
                </span>
                <span className="ml-auto">
                  <Status status={e.status} />
                </span>
              </Link>
            ))}
          </div>
        </>
      ) : !exam ? (
        <Notice>
          {list.length ? "Select an examination to continue." : "No matching examinations."}
        </Notice>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4 text-sm">
            <Status status={exam.status} />
            <strong>{period}</strong>
            <span className="ml-auto text-xs font-semibold text-muted-foreground">
              {classPublished(exam, classId)
                ? "Official results"
                : !classId && exam.publishedClassIds?.length
                  ? "Partially published"
                  : "Unpublished preview"}
            </span>
          </div>
          {review ? (
            <Review
              key={examId}
              exam={exam}
              period={period}
              scope={scope}
              group={group}
              dept={dept}
              configs={active}
              dashboard={mode === "dashboard"}
            />
          ) : !target ? (
            <Notice>Select a configured class to view student results.</Notice>
          ) : (
            <Results
              key={examId + "-" + classId}
              exam={exam}
              classId={id(target)}
              period={period}
              group={group(id(target)) + " · " + dept(id(target.departmentId))}
              configs={active.filter((a) => id(a.classId) === classId)}
              cards={mode === "cards"}
            />
          )}
        </>
      )}
    </div>
  );
}
