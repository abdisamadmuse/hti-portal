import { DepartmentAbsenceReportView } from "./DepartmentAbsenceReport";
import { isInternshipVisit, internshipScheduleLabel } from "@/lib/attendance-internship";
import { dailyAttendanceCardTotals } from "@/lib/attendance-daily-card-totals";
import { cachedAttendanceRequest } from "@/lib/attendance-drafts";
import {
  matchesAttendanceRecordStatus,
  type AttendanceRecordFilter,
} from "@/lib/attendance-record-filters";
import {
  dailyAttendanceStatuses,
  lessonAttendanceStatuses,
  attendanceStatusLabel,
} from "@/lib/attendance-status";
import { useId, useState } from "react";
import {
  studentMonthlyAttendancePrintHtml,
  createStudentMonthlyAttendancePdf,
} from "@/lib/student-attendance-print";
import "./AttendanceReports.css";
import { StudentAttendanceOverview } from "@/components/students/StudentAttendanceOverview";
import {
  buildMonthlyAttendanceSheet,
  createMonthlyAttendancePdf,
  monthlyAttendancePrintHtml,
} from "@/lib/attendance-monthly-sheet";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  BookOpen,
  FileBarChart,
  ShieldAlert,
  Download,
  Printer,
  RefreshCw,
  Search,
  CheckCircle2,
  Users,
  UserCheck,
  UserX,
  Clock3,
  FileCheck2,
  ClipboardX,
  SlidersHorizontal,
} from "lucide-react";
import { PageHeading } from "@/components/PageHeading";
import { DataTablePagination } from "@/components/DataTableControls";
import { getStoredUser } from "@/lib/auth";
import {
  emptyAttendanceViewFilters,
  changeAttendanceViewFilter,
} from "@/lib/attendance-view-filters";
import { getAcademicYears } from "@/lib/academic-years-api";
import {
  attendanceAdminRoles,
  attendanceClassLabel,
  attendanceCoverage,
  attendanceFormula,
  attendancePercentage,
  attendanceQuery,
  exportMonthlyAttendance,
  getAttendanceScopes,
  getAttendanceSections,
  getMonthlyAttendance,
  schoolToday,
  type AttendanceKind,
  type AttendanceScope,
  type MonthlyAttendanceReport,
  type MonthlyAttendanceRow,
} from "@/lib/attendance-v2-api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceField, attendanceControl, AttendanceAuditView } from "./AttendanceEntryV2";
import { canRecordAttendance } from "@/lib/attendance-entry";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";
import { AttendanceEntryV2 } from "./AttendanceEntryV2";
import { AttendanceAssignments } from "./AttendanceAssignments";
import {
  AttendanceRecordsTable,
  attendanceRowKey,
  belongsToSummary,
} from "./AttendanceRecordsTable";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const emptyFilters = emptyAttendanceViewFilters;
const summaryIcons = {
  Students: Users,
  Present: UserCheck,
  Absent: UserX,
  Late: Clock3,
  Permission: FileCheck2,
  "Not Taken": ClipboardX,
  "Free (F)": FileCheck2,
};
export function AttendanceWorkspace({
  studentId,
  studentName,
  reportsOnly = false,
}: {
  studentId?: number;
  studentName?: string;
  reportsOnly?: boolean;
}) {
  const user = getStoredUser();
  const [showAbsenceReport, setShowAbsenceReport] = useState(false);
  const [kind, setKind] = useState<AttendanceKind>(user?.role === "Teacher" ? "lesson" : "daily");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState(schoolToday().slice(0, 7));
  const [dateFilter, setDateFilter] = useState("");
  const [sessionFilter, setSessionFilter] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [showAssignments, setShowAssignments] = useState(false);
  const [showDailyEntry, setShowDailyEntry] = useState(false);
  const [dailyEntryDirty, setDailyEntryDirty] = useState(false);
  const years = useQuery({
    queryKey: ["academic-years", "attendance", user?.id, user?.role],
    queryFn: () => cachedAttendanceRequest(`${user?.id}:${user?.role}`, "academic-years", getAcademicYears),
    enabled: !!user,
    networkMode: "always",
    retry: false,
  });
  const yearId =
    year || String(years.data?.data.find((y) => y.isActive)?.id ?? years.data?.data[0]?.id ?? "");
  const scopes = useQuery({
    queryKey: ["attendance-v2", "report-scopes", kind, yearId],
    queryFn: ({ signal }) => getAttendanceScopes(kind, yearId, true, signal),
    enabled: !!yearId,
  });
  const sections = useQuery({
    queryKey: ["attendance-v2", "sections", kind, yearId, filters.classId],
    queryFn: ({ signal }) => getAttendanceSections(kind, yearId, filters.classId, signal),
    enabled: !!yearId && !!filters.classId,
  });
  const filterParams =
    kind === "daily" ? { ...filters, subjectId: undefined, teacherId: undefined } : filters;
  const query = attendanceQuery({
    academicYearId: yearId,
    month,
    ...filterParams,
    studentId,
    attendanceDate: dateFilter,
    attendanceSession: sessionFilter,
  });
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const report = useQuery({
    queryKey: ["attendance-v2", "monthly", kind, query],
    queryFn: ({ signal }) => getMonthlyAttendance(kind, query, signal),
    enabled: !!yearId && validMonth && (!filters.classId || sections.isSuccess),
    staleTime: 0,
  });
  const [exportingPdf, setExportingPdf] = useState(false);
  const dailyCardTotals =
    kind === "daily" && report.data
      ? dailyAttendanceCardTotals(report.data, { month, date: dateFilter, session: sessionFilter })
      : null;
  const cardStatusTotal = (status: "Present" | "Absent" | "Late" | "Permission" | "Free") =>
    kind === "daily"
      ? (dailyCardTotals?.[status] ?? "Unavailable")
      : (report.data?.totals?.[status] ?? 0);
  const [printingStudent, setPrintingStudent] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const options = (name: keyof typeof emptyFilters) => {
    if (name === "classSectionId")
      return (sections.data?.data ?? []).map((s) => [
        String(s.id),
        /^section\b/i.test(s.name) ? s.name : `Section ${s.name}`,
      ]);
    const label = {
      termId: "termName",
      classId: "className",
      departmentId: "departmentName",
      subjectId: "subjectName",
      teacherId: "teacherName",
    }[name] as keyof AttendanceScope;
    return [
      ...new Map(
        (scopes.data?.data ?? [])
          .filter((s) => s[name] != null)
          .filter(
            (s) =>
              name === "departmentId" ||
              !filters.departmentId ||
              String(s.departmentId) === filters.departmentId,
          )
          .filter(
            (s) =>
              !["termId", "subjectId", "teacherId"].includes(name) ||
              !filters.classId ||
              String(s.classId) === filters.classId,
          )
          .map((s) => [
            String(s[name]),
            name === "classId" ? attendanceClassLabel(s) : String(s[label] ?? s[name]),
          ]),
      ).entries(),
    ];
  };
  function changeFilter(name: keyof typeof emptyFilters, value: string) {
    setFilters((current) => changeAttendanceViewFilter(current, name, value));
  }
  const filterControl = (name: keyof typeof emptyFilters, label: string, all: string) => (
    <AttendanceField label={label}>
      <select
        className={attendanceControl}
        value={filters[name]}
        onChange={(e) => changeFilter(name, e.target.value)}
      >
        <option value="">{all}</option>
        {options(name).map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </AttendanceField>
  );
  const selectedClassScope = scopes.data?.data.find(
    (scope) => String(scope.classId) === filters.classId,
  );
  const internshipLabel =
    kind === "daily" && selectedClassScope ? internshipScheduleLabel(selectedClassScope) : null;
  const selectedContext = [
    options("classId").find(([id]) => id === filters.classId)?.[1],
    filters.classId && sections.data?.data.length
      ? (options("classSectionId").find(([id]) => id === filters.classSectionId)?.[1] ??
        "All Sections")
      : null,
    options("termId").find(([id]) => id === filters.termId)?.[1],
    sessionFilter ? (sessionFilter === "BeforeBreak" ? "Before break" : "After break") : null,
  ]
    .filter(Boolean)
    .join(" · ");
  async function exportExcel() {
    setExporting(true);
    setExportError("");
    try {
      const { blob } = await exportMonthlyAttendance(kind, query);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${kind}-attendance-${month}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportError(e instanceof Error ? e.message : "Excel export failed.");
    } finally {
      setExporting(false);
    }
  }
  function reportWithClassNames(value: MonthlyAttendanceReport): MonthlyAttendanceReport {
    return {
      ...value,
      data: value.data.map((row) => {
        const scope = scopes.data?.data.find(
          (scope) =>
            scope.classId === row.classId &&
            (row.departmentId == null || scope.departmentId === row.departmentId),
        );
        return {
          ...row,
          className: row.className || scope?.className,
          departmentName: row.departmentName || scope?.departmentName,
        };
      }),
    };
  }
  function monthlySheet() {
    if (!report.data || report.isFetching)
      throw new Error("Wait for the report to finish loading.");
    return buildMonthlyAttendanceSheet({
      kind,
      month,
      report: reportWithClassNames(report.data),
      context: [
        selectedContext,
        dateFilter,
        !filters.classId
          ? options("departmentId").find(([id]) => id === filters.departmentId)?.[1]
          : null,
        kind === "lesson"
          ? options("subjectId").find(([id]) => id === filters.subjectId)?.[1]
          : null,
        kind === "lesson"
          ? options("teacherId").find(([id]) => id === filters.teacherId)?.[1]
          : null,
      ]
        .filter(Boolean)
        .join(" / "),
      academicYear: years.data?.data.find((y) => String(y.id) === yearId)?.name ?? yearId,
    });
  }
  async function exportPdf() {
    setExportError("");
    setExportingPdf(true);
    try {
      if (studentId) {
        const pdf = await createStudentMonthlyAttendancePdf(await studentMonthlyReportOptions());
        pdf.save("student-" + studentId + "-attendance-" + month + ".pdf");
      } else {
        const sheet = monthlySheet();
        const pdf = await createMonthlyAttendancePdf(sheet);
        pdf.save(sheet.filename);
      }
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "PDF export failed.");
    } finally {
      setExportingPdf(false);
    }
  }
  async function studentMonthlyReportOptions() {
    if (!studentId || !yearId || !validMonth)
      throw new Error("Select a valid academic year and month.");
    const monthlyQuery = attendanceQuery({
      academicYearId: yearId,
      month,
      studentId,
      departmentId: filters.departmentId,
      classId: filters.classId,
      classSectionId: filters.classSectionId,
      termId: filters.termId,
    });
    const [daily, lesson] = await Promise.all([
      getMonthlyAttendance("daily", monthlyQuery),
      getMonthlyAttendance("lesson", monthlyQuery),
    ]);
    return {
      studentId,
      studentName,
      month,
      daily: reportWithClassNames(daily),
      lesson: reportWithClassNames(lesson),
      academicYear: years.data?.data.find((y) => String(y.id) === yearId)?.name ?? yearId,
      context:
        options("termId").find(([id]) => id === filters.termId)?.[1] ?? "All permitted terms",
    };
  }
  async function printStudentMonth() {
    if (!studentId || !yearId || !validMonth) return;
    setExportError("");
    const popup = window.open("", "_blank", "width=1000,height=850");
    if (!popup) {
      setExportError("Allow pop-ups to print the student monthly report.");
      return;
    }
    popup.document.write(
      "<!doctype html><title>Loading attendance report</title><p role='status'>Loading daily and lesson attendance...</p>",
    );
    setPrintingStudent(true);
    try {
      const data = await studentMonthlyReportOptions();
      if (popup.closed) return;
      const html = studentMonthlyAttendancePrintHtml(data);
      popup.document.open();
      popup.document.write(html);
      popup.document.close();
      popup.focus();
      popup.setTimeout(() => popup.print(), 250);
    } catch (error) {
      popup.close();
      setExportError(
        error instanceof Error ? error.message : "Unable to load the student monthly report.",
      );
    } finally {
      setPrintingStudent(false);
    }
  }
  function print() {
    setExportError("");
    try {
      const sheet = monthlySheet();
      const popup = window.open("", "_blank", "width=1200,height=850");
      if (!popup) throw new Error("Allow pop-ups to print or save as PDF.");
      popup.document.write(monthlyAttendancePrintHtml(sheet));
      popup.document.close();
      popup.focus();
      popup.setTimeout(() => popup.print(), 250);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Unable to print the report.");
    }
  }
  const yearPicker = (
    <div className="attendance-year-bar flex flex-wrap items-center gap-4">
      <AttendanceField label="Academic year">
        <select
          aria-label="Academic year"
          title="Academic year"
          className={`${attendanceControl} max-w-sm`}
          value={yearId}
          onChange={(e) => {
            if (dailyEntryDirty && !window.confirm("Discard unsaved daily attendance changes?"))
              return;
            setDailyEntryDirty(false);
            setYear(e.target.value);
            setFilters(emptyFilters);
          }}
        >
          <option value="" disabled>
            Select academic year
          </option>
          {years.data?.data.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name}
            </option>
          ))}
        </select>
      </AttendanceField>
    </div>
  );
  if (!user) return null;
  if (!studentId && showAbsenceReport) return <DepartmentAbsenceReportView onBack={() => setShowAbsenceReport(false)} />;
  return (
    <div
      className={`attendance-workspace attendance-management space-y-5 pb-6 ${!studentId ? "attendance-reports-compact" : "student-attendance-workspace"}`}
    >
      {!studentId && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PageHeading
            icon={CalendarCheck}
            title="Attendance Records"
            description={
              !reportsOnly && canRecordAttendance(user.role, "daily")
                ? "Review records, manage daily attendance and export reports."
                : "View attendance recorded in the mobile app, review history and export reports."
            }
          />
          <div className="attendance-header-actions flex flex-wrap items-end gap-2">
            <Button variant="outline" onClick={() => setShowAbsenceReport(true)}><FileBarChart className="mr-2 h-4 w-4" />Department Absence Report</Button>
            {attendanceAdminRoles.includes(user.role) && (
              <Button asChild variant="outline">
                <Link to="/attendance/follow-up">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Absence follow-up
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}
      {!studentId && showAssignments && yearPicker}
      {years.isPending && <p role="status">Loading academic years…</p>}
      {years.isError && (
        <p role="alert">
          {years.error.message} <Button onClick={() => void years.refetch()}>Retry</Button>
        </p>
      )}
      {years.isSuccess && !years.data.data.length && <p>No academic years available.</p>}
      {!studentId && showAssignments && yearId && attendanceAdminRoles.includes(user.role) && (
        <div id="attendance-class-assignments">
          <AttendanceAssignments key={yearId} year={yearId} />
        </div>
      )}
      {!studentId &&
        !reportsOnly &&
        showDailyEntry &&
        canRecordAttendance(user.role, "daily") &&
        yearId && (
          <AttendanceEntryV2
            key={yearId}
            kind="daily"
            year={yearId}
            onDirtyChange={setDailyEntryDirty}
          />
        )}
      <Tabs
        value={kind}
        onValueChange={(v) => {
          setKind(v as AttendanceKind);
          setFilters(emptyFilters);
          setExportError("");
        }}
        className={showAssignments ? "hidden" : "space-y-5"}
      >
        <div className="attendance-tabs-heading">
          <TabsList
            className="attendance-workflow-tabs grid h-auto w-full grid-cols-1 gap-2 rounded-xl border bg-white p-2 sm:grid-cols-2"
            aria-label="Attendance workflow"
          >
            <TabsTrigger
              value="daily"
              className="attendance-workflow-tab justify-start gap-3 rounded-lg px-4 py-3 text-left"
            >
              <CalendarCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                <span className="block font-semibold">Daily attendance</span>
                <span className="mt-0.5 block text-xs font-normal opacity-75">
                  Whole class · before and after break
                </span>
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="lesson"
              className="attendance-workflow-tab justify-start gap-3 rounded-lg px-4 py-3 text-left"
            >
              <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                <span className="block font-semibold">Lesson attendance</span>
                <span className="mt-0.5 block text-xs font-normal opacity-75">
                  By subject and timetable period
                </span>
              </span>
            </TabsTrigger>
          </TabsList>
          <div className="attendance-report-actions flex flex-wrap gap-2">
            {!studentId && !reportsOnly && canRecordAttendance(user.role, "daily") && (
              <Button
                variant="outline"
                aria-expanded={showDailyEntry}
                onClick={() => setShowDailyEntry((value) => !value)}
              >
                {showDailyEntry ? "Close attendance entry" : "Take attendance"}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFilters(emptyFilters);
                setMonth(schoolToday().slice(0, 7));
                setDateFilter("");
                setSessionFilter("");
              }}
            >
              Reset filters
            </Button>
            <Button
              variant="default"
              disabled={!report.data || report.isFetching || exporting}
              onClick={exportExcel}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exporting ? "Exporting…" : "Export Excel"}
            </Button>
            <Button
              variant="outline"
              disabled={
                exportingPdf ||
                printingStudent ||
                (studentId ? !yearId || !validMonth : !report.data || report.isFetching)
              }
              onClick={exportPdf}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {exportingPdf ? "Preparing PDF?" : "Export PDF"}
            </Button>
            <Button
              variant="outline"
              disabled={
                studentId
                  ? !yearId || !validMonth || printingStudent
                  : !report.data || report.isFetching
              }
              onClick={studentId ? printStudentMonth : print}
              title={
                studentId
                  ? "Print daily and all subject lesson records for the full selected month and term, with percentages"
                  : undefined
              }
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              {studentId
                ? printingStudent
                  ? "Loading report..."
                  : "Print monthly report"
                : "Print / Save PDF"}
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Refresh report"
              title="Refresh report"
              disabled={
                !yearId ||
                !validMonth ||
                report.isFetching ||
                (!!filters.classId && !sections.isSuccess)
              }
              onClick={() => void report.refetch()}
            >
              <RefreshCw
                className={`h-4 w-4 ${report.isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </Button>
          </div>
          {yearPicker}
        </div>
        {(["daily", "lesson"] as const).map((k) => (
          <TabsContent key={k} value={k} className="space-y-5">
            <p className="sr-only">
              {k === "daily"
                ? "Class attendance before and after break. Daily absences are separate from missed subject lessons."
                : "Attendance for individual subject lessons. Each timetable period is recorded separately and never changes daily class attendance."}
            </p>
            {kind === k && (
              <Card className="attendance-monthly-card overflow-hidden">
                <CardHeader className="attendance-report-heading flex-row flex-wrap items-center justify-between gap-3 border-b bg-white pb-5">
                  <div className="flex items-center gap-3">
                    <span className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-600">
                      <FileBarChart className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle className="text-base">
                        Monthly{" "}
                        {kind === "daily" ? "Daily Attendance" : "Subject Lesson Attendance"}
                      </CardTitle>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Review student attendance for your selected academic period.
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                    {kind === "daily" ? "Class register" : "Lesson register"}
                  </span>
                </CardHeader>
                <CardContent className="attendance-report-body space-y-5 pt-5">
                  <div className="attendance-report-toolbar attendance-filter-toolbar">
                    <div className="attendance-report-fields attendance-filter-panel grid gap-4 rounded-xl border border-slate-100 p-4 sm:grid-cols-2 xl:grid-cols-4">
                      {!studentId && filterControl("departmentId", "Department", "All departments")}
                      {!studentId && filterControl("classId", "Class", "All classes")}
                      {filters.classId &&
                        sections.isSuccess &&
                        sections.data.data.length > 0 &&
                        filterControl("classSectionId", "Section", "All Sections")}
                      {filterControl("termId", "Term", "All terms")}
                      <AttendanceField label="Month">
                        <Input
                          type="month"
                          value={month}
                          onChange={(e) => {
                            setMonth(e.target.value);
                            if (!dateFilter.startsWith(e.target.value + "-")) setDateFilter("");
                          }}
                        />
                      </AttendanceField>
                      <AttendanceField label="Date (optional)">
                        <Input
                          type="date"
                          value={dateFilter}
                          onChange={(e) => {
                            setDateFilter(e.target.value);
                            if (e.target.value) setMonth(e.target.value.slice(0, 7));
                          }}
                        />
                      </AttendanceField>
                      <AttendanceField label="Session">
                        <select
                          className={attendanceControl}
                          value={sessionFilter}
                          onChange={(e) => setSessionFilter(e.target.value)}
                        >
                          <option value="">All sessions</option>
                          <option value="BeforeBreak">Before break</option>
                          <option value="AfterBreak">After break</option>
                        </select>
                      </AttendanceField>
                      {kind === "lesson" && filterControl("subjectId", "Subject", "All subjects")}
                    </div>
                  </div>
                  {filters.classId && sections.isPending && (
                    <p role="status" className="text-sm text-slate-500">
                      Loading sections…
                    </p>
                  )}
                  {filters.classId && sections.isError && (
                    <div role="alert" className="text-sm text-destructive">
                      Unable to load sections: {sections.error.message}{" "}
                      <Button variant="outline" onClick={() => void sections.refetch()}>
                        Retry sections
                      </Button>
                    </div>
                  )}
                  {kind === "lesson" && (
                    <details className="text-sm text-slate-600">
                      <summary className="cursor-pointer font-medium">
                        Teacher filter{filters.teacherId ? " (applied)" : ""}
                      </summary>
                      <div className="mt-3 max-w-sm">
                        {filterControl("teacherId", "Teacher", "All teachers")}
                      </div>
                    </details>
                  )}
                  {scopes.isError && (
                    <p role="alert">
                      Unable to load report filters: {scopes.error.message}{" "}
                      <Button variant="outline" onClick={() => void scopes.refetch()}>
                        Retry filters
                      </Button>
                    </p>
                  )}

                  {internshipLabel && (
                    <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-medium text-sky-800">
                      {internshipLabel}
                    </p>
                  )}
                  {exportError && (
                    <p role="alert" className="text-destructive">
                      {exportError}
                    </p>
                  )}
                  {!validMonth && <p>Select a valid report month.</p>}
                  {yearId && validMonth && report.isFetching && (
                    <p role="status">Loading monthly attendance…</p>
                  )}
                  {report.isError && (
                    <p role="alert" className="text-destructive">
                      {report.error.message}
                    </p>
                  )}
                  {report.data && (
                    <div className="space-y-4">
                      {selectedContext && (
                        <p className="rounded-lg border border-emerald-100 bg-emerald-50/40 px-4 py-3 text-sm font-medium text-emerald-800">
                          {selectedContext}
                        </p>
                      )}
                      {!studentId && report.data.totals && (
                        <div
                          className="attendance-report-totals flex flex-wrap gap-2"
                          aria-label="Filtered attendance totals"
                        >
                          {(
                            [
                              [
                                "Students",
                                kind === "daily"
                                  ? new Set(report.data.data.map((row) => row.studentId)).size
                                  : report.data.totals.students,
                              ],
                              ["Present", cardStatusTotal("Present")],
                              ["Absent", cardStatusTotal("Absent")],
                              ["Late", cardStatusTotal("Late")],
                              ["Permission", cardStatusTotal("Permission")],
                              ...(kind === "daily"
                                ? [["Free (F)", cardStatusTotal("Free")] as const]
                                : []),
                            ] as const
                          ).map(([label, total]) => {
                            const Icon = summaryIcons[label];
                            return (
                              <span
                                key={label}
                                data-attendance-status={label}
                                className="attendance-report-counter rounded-lg border bg-white px-3 py-2 text-xs text-slate-600"
                              >
                                {!studentId && (
                                  <span className="attendance-counter-icon" aria-hidden="true">
                                    <Icon />
                                  </span>
                                )}
                                <span
                                  className={!studentId ? "attendance-counter-content" : "contents"}
                                >
                                  <span>
                                    {label === "Students" && !studentId ? "Total Students" : label}
                                  </span>{" "}
                                  <strong className="ml-1 text-slate-900">{total}</strong>
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      )}
                      <h2 className="attendance-print-only text-base font-semibold text-slate-800">
                        {kind === "daily" ? "Daily Class Attendance" : "Subject Lesson Attendance"}{" "}
                        · {month}
                      </h2>
                      <p className="attendance-print-only text-xs text-muted-foreground">
                        Academic year:{" "}
                        {years.data?.data.find((y) => String(y.id) === yearId)?.name ?? yearId}
                        {studentId ? ` · Student ID: ${studentId}` : ""}
                        {Object.entries(filterParams)
                          .filter(([, v]) => v)
                          .map(
                            ([name, value]) =>
                              ` · ${name.replace("Id", "")}: ${options(name as keyof typeof emptyFilters).find(([id]) => id === value)?.[1] ?? value}`,
                          )
                          .join("")}
                      </p>
                      {studentId ? (
                        <StudentAttendanceOverview report={report.data} month={month} kind={kind} />
                      ) : (
                        <AttendanceReportRegister
                          key={`${kind}:${query}`}
                          kind={kind}
                          report={report.data}
                          compactLayout={!studentId}
                          scopes={scopes.data?.data ?? []}
                        />
                      )}
                      <details className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                        <summary className="cursor-pointer text-sm font-medium text-slate-600">
                          More report details
                          {report.data.followUp.length
                            ? ` · ${report.data.followUp.length} follow-up cases`
                            : ""}
                        </summary>
                        <div className="mt-4 space-y-4">
                          <details className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                            <summary className="cursor-pointer font-medium">
                              How attendance is calculated
                            </summary>
                            <p className="mt-2 leading-6">
                              {attendanceFormula}. Not taken is excluded. A dash means no statuses
                              were recorded. Expected coverage is Unavailable until a complete
                              school calendar and timetable are supplied.
                            </p>
                          </details>
                          <details className="rounded-xl border border-slate-200 bg-white p-4">
                            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
                              Lesson follow-up · {report.data.followUp.length} cases to review
                            </summary>
                            <div className="mt-3">
                              <MonthlyFollowUp report={report.data} />
                            </div>
                          </details>
                          <RecordedAttendanceDetails
                            kind={kind}
                            report={report.data}
                            scopes={scopes.data?.data ?? []}
                          />
                        </div>
                      </details>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function AttendanceReportRegister({
  kind,
  report,
  compactLayout = false,
  scopes = [],
}: {
  kind: AttendanceKind;
  report: MonthlyAttendanceReport;
  compactLayout?: boolean;
  scopes?: AttendanceScope[];
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AttendanceRecordFilter>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showAllColumns, setShowAllColumns] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reviewRow, setReviewRow] = useState<MonthlyAttendanceRow | null>(null);
  const filtered = report.data
    .filter((r) => matchesAttendanceRecordStatus(r, statusFilter))
    .filter((r) =>
      `${r.fullName} ${r.admissionNo} ${r.className ?? ""} ${r.subjectName ?? ""}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="attendance-screen-only flex flex-wrap items-center justify-between gap-3 border-b bg-white p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Student Attendance Records</h3>
          <p className="mt-1 text-xs text-slate-500">
            {filtered.length} of {report.data.length} student{" "}
            {kind === "daily" ? "class" : "subject"} records ·{" "}
            {report.data.some((r) => r.recorded > 0)
              ? "Monthly attendance summary"
              : "Ready for the first attendance session"}
            {compactLayout && selected.size > 0 ? ` · ${selected.size} selected for review` : ""}
          </p>
        </div>
        <div
          className={
            compactLayout
              ? "attendance-register-tools flex flex-wrap items-center gap-3"
              : "contents"
          }
        >
          <select
            className="h-9 max-w-full rounded-lg border border-input bg-white px-3 text-xs"
            aria-label="Filter attendance records by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AttendanceRecordFilter);
              setPage(1);
              setSelected(new Set());
            }}
          >
            <option value="">All statuses</option>
            {(kind === "daily" ? dailyAttendanceStatuses : lessonAttendanceStatuses).map(
              (status) => (
                <option key={status} value={status}>
                  {attendanceStatusLabel(status)}
                </option>
              ),
            )}
            <option value="NotTaken">Not Taken</option>
          </select>
          {compactLayout && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Show all attendance columns"
              aria-pressed={showAllColumns}
              title={showAllColumns ? "Hide additional columns" : "Show additional columns"}
              onClick={() => setShowAllColumns((value) => !value)}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              className="pl-9"
              aria-label="Search attendance register"
              placeholder="Search student, ID or class…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>
      <div className="attendance-screen-only">
        {!filtered.length && (
          <p role="status" className="border-b px-4 py-3 text-sm text-slate-500">
            No students match the selected status and search.
          </p>
        )}
        {!compactLayout && (
          <label className="flex cursor-pointer items-center gap-2 border-b px-4 py-2 text-xs text-slate-500">
            <input
              type="checkbox"
              checked={showAllColumns}
              onChange={(e) => setShowAllColumns(e.target.checked)}
              className="accent-emerald-600"
            />
            Show all attendance columns
          </label>
        )}
        {compactLayout ? (
          <AttendanceRecordsTable
            kind={kind}
            report={{ ...report, data: visible }}
            scopes={scopes}
            rowOffset={(currentPage - 1) * pageSize}
            expanded={showAllColumns}
            selected={selected}
            onToggleRow={(key) =>
              setSelected((previous) => {
                const next = new Set(previous);
                if (next.has(key)) next.delete(key);
                else next.add(key);
                return next;
              })
            }
            onTogglePage={() =>
              setSelected((previous) => {
                const next = new Set(previous);
                const all =
                  visible.length > 0 && visible.every((row) => next.has(attendanceRowKey(row)));
                for (const row of visible) {
                  if (all) next.delete(attendanceRowKey(row));
                  else next.add(attendanceRowKey(row));
                }
                return next;
              })
            }
            onViewHistory={setReviewRow}
          />
        ) : (
          <MonthlySummaryTable
            kind={kind}
            report={{ ...report, data: visible }}
            compact={!showAllColumns}
          />
        )}
        <DataTablePagination
          page={currentPage}
          pageSize={pageSize}
          total={filtered.length}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
        />
      </div>
      <div className="attendance-print-only">
        <MonthlySummaryTable kind={kind} report={report} />
      </div>
      <Dialog
        open={!!reviewRow}
        onOpenChange={(open) => {
          if (!open) setReviewRow(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{reviewRow?.fullName} · Attendance history</DialogTitle>
            <DialogDescription>
              {reviewRow?.admissionNo} · Recorded attendance for the selected report filters. Read
              only.
            </DialogDescription>
          </DialogHeader>
          {reviewRow && (
            <RecordedAttendanceDetails
              kind={kind}
              report={{
                ...report,
                data: [reviewRow],
                details: report.details.filter((record) =>
                  belongsToSummary(record, reviewRow, kind),
                ),
              }}
              scopes={scopes}
              initialOpen
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function MonthlySummaryTable({
  kind,
  report,
  compact = false,
}: {
  kind: AttendanceKind;
  report: MonthlyAttendanceReport;
  compact?: boolean;
}) {
  const headings = compact
    ? [
        "Student",
        "Class / term",
        ...(kind === "lesson" ? ["Subject"] : []),
        ...(kind === "daily" ? ["Free (F)"] : []),
        "Present",
        "Absent",
        "Attendance %",
      ]
    : [
        "Student",
        "Class / term",
        ...(kind === "lesson" ? ["Subject", "Recorded lessons"] : []),
        ...(kind === "daily" ? ["Free (F)"] : []),
        kind === "daily" ? "Present sessions" : "Present",
        kind === "daily" ? "Absent sessions" : "Absent",
        kind === "daily" ? "Late sessions" : "Late",
        kind === "daily" ? "Permission sessions" : "Permission",
        kind === "daily" ? "Not taken sessions" : "Not taken lessons",
        "Attendance percentage",
        ...(kind === "daily" ? ["Unique absent dates"] : []),
      ];
  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${compact ? "min-w-[650px]" : "min-w-[1000px]"} text-left text-sm`}>
        <caption className="sr-only">Monthly {kind} attendance summary</caption>
        <thead>
          <tr>
            {headings.map((h) => (
              <th scope="col" key={h} className="border-b p-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.data.map((r, index) => (
            <tr key={`${r.studentId}:${r.classId}:${r.termId}:${r.subjectId ?? index}`}>
              <th scope="row" className="attendance-student-cell border-b p-2 font-medium">
                <span className="attendance-student-avatar" aria-hidden="true">
                  {r.fullName
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                </span>
                <span className="inline-block align-middle">
                  {r.fullName}
                  <span className="block text-xs text-muted-foreground">{r.admissionNo}</span>
                </span>
              </th>
              <td className="border-b p-2">
                {r.className ?? r.classId} / {r.termName ?? r.termId ?? "Historical"}
              </td>
              {kind === "lesson" && (
                <>
                  <td className="border-b p-2">
                    {r.subjectName ?? r.subjectId ?? "Unclassified historical"}
                  </td>
                  {!compact && <td className="border-b p-2">{r.recorded}</td>}
                </>
              )}
              {kind === "daily" && <td className="border-b p-2 text-violet-700">{r.Free ?? 0}</td>}
              {[
                r.Present,
                r.Absent,
                r.Late,
                r.Permission,
                attendanceCoverage(r),
                attendancePercentage(r.percentage),
              ].map(
                (v, i) =>
                  (!compact || [0, 1, 5].includes(i)) && (
                    <td
                      key={i}
                      className={`attendance-number attendance-number-${i} border-b p-2 ${v === "Unavailable" || v === "—" ? "attendance-muted-value" : ""}`}
                    >
                      {i === 5 && v !== "—" ? (
                        <span className="attendance-percentage-badge">{v}</span>
                      ) : (
                        v
                      )}
                    </td>
                  ),
              )}
              {kind === "daily" && !compact && (
                <td className="border-b p-2">
                  <span>{r.uniqueAbsentDates.length}</span>
                  {r.uniqueAbsentDates.length > 0 && (
                    <small className="block">{r.uniqueAbsentDates.join(", ")}</small>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!report.data.length && (
        <p className="p-4 text-sm">No students or records in this permitted scope.</p>
      )}
    </div>
  );
}
export function MonthlyFollowUp({ report }: { report: MonthlyAttendanceReport }) {
  const name = (id: number) =>
    report.data.find((r) => r.studentId === id)?.fullName ?? `Student ${id}`;
  return (
    <section
      className={`attendance-follow-up space-y-3 rounded-xl border p-5 ${report.followUp.length ? "border-amber-200 bg-amber-50/40" : "border-emerald-100 bg-emerald-50/30"}`}
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        {report.followUp.length ? (
          <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        )}
        Monthly lesson follow-up
      </h3>
      <p className="text-xs leading-6 text-slate-600">
        {report.review.length} recorded lesson absences match a daily Present session. These are
        missed lessons, not daily absences. Missing attendance is never a confirmed absence.
      </p>
      {!report.followUp.length && (
        <p className="text-sm text-muted-foreground">
          No repeated missed lessons during recorded daily Present sessions.
        </p>
      )}
      {report.followUp.map((r) => (
        <p key={`${r.studentId}:${r.subjectId}`} className="rounded-md border p-3 text-sm">
          <strong>
            {r.fullName ?? name(r.studentId)} · {r.subjectName ?? `Subject ${r.subjectId}`}
          </strong>
          : {r.missedLessonsWhileDailyPresent} missed lessons while recorded Present at school.{" "}
          {r.message}
        </p>
      ))}
      {report.review.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            View recorded differences
          </summary>
          <ul className="mt-2 space-y-2 text-sm">
            {report.review.map((r) => (
              <li key={r.id}>
                {name(r.studentId)} · {r.attendanceDate.slice(0, 10)} ·{" "}
                {r.attendanceSession === "BeforeBreak" ? "Before break" : "After break"} ·{" "}
                {report.data.find((s) => s.subjectId === r.subjectId)?.subjectName ??
                  `Subject ${r.subjectId}`}{" "}
                · Period {r.lessonId ?? "legacy"}: daily Present, lesson Absent.
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
function RecordedAttendanceDetails({
  kind,
  report,
  scopes,
  initialOpen = false,
}: {
  kind: AttendanceKind;
  report: MonthlyAttendanceReport;
  scopes: AttendanceScope[];
  initialOpen?: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState("");
  const statusId = useId();
  const records = report.details.filter(
    (record) => !statusFilter || record.status === statusFilter,
  );
  return (
    <details
      className="rounded-xl border border-slate-200 bg-white p-4"
      open={initialOpen || undefined}
    >
      <summary className="cursor-pointer text-sm font-semibold text-slate-700">
        Recorded {kind === "daily" ? "sessions" : "lessons"} ({records.length})
      </summary>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="text-xs font-medium" htmlFor={statusId}>
          Status
        </label>
        <select
          id={statusId}
          aria-label="Filter recorded attendance details by status"
          className="h-9 max-w-full rounded-lg border bg-white px-3 text-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {(kind === "daily" ? dailyAttendanceStatuses : lessonAttendanceStatuses).map((status) => (
            <option key={status} value={status}>
              {attendanceStatusLabel(status)}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-sm">
          <caption className="sr-only">Recorded attendance details</caption>
          <thead>
            <tr>
              {[
                "Student",
                "Class / term",
                "Date",
                "Session",
                ...(kind === "lesson" ? ["Subject", "Period"] : []),
                "Status",
                "Remarks",
                "Audit history",
              ].map((h) => (
                <th scope="col" key={h} className="border-b p-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr
                key={r.id}
                className={
                  kind === "daily" &&
                  isInternshipVisit(
                    report.data.find(
                      (row) => row.studentId === r.studentId && row.classId === r.classId,
                    ) ??
                      scopes.find((scope) => scope.classId === r.classId) ??
                      {},
                    r.attendanceDate,
                  )
                    ? "bg-sky-50"
                    : undefined
                }
              >
                <td className="border-b p-2">
                  {report.data.find((s) => s.studentId === r.studentId)?.fullName ?? r.studentId}
                </td>
                <td className="border-b p-2">
                  {report.data.find((s) => s.classId === r.classId)?.className ?? r.classId} /{" "}
                  {report.data.find((s) => s.termId === r.termId)?.termName ??
                    r.termId ??
                    "Historical"}
                </td>
                <td className="border-b p-2">{r.attendanceDate.slice(0, 10)}</td>
                <td className="border-b p-2">
                  {r.attendanceSession === "BeforeBreak" ? "Before break" : "After break"}
                </td>
                {kind === "lesson" && (
                  <>
                    <td className="border-b p-2">
                      {report.data.find((s) => s.subjectId === r.subjectId)?.subjectName ??
                        scopes.find((s) => s.subjectId === r.subjectId)?.subjectName ??
                        r.subjectId ??
                        "Unclassified historical"}
                    </td>
                    <td className="border-b p-2">{r.lessonId ?? "legacy"}</td>
                  </>
                )}
                <td className="border-b p-2">
                  <AttendanceStatusBadge status={r.status} />
                  {kind === "daily" &&
                    isInternshipVisit(
                      report.data.find(
                        (row) => row.studentId === r.studentId && row.classId === r.classId,
                      ) ??
                        scopes.find((scope) => scope.classId === r.classId) ??
                        {},
                      r.attendanceDate,
                    ) && (
                      <span className="ml-2 inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                        Internship Visit
                      </span>
                    )}
                </td>
                <td className="border-b p-2">{r.remarks || "—"}</td>
                <td className="border-b p-2">
                  <AttendanceAuditView kind={kind} id={r.id} label={`record ${r.id}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!records.length && <p>No recorded attendance for this selection.</p>}
      </div>
    </details>
  );
}
