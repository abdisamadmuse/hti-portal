import { ExamDirectory } from "./ExamDirectory";
import { ClipboardList, CalendarDays, BookOpen } from "lucide-react";
import { classLabel } from "@/lib/exam-configuration";
import { useState, useEffect } from "react";
import { useSearch, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useIsFetching } from "@tanstack/react-query";
import { RefreshCw, Plus, ClipboardCheck, LockOpen } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentYear } from "@/components/students/StudentYearContext";
import { apiRequest } from "@/lib/api";
import type { Department, ApiListResponse } from "@/lib/types";
import { getClasses } from "@/lib/classes-api";
import { getSubjects } from "@/lib/subjects-api";
import { getTerms } from "@/lib/terms-api";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getExam, getExams } from "@/services/examService";
import { getExamSubjects } from "@/services/examSubjectService";
import { id, label, options, rows, types, date } from "@/lib/exam-api";
import { summary } from "@/lib/exam-configuration";
import { ExamHeading, Status, Notice, PickField } from "./shared";
import { Stats, type Workspace } from "./ConfigurationFields";
import { ConfigurationTable } from "./ConfigurationTable";
import { AssignmentDialog } from "./AssignmentDialog";
import { ReviewDialog } from "./ReviewDialog";

export function ExamSubjectsPage() {
  const { examId, classId } = useSearch({ from: "/exams/subjects" });
  const navigate = useNavigate({ from: "/exams/subjects" });
  const client = useQueryClient();
  const { yearFilter, setYearFilter } = useStudentYear();
  const [term, setTerm] = useState("all");
  const [department, setDepartment] = useState("all");
  const [modal, setModal] = useState<"add" | "copy" | "review" | "open">();
  const busy = useIsFetching({ queryKey: ["exams"] }) > 0;
  const refresh = () => client.invalidateQueries({ queryKey: ["exams"] });
  const yearsQ = useQuery({ queryKey: ["exams", "years"], queryFn: getAcademicYears });
  const termsQ = useQuery({ queryKey: ["exams", "terms"], queryFn: getTerms });
  const examsQ = useQuery({ queryKey: ["exams", "list", "all"], queryFn: () => getExams() });
  const classesQ = useQuery({ queryKey: ["exams", "classes"], queryFn: getClasses });
  const departmentsQ = useQuery({
    queryKey: ["exams", "departments"],
    queryFn: () => apiRequest<ApiListResponse<Department> | Department[]>("/departments"),
  });
  const subjectsQ = useQuery({ queryKey: ["exams", "subjects"], queryFn: getSubjects });
  const details = useQuery({
    queryKey: ["exams", "details", examId],
    queryFn: () => getExam(examId!),
    enabled: !!examId,
    retry: false,
  });
  const configs = useQuery({
    queryKey: ["exams", "configs", examId],
    queryFn: () => getExamSubjects(examId!),
    enabled: !!examId,
    retry: false,
  });
  const exam = details.data?.data;
  const years = rows(yearsQ.data),
    terms = rows(termsQ.data),
    departments = rows(departmentsQ.data),
    subjects = rows(subjectsQ.data),
    list = rows(configs.data);
  const year = exam ? String(id(exam.academicYearId)) : yearFilter;
  const period = exam ? String(id(exam.termId)) : term;
  useEffect(() => {
    if (exam) {
      setYearFilter(String(id(exam.academicYearId)));
      setTerm(String(id(exam.termId)));
    }
  }, [exam, setYearFilter]);
  const exams = rows(examsQ.data).filter(
    (e) =>
      (year === "all" || id(e.academicYearId) === Number(year)) &&
      (period === "all" || id(e.termId) === Number(period)),
  );
  const classes = rows(classesQ.data).filter(
    (c) =>
      id(c.academicYearId) === Number(year) &&
      (c.isActive || list.some((a) => id(a.classId) === id(c))),
  );
  const target = classes.find((c) => id(c) === classId);
  const dept = target ? String(id(target.departmentId)) : department;
  const visible = classes.filter((c) => dept === "all" || id(c.departmentId) === Number(dept));
  const go = (examId?: number, classId?: number) => {
    setModal(undefined);
    void navigate({ search: { examId, classId }, replace: true });
  };
  const chooseExam = (value: string) => {
    setDepartment("all");
    go(Number(value) || undefined);
  };
  const queries = [
    yearsQ,
    termsQ,
    examsQ,
    departmentsQ,
    classesQ,
    subjectsQ,
    ...(examId ? [details, configs] : []),
  ];
  const error = queries.find((q) => q.error)?.error;
  const loading = queries.some((q) => q.isPending);
  const w: Workspace | undefined =
    exam && !loading && !error
      ? {
          exam,
          years,
          terms,
          departments,
          subjects,
          classes,
          list,
          refresh,
          close: () => setModal(undefined),
        }
      : undefined;
  const draft = w?.exam.status === "Draft";
  const scopedList = target
    ? list.filter((a) => id(a.classId) === id(target))
    : dept === "all"
      ? list
      : list.filter((a) => id(a.departmentId) === Number(dept));
  return (
    <div className="students-page space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ExamHeading icon={BookOpen} title="Exam Subjects">
          Manage subjects, assessment marks and pass requirements by class.
        </ExamHeading>
        <div className="student-page-actions flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void refresh()}>
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Refresh
          </Button>
          <Button
            variant="outline"
            disabled={!draft || !target?.isActive}
            onClick={() => setModal("add")}
          >
            <Plus />
            Add Subjects
          </Button>
          <Button variant="outline" disabled={!w} onClick={() => setModal("review")}>
            <ClipboardCheck />
            {target ? "Review Class" : "Review Configuration"}
          </Button>
          <Button disabled={!draft} onClick={() => setModal("open")}>
            <LockOpen />
            Open Exam for All Classes
          </Button>
        </div>
      </div>
      <Card className="exam-filters grid min-w-0 grid-cols-2 gap-3 p-3 sm:grid-cols-3 xl:grid-cols-[1fr_1fr_1.6fr_1fr_1fr]">
        <Filter
          title="Academic Year"
          value={year}
          items={options(years)}
          all="All years"
          onChange={(v) => {
            setYearFilter(v);
            setTerm("all");
            chooseExam("all");
          }}
        />
        <Filter
          title="Term"
          value={period}
          items={options(
            terms
              .filter((t) => year === "all" || id(t.academicYearId) === Number(year))
              .map((t) => ({
                ...t,
                name: t.name + (year === "all" ? " · " + label(t.academicYearId, years) : ""),
              })),
          )}
          all="All terms"
          onChange={(v) => {
            setTerm(v);
            chooseExam("all");
          }}
        />
        <Filter
          title="Examination"
          value={examId ? String(examId) : "all"}
          items={options(
            exams.map((e) => ({
              ...e,
              name: e.name + (year === "all" ? " · " + label(e.academicYearId, years) : ""),
            })),
          )}
          all="Select exam"
          onChange={chooseExam}
        />
        <Filter
          title="Department"
          value={dept}
          items={options(departments)}
          all="All departments"
          disabled={!w}
          onChange={(v) => {
            setDepartment(v);
            go(examId);
          }}
        />
        <Filter
          title="Class"
          value={target ? String(id(target)) : "all"}
          items={options(
            visible.map((c) => ({
              ...c,
              name:
                classLabel(c) + (dept === "all" ? " · " + label(c.departmentId, departments) : ""),
            })),
          )}
          all="Select class"
          disabled={!w}
          onChange={(v) => go(examId, Number(v) || undefined)}
        />
      </Card>
      {error ? (
        <Notice error>{error.message}</Notice>
      ) : loading ? (
        <Skeleton className="h-52" />
      ) : !w ? (
        <ExamDirectory
          key={year + ":" + period}
          kind="Exam"
          items={exams.map((e) => ({
            key: id(e),
            name: e.name,
            context: [label(e.academicYearId, years), label(e.termId, terms)].join(" / "),
            search: types[e.examType] + " " + e.status,
            detail: <Status status={e.status} />,
          }))}
          select={(key) => chooseExam(String(key))}
        />
      ) : (
        <>
          <Card className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <ClipboardList className="size-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{w.exam.name}</h3>
                <Status status={w.exam.status} />
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {label(w.exam.academicYearId, years)} · {label(w.exam.termId, terms)} ·{" "}
                {types[w.exam.examType]}
              </p>
            </div>
            <p className="flex items-center gap-2 text-xs text-muted-foreground sm:ml-auto">
              <CalendarDays className="size-4" />
              {w.exam.startDate || w.exam.endDate
                ? [date(w.exam.startDate), date(w.exam.endDate)].join(" – ")
                : "Dates not set"}
            </p>
          </Card>
          {!draft && (
            <p className="rounded-xl border bg-muted p-3 text-sm">
              Subject configuration is locked because this examination is no longer in Draft status.
            </p>
          )}
          <Stats directory values={summary(scopedList)} />
          <div className="min-w-0">
            {target ? (
              <ConfigurationTable
                key={examId + ":" + classId}
                w={w}
                target={target}
                add={() => setModal("add")}
                copy={() => setModal("copy")}
              />
            ) : (
              <ExamDirectory
                kind="Class"
                key={examId + ":" + dept}
                items={visible.map((c) => {
                  const count = list.filter((a) => id(a.classId) === id(c) && a.isActive).length;
                  return {
                    key: id(c),
                    name: classLabel(c),
                    context: label(c.departmentId, departments),
                    detail: (
                      <span
                        className={
                          count
                            ? "rounded-full bg-emerald-50 px-2 py-1 font-semibold text-emerald-800"
                            : "text-muted-foreground"
                        }
                      >
                        {count}
                      </span>
                    ),
                    search: "",
                  };
                })}
                select={(key) => go(examId, key)}
              />
            )}
          </div>
          {target && draft && (modal === "add" || modal === "copy") && (
            <AssignmentDialog w={w} target={target} copy={modal === "copy"} />
          )}
          {(modal === "review" || modal === "open") && (
            <ReviewDialog
              w={w}
              opening={modal === "open"}
              target={modal === "review" ? target : undefined}
            />
          )}
        </>
      )}
    </div>
  );
}
function Filter(props: React.ComponentProps<typeof PickField>) {
  return (
    <div
      className={
        props.title === "Examination"
          ? "col-span-2 min-w-0 space-y-1.5 sm:col-span-1"
          : "min-w-0 space-y-1.5"
      }
    >
      <div className="text-xs font-semibold text-muted-foreground">{props.title}</div>
      <PickField {...props} />
    </div>
  );
}
