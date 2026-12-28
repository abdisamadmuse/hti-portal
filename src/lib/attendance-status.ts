import type { AttendanceStatus } from "./types";
import type { MonthlyAttendanceReport } from "./attendance-v2-api";

export const lessonAttendanceStatuses = ["Present", "Absent", "Late", "Permission"] as const;
export const dailyAttendanceStatuses = [...lessonAttendanceStatuses, "Free"] as const;
export const attendanceStatusLabel = (status: string) => (status === "Free" ? "Free (F)" : status);

// Do not manufacture an overall rate when the backend only supplies per-row percentages.
export function reportAttendancePercentage(report: MonthlyAttendanceReport): number | null {
  if (report.totals && "percentage" in report.totals) return report.totals.percentage ?? null;
  return report.data.length === 1 ? report.data[0].percentage : null;
}

export function markDisplayedStudentsFree<T extends { status: AttendanceStatus; remarks: string }>(
  rows: T[],
  reason: string,
): T[] {
  if (!reason.trim()) throw new Error("Enter a release reason before marking students Free (F).");
  if (reason.trim().length > 2000)
    throw new Error("Release reasons must be 2,000 characters or fewer.");
  return rows.map((row) => ({ ...row, status: "Free", remarks: reason.trim() }));
}
