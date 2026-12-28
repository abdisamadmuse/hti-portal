import type { MonthlyAttendanceRow } from "./attendance-v2-api";
import type { AttendanceStatus } from "./types";

export type AttendanceRecordFilter = "" | AttendanceStatus | "NotTaken";

// Monthly rows can contain several statuses; retain all their original backend counts.
export function matchesAttendanceRecordStatus(
  row: MonthlyAttendanceRow,
  status: AttendanceRecordFilter,
) {
  if (!status) return true;
  if (status === "NotTaken")
    return row.coverage === "available" && row.notTaken != null && row.notTaken > 0;
  return (row[status] ?? 0) > 0;
}
