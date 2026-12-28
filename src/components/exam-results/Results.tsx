import { localIdLookup } from "@/lib/student-portal";
import { PortalAccess } from "./PortalAccess";
import { classPublished } from "@/lib/exam-publication";
import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowUpDown, Download, Printer, ExternalLink, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { getClassResults, getStudentResults } from "@/services/resultService";
import {
  downloadClassResultExcel,
  downloadStudentReportCard,
  previewStudentReport,
} from "@/services/reportService";
import { id, label } from "@/lib/exam-api";
import { getStoredUser } from "@/lib/auth";
import { pct, normalizeSummary, resultStats } from "@/lib/result-review";
import type { Exam, ExamSubject, ResultSummary } from "@/types/exam-results";
import { DataTablePagination } from "../DataTableControls";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/dialog";
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell as Cell } from "../ui/table";
import { Grid, Notice } from "../exams/shared";
import { Stats, Badge, Picker } from "./common";

function person(r: ResultSummary) {
  const student =
    r.student ?? r.Student ?? (typeof r.studentId === "object" ? r.studentId : undefined);
  return {
    key: id(r.studentId) || id(student),
    name: student?.fullName ?? r.studentName ?? "—",
    admission: student?.admissionNo ?? r.admissionNo ?? "—",
  };
}
type Props = {
  exam: Exam;
  classId: number;
  period: string;
  group: string;
  configs: ExamSubject[];
  cards: boolean;
};
type View = { row: ResultSummary; kind: "detail" | "preview" | "print" };
export function Results(props: Props) {
  const { exam, classId, cards, group } = props;
  const examId = id(exam);
  const user = getStoredUser();
  const results = useQuery({
    queryKey: ["exams", "results", examId, classId, user?.role, user?.id],
    queryFn: () => getClassResults({ examId, classId }),
    refetchOnMount: "always",
    retry: false,
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [grade, setGrade] = useState("");
  const [student, setStudent] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [sort, setSort] = useState({ key: "Position", dir: 1 });
  const [view, setView] = useState<View>();
  const download = useMutation({
    mutationFn: (r?: ResultSummary) =>
      r
        ? downloadStudentReportCard({
            examId,
            studentId: person(r).key,
            fallbackName: person(r).admission + "_" + exam.name + ".pdf",
          })
        : downloadClassResultExcel({
            examId,
            classId,
            fallbackName: group + "_" + exam.name + ".xlsx",
          }),
    onError: (e) => toast.error(e.message),
  });
  if (results.error) return <Notice error>{results.error.message}</Notice>;
  if (!results.data || results.isFetching) return <Skeleton className="h-60" />;
  const list = results.data.data.map(normalizeSummary);
  if (!list.length) return <Notice>No calculated results for this class.</Notice>;
  const stats = resultStats(list);
  const columns: Record<string, (r: ResultSummary) => string | number | null | undefined> = {
    Position: (r) => r.classPosition,
    "Admission Number": (r) => person(r).admission,
    "Student Name": (r) => person(r).name,
    ...(!cards
      ? {
          "Total Obtained": (r: ResultSummary) => r.totalObtained,
          "Total Maximum": (r: ResultSummary) => r.totalMaximum,
        }
      : {}),
    "Average %": (r) => r.averagePercentage,
    Grade: (r) => r.overallGrade,
    ...(!cards
      ? {
          "Subjects Passed": (r: ResultSummary) => r.subjectsPassed,
          "Subjects Failed": (r: ResultSummary) => r.subjectsFailed,
        }
      : {}),
    Result: (r) => r.overallStatus,
  };
  const filtered = list
    .filter((r) => {
      const p = person(r);
      return (
        (!student || p.key === Number(student)) &&
        (!status || status === r.overallStatus) &&
        (!grade || grade === r.overallGrade) &&
        (p.name + " " + p.admission).toLowerCase().includes(search.toLowerCase().trim())
      );
    })
    .sort((a, b) => {
      const left = columns[sort.key](a),
        right = columns[sort.key](b);
      if (left == null || right == null) return Number(left == null) - Number(right == null);
      if (!["Admission Number", "Student Name", "Grade", "Result"].includes(sort.key))
        return sort.dir * (Number(left) - Number(right));
      return (
        sort.dir *
        String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" })
      );
    });
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)));
  const save = (r?: ResultSummary) => download.mutate(r);
  return (
    <>
      <Stats
        items={{
          "Total Students": list.length,
          Passed: stats.passed,
          Failed: stats.failed,
          Incomplete: stats.incomplete,
          "Pass Percentage": pct(stats.rate),
          "Class Average": pct(stats.average),
          "Highest Average": pct(stats.highest),
        }}
      />
      <div className="student-table-card min-w-0 overflow-hidden border bg-card">
        <div className="flex flex-wrap items-end gap-3 border-b p-4">
          <label className="min-w-0 flex-1 basis-52 text-xs font-medium text-muted-foreground">
            Student search
            <Input
              className="mt-1"
              placeholder="Name or admission number"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          {cards ? (
            <Picker
              title="Student"
              empty="All students"
              options={list.map((r) => ({
                id: person(r).key,
                name: person(r).name + " · " + person(r).admission,
              }))}
              value={student}
              change={(v) => {
                setStudent(v);
                setPage(1);
              }}
            />
          ) : (
            <>
              <Picker
                title="Result Status"
                empty="All results"
                options={["Pass", "Fail", "Incomplete"]}
                value={status}
                change={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
              />
              <Picker
                title="Grade"
                empty="All grades"
                options={[
                  ...new Set(list.flatMap((r) => (r.overallGrade ? [r.overallGrade] : []))),
                ].sort()}
                value={grade}
                change={(v) => {
                  setGrade(v);
                  setPage(1);
                }}
              />
            </>
          )}
          <Button disabled={download.isPending} onClick={() => save()}>
            <FileSpreadsheet />
            Export Class Excel
          </Button>
        </div>
        {!filtered.length ? (
          <Notice>No students match these filters.</Notice>
        ) : (
          <Table className="whitespace-nowrap text-sm tabular-nums">
            <TableHeader>
              <TableRow className="bg-muted/50">
                {Object.keys(columns).map((k) => (
                  <TableHead
                    key={k}
                    aria-sort={
                      sort.key !== k ? "none" : sort.dir === 1 ? "ascending" : "descending"
                    }
                  >
                    <button
                      className="inline-flex items-center gap-1"
                      onClick={() => {
                        setSort({ key: k, dir: sort.key === k ? -sort.dir : 1 });
                        setPage(1);
                      }}
                    >
                      {k}
                      <ArrowUpDown className="size-3" />
                    </button>
                  </TableHead>
                ))}
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice((current - 1) * size, current * size).map((r) => (
                <TableRow key={person(r).key}>
                  {Object.entries(columns).map(([k, value]) => (
                    <Cell key={k}>
                      {k === "Result" ? (
                        <Badge value={r.overallStatus} />
                      ) : k === "Average %" ? (
                        pct(r.averagePercentage)
                      ) : k === "Position" && r.classPosition && r.classPosition <= 3 ? (
                        <strong
                          className={
                            "inline-grid size-8 place-items-center rounded-full " +
                            [
                              "",
                              "bg-amber-100 text-amber-800",
                              "bg-slate-200 text-slate-700",
                              "bg-orange-100 text-orange-800",
                            ][r.classPosition]
                          }
                        >
                          {r.classPosition}
                        </strong>
                      ) : k === "Student Name" ? (
                        <button
                          className="font-semibold hover:text-primary"
                          onClick={() => setView({ row: r, kind: "detail" })}
                        >
                          {person(r).name}
                        </button>
                      ) : (
                        (value(r) ?? "—")
                      )}
                    </Cell>
                  ))}
                  <Cell>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setView({ row: r, kind: cards ? "preview" : "detail" })}
                      >
                        {cards ? "Preview" : "View Student Result"}
                      </Button>
                      {!localIdLookup &&
                        cards &&
                        (user?.role === "SuperAdmin" || user?.role === "ExamManager") && (
                          <PortalAccess student={person(r)} />
                        )}
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Download PDF"
                        title="Download PDF"
                        disabled={download.isPending}
                        onClick={() => save(r)}
                      >
                        <Download />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Print Report Card"
                        title="Print Report Card"
                        onClick={() => setView({ row: r, kind: "print" })}
                      >
                        <Printer />
                      </Button>
                    </div>
                  </Cell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <DataTablePagination
          page={current}
          total={filtered.length}
          pageSize={size}
          onPageChange={setPage}
          onPageSizeChange={(v) => {
            setSize(v);
            setPage(1);
          }}
        />
      </div>
      {view && (
        <Dialog
          open
          onOpenChange={(v) => {
            if (!v) setView(undefined);
          }}
        >
          <DialogContent className="min-w-0 [&>*]:min-w-0 max-h-[92vh] max-w-[96vw] overflow-auto sm:max-w-5xl">
            <DialogHeader>
              <DialogTitle>
                {person(view.row).name} · {person(view.row).admission}
              </DialogTitle>
              <DialogDescription>
                {props.period} · {group} ·{" "}
                {classPublished(exam, classId) ? "Published" : "Unpublished preview"}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  setView({ ...view, kind: view.kind === "detail" ? "preview" : "detail" })
                }
              >
                {view.kind === "detail" ? "Preview PDF" : "View Student Result"}
              </Button>
              <Button disabled={download.isPending} onClick={() => save(view.row)}>
                <Download />
                Download PDF
              </Button>
            </div>
            {view.kind === "detail" ? (
              <Details {...props} studentId={person(view.row).key} />
            ) : (
              <Pdf examId={examId} studentId={person(view.row).key} print={view.kind === "print"} />
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
function Pdf({ examId, studentId, print }: { examId: number; studentId: number; print: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [url, setUrl] = useState("");
  const pdf = useQuery({
    queryKey: ["exams", "pdf", examId, studentId],
    queryFn: () => previewStudentReport(studentId, examId),
    gcTime: 0,
    retry: false,
  });
  useEffect(() => {
    if (!pdf.data) return;
    const src = URL.createObjectURL(pdf.data.blob);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [pdf.data]);
  function printReport() {
    try {
      frame.current?.contentWindow?.print();
    } catch {
      toast.error("Open the PDF in a new tab to print in this browser.");
    }
  }
  if (pdf.error) return <Notice error>{pdf.error.message}</Notice>;
  return !url ? (
    <Skeleton className="h-56" />
  ) : (
    <>
      <div className="flex gap-2">
        <Button variant="outline" asChild>
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            Open in new tab
          </a>
        </Button>
        <Button onClick={printReport}>
          <Printer />
          Print PDF
        </Button>
      </div>
      <iframe
        title="Student report card"
        ref={frame}
        className="h-[57vh] w-full rounded-xl border"
        src={url}
        onLoad={() => {
          if (print) printReport();
        }}
      />
    </>
  );
}
function Details({ exam, studentId, configs, classId }: Props & { studentId: number }) {
  const examId = id(exam);
  const q = useQuery({
    queryKey: ["exams", "student-result", studentId, examId],
    queryFn: () => getStudentResults(studentId, examId),
    retry: false,
    gcTime: 0,
  });
  if (q.error) return <Notice error>{q.error.message}</Notice>;
  if (!q.data) return <Skeleton className="h-56" />;
  const raw = q.data.data?.find((item) => id(item.examId) === examId) ?? q.data.result;
  const r = raw && normalizeSummary(raw);
  if (
    !r ||
    id(r.studentId) !== studentId ||
    id(r.examId) !== examId ||
    (r.classId && id(r.classId) !== classId)
  )
    return <Notice>No result available for this student.</Notice>;
  const marks = r.marks ?? q.data.subjects ?? [];
  const practical = configs.some((a) => a.hasPractical),
    monthly = configs.some((a) => a.hasMonthlyAssessment);
  return (
    <div className="min-w-0 space-y-4">
      <Stats
        items={{
          "Class Position": r.classPosition ?? "—",
          "Total Obtained": r.totalObtained ?? "—",
          "Total Maximum": r.totalMaximum ?? "—",
          Average: pct(r.averagePercentage),
          Grade: r.overallGrade ?? "—",
          Result: r.overallStatus,
        }}
      />
      <Grid
        heads={[
          "Subject",
          practical
            ? configs.every((a) => a.hasPractical)
              ? "Theory"
              : "Exam Marks / Theory"
            : "Exam Marks",
          ...(practical ? ["Practical"] : []),
          ...(monthly ? ["Monthly"] : []),
          "Obtained",
          "Maximum",
          "Percentage",
          "Grade",
          "Result",
        ]}
      >
        {configs.map((a) => {
          const m = marks.find(
            (m) => id(m.examSubjectId) === id(a) || id(m.subjectId) === id(a.subjectId),
          );
          const status =
            m?.markStatus === "Absent" || m?.markStatus === "Exempted"
              ? m.markStatus
              : m?.resultStatus;
          return (
            <TableRow key={id(a)}>
              <Cell>{m?.subject?.name ?? label(a.subjectId)}</Cell>
              <Cell>{m?.theoryMark ?? "—"}</Cell>
              {practical && <Cell>{a.hasPractical ? (m?.practicalMark ?? "—") : "—"}</Cell>}
              {monthly && (
                <Cell>{a.hasMonthlyAssessment ? (m?.monthlyAssessmentMark ?? "—") : "—"}</Cell>
              )}
              <Cell>{m?.totalMark ?? "—"}</Cell>
              <Cell>{a.totalMaxMarks ?? "—"}</Cell>
              <Cell>{pct(m?.percentage)}</Cell>
              <Cell>{m?.grade ?? "—"}</Cell>
              <Cell>
                <Badge value={status} />
              </Cell>
            </TableRow>
          );
        })}
      </Grid>
    </div>
  );
}
