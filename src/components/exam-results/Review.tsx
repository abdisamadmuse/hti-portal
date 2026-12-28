import { ClassReview } from "./ClassReview";
import { Globe, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { id, label } from "@/lib/exam-api";
import { classPublished, classReady, canPublishExam } from "@/lib/exam-publication";
import { canEnter, type Selection } from "@/lib/marks-entry";
import { pct, calculateSequential, type ClassProgress } from "@/lib/result-review";
import { calculateClassResults } from "@/services/resultService";
import {
  setClassPublication,
  getExamReadiness,
  publishExamResults,
  unpublishExamResults,
} from "@/services/examService";
import type { Exam, ExamSubject, PublicationError } from "@/types/exam-results";
import { Grid, Notice } from "../exams/shared";
import { Button } from "../ui/button";
import { TableRow, TableCell as Cell } from "../ui/table";
import { Skeleton } from "../ui/skeleton";
import { ConfirmDialog } from "./ConfirmDialog";
import { Stats, Badge } from "./common";

export function Review({
  exam,
  period,
  scope,
  group,
  dept,
  configs,
  dashboard,
}: {
  exam: Exam;
  period: string;
  scope: Selection;
  group: (key: number) => string;
  dept: (key: number) => string;
  configs: ExamSubject[];
  dashboard: boolean;
}) {
  const client = useQueryClient();
  const examId = id(exam);
  const open = canEnter(exam);
  const published = exam.status === "Published";
  const summary = useQuery({
    queryKey: ["exams", "dashboard", examId],
    queryFn: () => apiRequest<{ classes: ClassProgress[] }>("/exams/dashboard?examId=" + examId),
    refetchOnMount: "always",
  });
  const check = useQuery({
    queryKey: ["exams", "readiness", examId],
    queryFn: () => getExamReadiness(examId, { cache: "no-store" }),
    enabled: open,
    retry: false,
    refetchOnMount: "always",
  });
  const readiness = open ? check.data?.data : undefined;
  const all = summary.data?.classes ?? [];
  const visible = all.filter(
    (c) =>
      (!scope.department || scope.department === c.departmentId) &&
      (!scope.classId || scope.classId === c.classId),
  );
  const sum = (k: keyof ClassProgress, items = visible) =>
    items.reduce((n, c) => n + Number(c[k]), 0);
  const [confirm, setConfirm] = useState<{ row?: ClassProgress; undo: boolean }>();
  const unlocked = all.filter((c) => !classPublished(exam, c.classId));
  const partial = !published && unlocked.length < all.length;
  const target = confirm?.row;
  const undo = !!confirm?.undo;
  const title = target
    ? undo
      ? "Unpublish Class"
      : "Publish Class"
    : undo
      ? "Unpublish All Classes"
      : "Publish All Classes";

  const [progress, setProgress] = useState(0);
  const [focus, setFocus] = useState<number>();
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["exams"] }),
      client.invalidateQueries({ queryKey: ["dashboard-performance"] }),
    ]);
  };
  const calculate = useMutation({
    mutationFn: async (ids: number[]) => {
      if (!open) throw Error("Only open exams can be calculated.");
      setProgress(0);
      return calculateSequential(
        ids,
        (classId) => calculateClassResults({ examId, classId }),
        setProgress,
      );
    },
    onSuccess: (errors, ids) => {
      if (errors.length) toast.error(errors.length + " classes failed");
      else toast.success("Results calculated for " + ids.length + " classes.");
    },
    onError: (e) => toast.error(e.message),
    onSettled: refresh,
  });
  const publish = useMutation({
    mutationFn: async () => {
      if (undo)
        return target
          ? setClassPublication(examId, target.classId, false)
          : unpublishExamResults(examId);
      const fresh = (await getExamReadiness(examId, { cache: "no-store" })).data;
      if (target) {
        if (!classReady(examId, target.classId, fresh))
          throw Error("This class is no longer ready. Review its marks and results.");
        return setClassPublication(examId, target.classId, true);
      }
      if (!canPublishExam(exam, fresh, fresh.status !== "Open"))
        throw Error("Readiness changed. Review the latest issues before publishing.");
      return publishExamResults(examId);
    },
    onSuccess: (r) => toast.success(r.message),
    onError: (e) => toast.error(e.message),
    onSettled: async () => {
      setConfirm(undefined);
      await refresh();
    },
  });
  const busy = calculate.isPending || publish.isPending;
  const ready = canPublishExam(
    exam,
    readiness,
    summary.isFetching || check.isFetching || !!check.error || readiness?.status !== "Open",
  );
  if (summary.isLoading) return <Skeleton className="h-52" />;
  if (summary.error) return <Notice error>{summary.error.message}</Notice>;
  const errors = readiness?.errors ?? [];
  const problems = new Map<number, Map<number, PublicationError[]>>();
  for (const e of errors) {
    const key = e.classId || 0;
    if (key && !visible.some((c) => c.classId === key)) continue;
    const students = problems.get(key) ?? new Map<number, PublicationError[]>();
    const student = e.studentId || 0;
    students.set(student, [...(students.get(student) ?? []), e]);
    problems.set(key, students);
  }
  const passed = sum("passed"),
    failed = sum("failed");
  const action = published ? "Unpublish All Classes" : "Publish All Classes";
  const feedback = (
    <>
      {" "}
      {calculate.isPending && (
        <div className="p-4 text-sm" role="status">
          Calculating classes · {progress} / {calculate.variables.length}
          <progress
            className="block w-full accent-emerald-600"
            value={progress}
            max={calculate.variables.length}
          />
        </div>
      )}
      {calculate.isSuccess && (
        <div className="space-y-2 border-b p-3 text-sm" role="status">
          {calculate.variables.length - calculate.data.length} calculated · {calculate.data.length}{" "}
          failed
          {calculate.data.map((e) => (
            <p className="text-destructive" key={e.key}>
              {group(e.key)} · {e.message}
            </p>
          ))}
          {!!calculate.data.length && open && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() =>
                calculate.mutate(
                  calculate.data.map((e) => e.key).filter((key) => !classPublished(exam, key)),
                )
              }
            >
              Retry failed classes
            </Button>
          )}
        </div>
      )}
    </>
  );
  if (!dashboard) {
    const hidden = all.filter((c) => !visible.includes(c));
    const outside = hidden.filter((c) => errors.some((e) => e.classId === c.classId));
    const checked = !!readiness && !check.error && !check.isFetching;
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-base font-semibold">
            Class review{" "}
            <span className="ml-1 text-sm font-normal text-muted-foreground">
              Showing {visible.length} of {all.length} classes
            </span>
          </h3>
          {!!hidden.length && (
            <Link
              to="/exams/review"
              search={{ examId }}
              className="text-sm font-semibold text-primary"
            >
              Show all classes
            </Link>
          )}
        </div>
        {feedback}
        {!visible.length && <Notice>No configured classes match these filters.</Notice>}
        {visible.map((c) => (
          <ClassReview
            key={c.classId}
            row={c}
            name={group(c.classId)}
            department={dept(c.departmentId)}
            examId={examId}
            open={open && !classPublished(exam, c.classId)}
            published={classPublished(exam, c.classId)}
            onPublish={() => setConfirm({ row: c, undo: classPublished(exam, c.classId) })}
            checked={checked && !summary.isFetching}
            issues={errors.filter((e) => e.classId === c.classId)}
            configs={configs}
            busy={busy || errors.some((e) => !e.classId)}
            run={() => calculate.mutate([c.classId])}
          />
        ))}
        <section className="student-table-card overflow-hidden border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                <Globe className="size-5" />
              </span>
              <div>
                <h3 className="font-bold">Entire examination</h3>
                <p className="text-sm text-muted-foreground">
                  {all.length} {all.length === 1 ? "class" : "classes"} · {sum("students", all)}{" "}
                  students
                  {partial &&
                    " · " +
                      (all.length - unlocked.length) +
                      " of " +
                      all.length +
                      " classes published"}
                  {hidden.length > 0 ? " (including hidden classes)" : ""}
                </p>
              </div>
            </div>
            {open && all.length > 1 && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => calculate.mutate(unlocked.map((c) => c.classId))}
              >
                {partial ? "Calculate Unpublished Classes" : "Calculate All Classes"} (
                {unlocked.length})
              </Button>
            )}
          </div>
          {checked && outside.length > 0 && (
            <div className="space-y-2 border-b px-5 py-3 text-sm">
              <p className="font-semibold">Other classes that need attention</p>
              {outside.map((c) => (
                <Link
                  className="flex flex-wrap justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-950 hover:bg-amber-100"
                  key={c.classId}
                  to="/exams/review"
                  search={{ examId, classId: c.classId }}
                >
                  <span>
                    {group(c.classId)} · {dept(c.departmentId)}
                  </span>
                  <strong>{c.missing ? c.missing + " missing marks" : "Review results"} →</strong>
                </Link>
              ))}
            </div>
          )}
          {errors
            .filter((e) => !e.classId)
            .map((e, i) => (
              <Notice key={i} error>
                {e.message}
              </Notice>
            ))}
          {open && check.error && <Notice error>{check.error.message}</Notice>}
          {publish.error && <Notice error>{publish.error.message}</Notice>}
          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-0 flex-1 basis-64">
              <h3 className="font-semibold">
                {published
                  ? "Results published"
                  : ready
                    ? "Ready to publish"
                    : !open
                      ? "Publication unavailable"
                      : check.error
                        ? "Readiness check failed"
                        : !checked
                          ? "Checking publication readiness"
                          : "Publication pending"}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {published
                  ? "Marks are locked for all classes."
                  : ready
                    ? "Publishing locks marks and releases results for all classes."
                    : !open
                      ? "The exam must be open before publishing."
                      : "Complete marks and calculate results for every class before publishing."}
              </p>
            </div>
            {partial && (
              <Button variant="outline" disabled={busy} onClick={() => setConfirm({ undo: true })}>
                Unpublish All Classes
              </Button>
            )}
            {(open || published) && (
              <Button
                disabled={busy || (!published && !ready)}
                variant={published ? "destructive" : "default"}
                onClick={() => setConfirm({ undo: published })}
              >
                {!ready && !published && <LockKeyhole />}
                {action}
              </Button>
            )}
          </div>
        </section>
        <ConfirmDialog
          open={!!confirm}
          onOpenChange={(v) => {
            if (!v && !busy) setConfirm(undefined);
          }}
          title={title}
          description={
            period +
            " / " +
            (target
              ? group(target.classId) +
                " / " +
                dept(target.departmentId) +
                " / " +
                target.students +
                " students. " +
                (undo
                  ? "Reopen marks and remove viewer access for this class only?"
                  : "Lock marks and release results for this class only?")
              : undo
                ? "Reopen all published classes and remove viewer access to their results?"
                : "Publish the entire examination (" +
                  all.length +
                  " classes, " +
                  sum("students", all) +
                  " students)? Marks will be locked and results available to authorized viewers.")
          }
          confirmLabel={title}
          destructive={undo}
          loading={busy}
          onConfirm={() => {
            if (
              !busy &&
              confirm &&
              (undo || (target ? open && classReady(examId, target.classId, readiness) : ready))
            )
              publish.mutate();
          }}
        />
      </>
    );
  }
  return (
    <>
      <Stats
        items={{
          "Total Classes": visible.length,
          "Total Students": sum("students"),
          "Recorded Marks": sum("recorded"),
          "Missing Marks": sum("missing"),
          Passed: passed,
          Failed: failed,
          Incomplete: sum("incomplete"),
          "Pass Rate": pct(passed + failed ? (passed * 100) / (passed + failed) : null),
        }}
      />
      {open && check.error && <Notice error>{check.error.message}</Notice>}
      {publish.error && <Notice error>{publish.error.message}</Notice>}
      <div className="student-table-card overflow-hidden border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <h3 className="font-semibold">Class performance</h3>
            <p className="text-xs text-muted-foreground">
              {published
                ? "Published results are locked."
                : !open
                  ? "Open the exam to calculate results."
                  : check.isFetching
                    ? "Checking publication readiness…"
                    : ready
                      ? "Ready to publish across all classes."
                      : errors.length
                        ? errors.length + " issues across the examination."
                        : "Publication readiness unavailable."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {open && (
              <Button
                variant="outline"
                disabled={busy || !all.length}
                onClick={() => calculate.mutate(unlocked.map((c) => c.classId))}
              >
                {partial ? "Calculate Unpublished Classes" : "Calculate All Classes"} (
                {unlocked.length})
              </Button>
            )}
          </div>
        </div>
        {feedback}
        {!visible.length ? (
          <Notice>No configured classes match these filters.</Notice>
        ) : (
          <Grid
            className="text-sm"
            heads={[
              "Class",
              "Department",
              "Students",
              "Marks Progress",
              "Passed",
              "Failed",
              "Incomplete",
              "Status",
              "Actions",
            ]}
          >
            {visible.map((c) => {
              const key = c.classId,
                search = { examId, classId: key };
              const issues = errors.filter((e) => e.classId === key);
              const recalc =
                !!(c.passed + c.failed) ||
                issues.some((e) => /recalculat|incomplete/i.test(e.message));
              return (
                <TableRow key={key}>
                  <Cell className="font-semibold">{group(key)}</Cell>
                  <Cell>{dept(c.departmentId)}</Cell>
                  <Cell>{c.students}</Cell>
                  <Cell>
                    {c.recorded} / {c.expected}
                    <progress
                      aria-label="Marks recorded"
                      className="block h-2 w-24 accent-emerald-600"
                      value={c.recorded}
                      max={c.expected || 1}
                    />
                  </Cell>
                  <Cell>{c.passed}</Cell>
                  <Cell>{c.failed}</Cell>
                  <Cell>{c.incomplete}</Cell>
                  <Cell>
                    <Badge
                      value={
                        classPublished(exam, key)
                          ? "Published"
                          : !open
                            ? exam.status
                            : issues.length || c.missing || !readiness
                              ? "Pending"
                              : "Ready"
                      }
                    />
                  </Cell>
                  <Cell>
                    <div className="flex max-w-72 flex-wrap gap-1">
                      {open && !classPublished(exam, key) && (
                        <Button size="sm" disabled={busy} onClick={() => calculate.mutate([key])}>
                          {recalc ? "Recalculate" : "Calculate Results"}
                        </Button>
                      )}
                      <Button size="sm" variant="outline" asChild>
                        <Link to="/results/term" search={search}>
                          View Results
                        </Link>
                      </Button>
                      <Button size="sm" variant="ghost" asChild>
                        <Link to="/exams/marks-entry" search={search}>
                          Marks Entry
                        </Link>
                      </Button>
                      {issues.length > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setFocus(key);
                            document
                              .getElementById("issues")
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          {c.missing ? "View Missing Marks" : "View Issues"}
                        </Button>
                      )}
                    </div>
                  </Cell>
                </TableRow>
              );
            })}
          </Grid>
        )}
      </div>
      {!!errors.length && (
        <section
          id="issues"
          className="student-table-card scroll-mt-24 space-y-3 border bg-card p-4 text-sm"
        >
          <h3 className="font-semibold">Readiness issues</h3>
          {!problems.size && (
            <Notice>
              Other classes have issues. Clear the class and department filters to review them.
            </Notice>
          )}
          {Array.from(problems, ([key, students]) => (
            <details key={key} open={focus === key || problems.size === 1}>
              <summary className="cursor-pointer rounded-lg bg-amber-50 p-3 font-semibold text-amber-900">
                {key ? group(key) : "Examination"} ·{" "}
                {Array.from(students.values()).reduce((n, items) => n + items.length, 0)} issues
              </summary>
              {Array.from(students, ([student, items]) => (
                <div key={student} className="border-b p-3">
                  <strong>
                    {items.find((e) => e.admissionNo)?.admissionNo ||
                      (student ? "Student #" + student : "Class")}
                  </strong>
                  {items.map((e, i) => {
                    const config = configs.find(
                      (a) => id(a.classId) === key && id(a.subjectId) === e.subjectId,
                    );
                    return (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 py-1"
                      >
                        <span>
                          {config && label(config.subjectId) + " · "}
                          {e.message}
                        </span>
                        {key > 0 && (
                          <Link
                            className="font-medium text-primary"
                            to="/exams/marks-entry"
                            search={{ examId, classId: key, subjectId: e.subjectId }}
                          >
                            Go to Marks Entry
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </details>
          ))}
        </section>
      )}
    </>
  );
}
