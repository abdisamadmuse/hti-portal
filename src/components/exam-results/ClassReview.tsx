import { Link } from "@tanstack/react-router";
import {
  Calculator,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  GraduationCap,
  PencilLine,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ExamSubject, PublicationError } from "@/types/exam-results";
import type { ClassProgress } from "@/lib/result-review";
import { id, label } from "@/lib/exam-api";
import { Button } from "../ui/button";
import { pct } from "@/lib/result-review";

function IssueGroups({
  issues,
  configs,
  examId,
  classId,
}: {
  issues: PublicationError[];
  configs: ExamSubject[];
  examId: number;
  classId: number;
}) {
  const grouped = new Map<string, PublicationError[]>();
  for (const issue of issues) {
    const key = issue.message + "|" + (issue.subjectId ?? "");
    const items = grouped.get(key) ?? [];
    items.push(issue);
    grouped.set(key, items);
  }
  const admissions = new Map(
    issues.filter((i) => i.admissionNo).map((i) => [i.studentId, i.admissionNo]),
  );
  return (
    <div className="max-h-72 divide-y overflow-y-auto bg-slate-50/70">
      {Array.from(grouped, ([key, items]) => {
        const { message, subjectId } = items[0];
        const subject = configs.find(
          (c) => id(c.classId) === classId && id(c.subjectId) === subjectId,
        );
        const students = [...new Set(items.flatMap((i) => (i.studentId ? [i.studentId] : [])))];
        if (/not been calculated/i.test(message) && students.length)
          return (
            <div key={key} className="flex flex-wrap gap-2 p-4">
              {students.map((k) => (
                <span key={k} className="rounded-md border bg-white px-2 py-1 text-xs">
                  {admissions.get(k) || "Student #" + k}
                </span>
              ))}
            </div>
          );
        return (
          <div
            key={key}
            className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-sm"
          >
            <details className="min-w-0 flex-1 basis-56">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-slate-700">
                <ChevronDown className="size-4 shrink-0" />
                {subject && label(subject.subjectId) + " · "}
                {message}
                {!!students.length && (
                  <span className="shrink-0 rounded-full bg-white px-2 py-1 text-xs ring-1 ring-slate-200">
                    {students.length} {students.length === 1 ? "student" : "students"}
                  </span>
                )}
              </summary>
              <div className="mt-3 flex flex-wrap gap-2">
                {students.length
                  ? students.map((k) => (
                      <span className="rounded-md border bg-white px-2 py-1 text-xs" key={k}>
                        {admissions.get(k) || "Student #" + k}
                      </span>
                    ))
                  : message}
              </div>
            </details>
            {subjectId && (
              <Link
                className="font-semibold text-primary"
                to="/exams/marks-entry"
                search={{ examId, classId, subjectId }}
              >
                Enter marks
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Metric({
  icon: Icon,
  title,
  value,
  note,
  color,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  note: string;
  color: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 p-4">
      <span className={"grid size-9 shrink-0 place-items-center rounded-xl " + color}>
        <Icon className="size-5" />
      </span>
      <div>
        <p className="text-xs font-medium text-slate-600">{title}</p>
        <strong className="text-xl tabular-nums">{value}</strong>
        <p className="text-xs text-slate-500">{note}</p>
      </div>
    </div>
  );
}
export function ClassReview({
  row: r,
  name,
  department,
  examId,
  open,
  published,
  checked,
  issues,
  configs,
  busy,
  onPublish,
  run,
}: {
  row: ClassProgress;
  name: string;
  department: string;
  examId: number;
  open: boolean;
  published: boolean;
  checked: boolean;
  issues: PublicationError[];
  configs: ExamSubject[];
  busy: boolean;
  onPublish: () => void;
  run: () => void;
}) {
  const search = { examId, classId: r.classId };
  const pending = issues.filter((e) => /not been calculated/i.test(e.message));
  const stale = issues.some((e) => /recalculat/i.test(e.message));
  const rest = issues.filter((e) => !/not been calculated/i.test(e.message));
  const decided = r.passed + r.failed;
  const complete = checked && !issues.length && !r.missing && !r.incomplete;
  const recalc =
    stale || decided > 0 || issues.some((e) => /result is incomplete/i.test(e.message));
  const stage = published
    ? "Published"
    : !open
      ? "Read only"
      : !checked
        ? "Readiness unconfirmed"
        : r.missing
          ? "Missing marks"
          : stale
            ? "Recalculation needed"
            : rest.length
              ? "Review required"
              : pending.length
                ? "Ready to calculate"
                : complete
                  ? "Results calculated"
                  : "Check results";
  const note = published
    ? "Marks are locked. You can view the published results."
    : !open
      ? "Calculation is available only while the exam is open."
      : !checked
        ? "Check readiness before publishing."
        : r.missing
          ? "Enter the missing marks, then calculate results again."
          : stale
            ? "Marks or subject settings changed. Recalculate this class."
            : rest.length
              ? "Review the items below before publishing."
              : pending.length
                ? "All marks are recorded. Calculate results to see grades, positions and pass rates."
                : complete
                  ? "This class is ready for publication."
                  : "Review the class results before publishing.";
  const progress = r.expected ? Math.round((100 * r.recorded) / r.expected) : 0;
  const entry = (
    <Button asChild variant={r.missing && open ? "default" : "outline"}>
      <Link to="/exams/marks-entry" search={search}>
        <PencilLine />
        Marks Entry
      </Link>
    </Button>
  );
  return (
    <article className="student-table-card overflow-hidden border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <GraduationCap />
          </span>
          <div>
            <h3 className="text-lg font-bold">{name}</h3>
            <p className="text-sm text-muted-foreground">{department}</p>
          </div>
        </div>
        <span
          className={
            "rounded-full px-3 py-1 text-xs font-semibold " +
            (complete || published
              ? "bg-emerald-50 text-emerald-800"
              : r.missing || rest.length
                ? "bg-amber-50 text-amber-900"
                : "bg-blue-50 text-blue-800")
          }
        >
          {stage}
        </span>
      </div>
      <div className="grid grid-cols-2 divide-slate-100 md:grid-cols-4 md:divide-x">
        <Metric
          icon={Users}
          color="bg-blue-50 text-blue-600"
          title="Students"
          value={String(r.students)}
          note="In this class"
        />
        <Metric
          icon={ClipboardList}
          color="bg-emerald-50 text-emerald-700"
          title="Marks recorded"
          value={r.recorded + " / " + r.expected}
          note={r.missing + " missing"}
        />
        <Metric
          icon={Calculator}
          color="bg-violet-50 text-violet-700"
          title="Results"
          value={decided + " / " + r.students}
          note={
            pending.length === r.incomplete && r.incomplete
              ? r.incomplete + " awaiting calculation"
              : r.incomplete + " incomplete"
          }
        />
        <Metric
          icon={CircleCheck}
          color="bg-teal-50 text-teal-700"
          title="Pass rate"
          value={pct(decided ? (100 * r.passed) / decided : null)}
          note={decided ? r.passed + " passed · " + r.failed + " failed" : "No final grades yet"}
        />
      </div>
      <div
        className="mx-5 mb-4 h-1.5 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label="Marks recorded"
        aria-valuenow={progress}
      >
        <div className="h-full rounded-full bg-emerald-500" style={{ width: progress + "%" }} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50/60 px-5 py-4">
        <p className="min-w-0 flex-1 basis-64 text-sm text-slate-700">{note}</p>
        <div className="flex flex-wrap gap-2">
          {!!r.missing && entry}
          {open && (
            <Button
              disabled={busy || !r.students}
              variant={r.missing || complete ? "outline" : "default"}
              onClick={run}
            >
              <Calculator />
              {recalc ? "Recalculate" : "Calculate Results"}
            </Button>
          )}
          {!r.missing && !published && entry}
          {(open || published) && (
            <Button
              variant={published ? "outline" : "default"}
              disabled={busy || (!published && !complete)}
              onClick={onPublish}
            >
              {published ? "Unpublish Class" : "Publish Class"}
            </Button>
          )}
          {(decided > 0 || published || complete || recalc) && (
            <Button variant="outline" asChild>
              <Link to="/results/term" search={search}>
                View Results
              </Link>
            </Button>
          )}
        </div>
      </div>
      {!!issues.length && (
        <details className="border-t">
          <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-slate-600">
            {r.missing
              ? "View Missing Marks"
              : rest.length
                ? "Review issues"
                : "Students awaiting calculation"}{" "}
            · {new Set(issues.map((i) => i.studentId).filter(Boolean)).size || issues.length}
          </summary>
          <IssueGroups issues={issues} configs={configs} examId={examId} classId={r.classId} />
        </details>
      )}
    </article>
  );
}
