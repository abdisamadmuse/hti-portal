import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { getExam, getExamReadiness } from "@/services/examService";
import { getExamSubjects } from "@/services/examSubjectService";
import { getSubjects } from "@/lib/subjects-api";
import { getClasses } from "@/lib/classes-api";
import { date, id, label, rows, types, type Catalog } from "@/lib/exam-api";
import { Skeleton } from "@/components/ui/skeleton";
import { TableRow, TableCell } from "@/components/ui/table";
import { Grid, Notice, Status } from "./shared";

function Facts({ items }: { items: Record<string, React.ReactNode> }) {
  return (
    <dl className="grid grid-cols-2 gap-4 rounded-xl bg-muted/50 p-4 sm:grid-cols-3">
      {Object.entries(items).map(([key, value]) => (
        <div key={key}>
          <dt className="text-xs text-muted-foreground">{key}</dt>
          <dd className="mt-1 break-words text-sm font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function Readiness({ examId }: { examId: number }) {
  const q = useQuery({
    queryKey: ["exams", "readiness", examId],
    queryFn: () => getExamReadiness(examId),
    retry: false,
  });
  if (q.error) return <Notice error>Readiness — {q.error.message}</Notice>;
  const data = q.data?.data;
  if (!data) return <Skeleton className="h-36" />;
  const count = (pattern: RegExp) => data.errors.filter((e) => pattern.test(e.message)).length;
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">Readiness Review</h3>
      <Facts
        items={{
          "Ready to Publish": data.readyToPublish ? "Yes" : "No",
          "Number of Classes": data.classes,
          "Validation Errors": data.errors.length,
          "Missing Marks": count(/mark is missing|missing mark/i),
          "Incomplete Results": count(/incomplete|not been calculated/i),
          "Recalculation Requirements": count(/recalculat|not been calculated/i),
        }}
      />
      {!!data.errors.length && (
        <ul className="max-h-48 space-y-2 overflow-auto rounded-lg bg-destructive/5 p-3 text-sm text-destructive">
          {data.errors.map((e, i) => (
            <li key={i}>
              {[
                e.className || (e.classId && "Class #" + e.classId),
                e.admissionNo || (e.studentId && "Student #" + e.studentId),
                e.message,
              ]
                .filter(Boolean)
                .join(" · ")}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ExamDetails({ examId, refs }: { examId: number; refs: Catalog }) {
  const details = useQuery({
    queryKey: ["exams", "details", examId],
    queryFn: () => getExam(examId),
  });
  const configs = useQuery({
    queryKey: ["exams", "configs", examId],
    queryFn: () => getExamSubjects(examId),
  });
  const list = rows(configs.data);
  const classes = useQuery({
    queryKey: ["exams", "classes"],
    queryFn: getClasses,
    enabled: list.some((c) => typeof c.classId !== "object"),
  });
  const subjects = useQuery({
    queryKey: ["exams", "subjects"],
    queryFn: getSubjects,
    enabled: list.some((c) => typeof c.subjectId !== "object"),
  });
  if (details.error) return <Notice error>{details.error.message}</Notice>;
  const exam = details.data?.data;
  if (!exam) return <Skeleton className="h-48" />;
  return (
    <>
      <Facts
        items={{
          "Exam Name": exam.name,
          "Academic Year": label(exam.academicYearId, refs.years),
          Term: label(exam.termId, refs.terms),
          "Exam Type": types[exam.examType],
          "Start Date": date(exam.startDate),
          "End Date": date(exam.endDate),
          "Current Status": <Status status={exam.status} />,
          "Results Publication Status": exam.resultsPublished ? "Published" : "Unpublished",
          "Created Date": date(exam.createdAt),
          "Configured Subjects": configs.data
            ? new Set(list.map((c) => id(c.subjectId))).size
            : "—",
          "Configured Classes": configs.data ? new Set(list.map((c) => id(c.classId))).size : "—",
        }}
      />
      {exam.status === "Open" && <Readiness examId={examId} />}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <Link to="/exams/marks-entry" search={{ examId }}>
            Enter Marks
          </Link>
        </Button>
        {exam.status === "Open" && !exam.resultsPublished && (
          <Button size="sm" variant="outline" asChild>
            <Link to="/exams/import-marks" search={{ examId }}>
              Import Marks
            </Link>
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Configured Subjects</h3>
        <Button asChild size="sm">
          <Link to="/exams/subjects" search={{ examId }}>
            Configure Subjects
          </Link>
        </Button>
      </div>
      {[configs, classes, subjects].map(
        (q, i) =>
          q.error && (
            <Notice key={i} error>
              {q.error.message}
            </Notice>
          ),
      )}
      {configs.isPending ? (
        <Skeleton className="h-24" />
      ) : list.length ? (
        <Grid heads={["Subject", "Class", "Status"]}>
          {list.map((c) => (
            <TableRow key={id(c)}>
              <TableCell>{label(c.subjectId, rows(subjects.data))}</TableCell>
              <TableCell>{label(c.classId, rows(classes.data))}</TableCell>
              <TableCell>{c.isActive ? "Active" : "Inactive"}</TableCell>
            </TableRow>
          ))}
        </Grid>
      ) : (
        !configs.error && <Notice>No subjects configured.</Notice>
      )}
    </>
  );
}
