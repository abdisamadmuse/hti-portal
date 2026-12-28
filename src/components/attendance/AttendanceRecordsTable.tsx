import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  attendanceCoverage,
  attendancePercentage,
  type AttendanceKind,
  type AttendanceScope,
  type MonthlyAttendanceReport,
  type MonthlyAttendanceRow,
  type AttendanceRecordV2,
} from "@/lib/attendance-v2-api";

export const attendanceRowKey = (row: MonthlyAttendanceRow) =>
  `${row.studentId}:${row.classId}:${row.termId}:${row.subjectId ?? "daily"}`;
export const belongsToSummary = (
  record: AttendanceRecordV2,
  row: MonthlyAttendanceRow,
  kind: AttendanceKind,
) =>
  record.studentId === row.studentId &&
  record.classId === row.classId &&
  record.termId === row.termId &&
  (kind === "daily" || record.subjectId === row.subjectId);

export function AttendanceRecordsTable({
  kind,
  report,
  scopes,
  rowOffset,
  expanded,
  selected,
  onToggleRow,
  onTogglePage,
  onViewHistory,
}: {
  kind: AttendanceKind;
  report: MonthlyAttendanceReport;
  scopes: AttendanceScope[];
  rowOffset: number;
  expanded: boolean;
  selected: Set<string>;
  onToggleRow: (key: string) => void;
  onTogglePage: () => void;
  onViewHistory: (row: MonthlyAttendanceRow) => void;
}) {
  const allSelected =
    report.data.length > 0 && report.data.every((row) => selected.has(attendanceRowKey(row)));
  const someSelected = report.data.some((row) => selected.has(attendanceRowKey(row)));
  const headings = [
    "#",
    "Student Name",
    "Student ID",
    "Department",
    "Class / Section",
    ...(kind === "lesson" ? ["Subject"] : []),
    ...(expanded && kind === "lesson" ? ["Recorded lessons"] : []),
    "Present",
    "Absent",
    "Late",
    "Permission",
    ...(kind === "daily" ? ["Free (F)"] : []),
    ...(expanded ? ["Not Taken"] : []),
    "Attendance %",
    "Last Attendance",
    ...(expanded && kind === "daily" ? ["Unique absent dates"] : []),
  ];
  return (
    <div
      className="attendance-records-scroll"
      role="region"
      aria-label="Student attendance records"
      tabIndex={0}
    >
      <table className="attendance-records-table">
        <caption className="sr-only">Read-only {kind} attendance records</caption>
        <thead>
          <tr>
            <th scope="col" className="attendance-select-cell">
              <input
                type="checkbox"
                aria-label="Select all visible records for review"
                checked={allSelected}
                disabled={!report.data.length}
                ref={(node) => {
                  if (node) node.indeterminate = someSelected && !allSelected;
                }}
                onChange={onTogglePage}
              />
            </th>
            {headings.map((label) => (
              <th
                scope="col"
                key={label}
                className={
                  label === "Late"
                    ? "attendance-late-heading"
                    : ["Present", "Absent", "Permission"].includes(label)
                      ? `attendance-heading-${label.toLowerCase()}`
                      : undefined
                }
              >
                {label}
              </th>
            ))}
            <th scope="col" className="attendance-row-actions">
              <span className="sr-only">History</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {report.data.map((row, index) => {
            const scope = scopes.find(
              (s) =>
                s.classId === row.classId &&
                (row.departmentId == null || s.departmentId === row.departmentId),
            );
            const department =
              row.departmentName ||
              scope?.departmentName ||
              (row.departmentId != null ? `Department #${row.departmentId}` : "—");
            const section =
              row.sectionName ||
              (report.context?.classId === row.classId ? report.context.sectionName : undefined);
            const dates = report.details
              .filter((r) => belongsToSummary(r, row, kind))
              .map((r) => r.attendanceDate.slice(0, 10))
              .sort();
            const lastDate = dates.at(-1);
            const lastAttendance = lastDate
              ? new Intl.DateTimeFormat("en-GB", {
                  timeZone: "Africa/Nairobi",
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }).format(new Date(`${lastDate}T12:00:00Z`))
              : "—";
            const key = attendanceRowKey(row);
            return (
              <tr key={key} data-selected={selected.has(key) || undefined}>
                <td className="attendance-select-cell">
                  <input
                    type="checkbox"
                    aria-label={`Select ${row.fullName} for review`}
                    checked={selected.has(key)}
                    onChange={() => onToggleRow(key)}
                  />
                </td>
                <td className="attendance-row-number">{rowOffset + index + 1}</td>
                <th scope="row" className="attendance-record-name">
                  <span className="attendance-student-avatar" aria-hidden="true">
                    {row.fullName
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((word) => word[0])
                      .join("")}
                  </span>
                  <span>{row.fullName}</span>
                </th>
                <td className="attendance-record-id">{row.admissionNo || "—"}</td>
                <td className="attendance-record-department">{department}</td>
                <td className="attendance-record-class">
                  {row.className || scope?.className || `Class #${row.classId}`}
                  {section
                    ? ` / ${/^sec(?:tion)?\b/i.test(section) ? section : `Section ${section}`}`
                    : ""}
                </td>
                {kind === "lesson" && (
                  <td>
                    {row.subjectName || scope?.subjectName || row.subjectId || "Unclassified"}
                  </td>
                )}
                {expanded && kind === "lesson" && <td>{row.recorded}</td>}
                <td className="attendance-value-present">{row.Present}</td>
                <td className="attendance-value-absent">{row.Absent}</td>
                <td className="attendance-value-late">{row.Late}</td>
                <td className="attendance-value-permission">{row.Permission}</td>
                {kind === "daily" && <td className="text-violet-700">{row.Free ?? 0}</td>}
                {expanded && <td>{attendanceCoverage(row)}</td>}
                <td>
                  {row.percentage == null ? (
                    "—"
                  ) : (
                    <span className="attendance-percentage-badge">
                      {attendancePercentage(row.percentage)}
                    </span>
                  )}
                </td>
                <td className="attendance-last-date">{lastAttendance}</td>
                {expanded && kind === "daily" && <td>{row.uniqueAbsentDates.length}</td>}
                <td className="attendance-row-actions">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`View attendance history for ${row.fullName}`}
                    title="View attendance history"
                    onClick={() => onViewHistory(row)}
                  >
                    <MoreVertical aria-hidden="true" />
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!report.data.length && (
        <p className="attendance-records-empty">No students or attendance match these filters.</p>
      )}
    </div>
  );
}
