import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download } from "lucide-react";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getAttendanceScopes, getAttendanceSections, schoolToday } from "@/lib/attendance-v2-api";
import {
  getDepartmentAbsenceReport,
  downloadDepartmentAbsenceReport,
  type AbsenceFilters,
} from "@/lib/department-absence-api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

function yesterday() {
  const day = new Date(schoolToday() + "T12:00:00Z");
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
const display = (value: string | number | null | undefined) =>
  value == null ? "Not recorded" : String(value);
const sessionLabel = (value: string) =>
  value === "BeforeBreak" ? "Before break" : value === "AfterBreak" ? "After break" : value;

export function DepartmentAbsenceReportView({ onBack }: { onBack: () => void }) {
  const years = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const [year, setYear] = useState("");
  const academicYearId =
    year ||
    String(years.data?.data.find((item) => item.isActive)?.id ?? years.data?.data[0]?.id ?? "");
  const [filters, setFilters] = useState({
    date: yesterday(),
    departmentId: "",
    classId: "",
    classSectionId: "",
    termId: "",
  });
  const params: AbsenceFilters = { academicYearId, ...filters };
  const scopes = useQuery({
    queryKey: ["absence-report-scopes", academicYearId],
    queryFn: ({ signal }) => getAttendanceScopes("daily", academicYearId, true, signal),
    enabled: !!academicYearId,
  });
  const sections = useQuery({
    queryKey: ["absence-report-sections", academicYearId, filters.classId],
    queryFn: ({ signal }) =>
      getAttendanceSections("daily", academicYearId, filters.classId, signal),
    enabled: !!academicYearId && !!filters.classId,
  });
  const valid = !!academicYearId && /^\d{4}-\d{2}-\d{2}$/.test(filters.date);
  const report = useQuery({
    queryKey: ["department-absence-report", params],
    queryFn: ({ signal }) => getDepartmentAbsenceReport(params, signal),
    enabled: valid,
    placeholderData: undefined,
  });
  const [includePdfHistory, setIncludePdfHistory] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const scopeRows = scopes.data?.data ?? [];
  const options = (
    key: "departmentId" | "classId" | "termId",
    name: "departmentName" | "className" | "termName",
  ) => [
    ...new Map(
      scopeRows
        .filter(
          (row) =>
            key !== "classId" ||
            !filters.departmentId ||
            String(row.departmentId) === filters.departmentId,
        )
        .filter((row) => row[key] != null)
        .map((row) => [String(row[key]), row[name] || String(row[key])]),
    ).entries(),
  ];
  const change = (key: keyof typeof filters, value: string) => {
    setDownloadError("");
    setFilters((old) => ({
      ...old,
      [key]: value,
      ...(key === "departmentId" ? { classId: "", classSectionId: "" } : {}),
      ...(key === "classId" ? { classSectionId: "" } : {}),
    }));
  };
  async function download(format: "pdf" | "xlsx") {
    setDownloading(true);
    setDownloadError("");
    try {
      if (format === "pdf") {
        if (!report.data || report.isFetching || report.isError) return;
        const { saveDepartmentAbsencePdf } = await import("@/lib/department-absence-pdf");
        await saveDepartmentAbsencePdf(report.data, includePdfHistory);
        return;
      }
      const { blob } = await downloadDepartmentAbsenceReport(params, format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "department-absence-" + params.date + "." + format;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "Download failed");
    } finally {
      setDownloading(false);
    }
  }
  const data = report.data;
  const selectionControl = (
    label: string,
    key: "departmentId" | "classId" | "termId",
    choices: [string, string][],
    empty: string,
  ) => (
    <label className="min-w-0 text-xs text-slate-600">
      {label}
      <select
        aria-label={label}
        className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"
        value={filters[key]}
        disabled={downloading || scopes.isPending || scopes.isError}
        onChange={(e) => change(key, e.target.value)}
      >
        <option value="">{empty}</option>
        {choices.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="department-absence-report space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            size="icon"
            variant="outline"
            aria-label="Back to attendance records"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-xl font-semibold">Department Absence Report</h2>
            <p className="text-xs text-muted-foreground">
              Daily absences and monthly history by department
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="mr-2 flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={includePdfHistory}
              disabled={downloading}
              onChange={(event) => setIncludePdfHistory(event.target.checked)}
            />
            Include detailed history in PDF
          </label>
          {(["pdf", "xlsx"] as const).map((format) => (
            <Button
              key={format}
              variant="outline"
              disabled={!valid || !data || report.isFetching || report.isError || downloading}
              onClick={() => void download(format)}
            >
              <Download className="mr-2 h-4 w-4" />
              {format === "pdf" ? "Download PDF" : "Export Excel"}
            </Button>
          ))}
        </div>
      </div>
      <Card>
        <CardContent className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-xs text-slate-600">
            Academic year (required)
            <select
              aria-label="Absence report academic year"
              required
              className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"
              value={academicYearId}
              disabled={downloading || years.isPending}
              onChange={(e) => {
                setYear(e.target.value);
                setFilters((old) => ({
                  ...old,
                  departmentId: "",
                  classId: "",
                  classSectionId: "",
                  termId: "",
                }));
                setDownloadError("");
              }}
            >
              <option value="">Select academic year</option>
              {years.data?.data.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-600">
            Selected date (required)
            <input
              aria-label="Absence report date"
              type="date"
              required
              value={filters.date}
              disabled={downloading}
              onChange={(e) => change("date", e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border px-2 text-sm"
            />
          </label>
          {selectionControl(
            "Department",
            "departmentId",
            options("departmentId", "departmentName"),
            "All permitted departments",
          )}
          {selectionControl("Class", "classId", options("classId", "className"), "All classes")}
          <label className="text-xs text-slate-600">
            Section
            <select
              aria-label="Absence report section"
              value={filters.classSectionId}
              disabled={!filters.classId || sections.isPending || sections.isError || downloading}
              onChange={(e) => change("classSectionId", e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-sm"
            >
              <option value="">All sections</option>
              {sections.data?.data.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {selectionControl("Term", "termId", options("termId", "termName"), "All terms")}
        </CardContent>
      </Card>
      <p className="text-xs text-slate-600">
        One missed session = 0.5 day; both sessions = 1 day. Monthly history ends on the selected
        date.
      </p>
      {downloadError && (
        <p role="alert" className="text-sm text-destructive">
          {downloadError}
        </p>
      )}
      {[
        { query: years, label: "academic years" },
        { query: scopes, label: "permitted filters" },
        { query: sections, label: "sections" },
      ].map(({ query, label }) =>
        query.isError ? (
          <div key={label} role="alert" className="text-sm text-destructive">
            Could not load {label}: {query.error.message}{" "}
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              Retry
            </Button>
          </div>
        ) : null,
      )}
      {years.isSuccess && !years.data.data.length && <p>No academic years available.</p>}
      {!valid && (
        <p role="status" className="text-sm text-muted-foreground">
          Select an academic year and date to view the report.
        </p>
      )}
      {valid && report.isFetching && (
        <p role="status" className="p-6 text-sm text-muted-foreground">
          Loading department absence report…
        </p>
      )}
      {valid && report.isError && (
        <Card>
          <CardContent role="alert" className="p-5">
            <p className="text-sm text-destructive">{report.error.message}</p>
            <Button className="mt-3" variant="outline" onClick={() => void report.refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}
      {valid && !report.isFetching && !report.isError && data && (
        <>
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Students", data.totals.students],
              ["Full-day absences", data.totals.fullDay],
              ["Half-day absences", data.totals.halfDay],
            ].map(([label, value]) => (
              <Card key={label}>
                <CardContent className="px-4 py-3">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Selected date: {data.selectedDate} · Monthly history: {data.historyStart} –{" "}
            {data.historyEnd}
            {data.formula && <span className="block mt-1">{data.formula}</span>}
          </p>
          {!data.departments.some((department) => department.students.length) && (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                No absent students found for the selected filters.
              </CardContent>
            </Card>
          )}
          {data.departments.map((department) => (
            <Card key={department.departmentId} className="overflow-hidden">
              <div className="border-b bg-slate-50 px-4 py-3">
                <h3 className="text-sm font-semibold">{department.departmentName}</h3>
              </div>
              {!department.students.length ? (
                <p className="p-4 text-sm text-muted-foreground">
                  No absent students in this department.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">
                      {department.departmentName} absence report
                    </caption>
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        {[
                          "Student ID",
                          "Name",
                          "Class",
                          "Before break",
                          "After break",
                          "Selected-date absent days",
                          "Monthly absent days",
                        ].map((label) => (
                          <th key={label} scope="col" className="px-4 py-3 font-medium">
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {department.students.map((student) => (
                        <tr key={student.studentId} className="align-top">
                          <td className="px-4 py-3">{student.admissionNo || student.studentId}</td>
                          <td className="min-w-64 px-4 py-3">
                            <span className="font-medium">{student.fullName}</span>
                            <details className="mt-2 text-xs">
                              <summary className="cursor-pointer text-emerald-700">
                                Monthly history ({student.absentDatesCount} dates)
                              </summary>
                              {!student.history.length ? (
                                <p className="mt-2 text-muted-foreground">
                                  No monthly absences recorded.
                                </p>
                              ) : (
                                <ul className="mt-2 space-y-2">
                                  {student.history.map((entry) => (
                                    <li key={entry.date} className="rounded-lg bg-slate-50 p-2">
                                      <span className="font-medium">{entry.date}</span>
                                      <span className="block text-slate-600">
                                        {entry.sessions.map(sessionLabel).join(", ")} ·{" "}
                                        {display(entry.absentDays)} day(s)
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </details>
                          </td>
                          <td className="px-4 py-3">{student.className}</td>
                          <td className="px-4 py-3">{display(student.beforeBreak)}</td>
                          <td className="px-4 py-3">{display(student.afterBreak)}</td>
                          <td className="px-4 py-3 tabular-nums">
                            {display(student.selectedDateAbsentDays)}
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums">
                            {display(student.monthlyAbsentDays)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </>
      )}
    </div>
  );
}
