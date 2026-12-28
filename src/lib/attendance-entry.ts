import type { AttendanceStatus } from "./types";
import type { AttendanceContext, AttendanceKind, AttendanceRosterRow } from "./attendance-v2-api";

export type EditableAttendanceRow = AttendanceRosterRow & {
  status: AttendanceStatus;
  remarks: string;
};
export function canRecordAttendance(role: string, kind: AttendanceKind) {
  return (
    ["SuperAdmin", "Director", "DeputyDirector", "StudentAffairs", "AttendanceTaker"].includes(
      role,
    ) ||
    (role === "Teacher" && kind === "lesson")
  );
}
export function buildAttendanceSubmission(
  context: AttendanceContext,
  rows: EditableAttendanceRow[],
  correctionReason: string,
) {
  if (rows.some((row) => row.status === "Free" && context.assignmentId != null))
    throw new Error("Free is available only for daily attendance.");
  if (rows.some((row) => row.status === "Free" && !row.remarks.trim()))
    throw new Error("Every Free (F) record requires a release reason in remarks.");
  if (rows.some((row) => row.remarks.length > 2000))
    throw new Error("Remarks must be 2,000 characters or fewer.");
  if (new Set(rows.map((row) => row.id)).size !== rows.length)
    throw new Error("Duplicate roster students. Reload before saving.");
  const changed = rows.filter(
    (r) =>
      r.attendance &&
      (r.status !== r.attendance.status || r.remarks !== (r.attendance.remarks ?? "")),
  );
  if (!rows.length) throw new Error("Load a non-empty roster before saving.");
  if (changed.length && !correctionReason.trim())
    throw new Error("Enter a correction reason for changed records.");
  if (changed.some((r) => !Number.isInteger(r.attendance?.revision)))
    throw new Error("A revision is missing. Reload the roster before correcting.");
  const pending = rows.filter((r) => !r.attendance || changed.includes(r));
  if (!pending.length) throw new Error("Attendance is already saved. There are no changes to submit.");
  return {
    ...context,
    correctionReason: correctionReason.trim() || undefined,
    versions: Object.fromEntries(changed.map((r) => [String(r.id), r.attendance!.revision])),
    records: pending.map((r) => ({ studentId: r.id, status: r.status, remarks: r.remarks })),
  };
}

export function attendanceDateError(
  date: string,
  term: { startDate: string; endDate: string } | undefined,
  today: string,
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date)
    return "Select a valid attendance date.";
  if (date > today) return "Future attendance dates are not allowed.";
  if (!term) return "Select a permitted term with available start and end dates.";
  if (date < term.startDate.slice(0, 10) || date > term.endDate.slice(0, 10))
    return "Attendance date must be within the selected term.";
  return "";
}

export function previousSchoolDate(today: string) {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
