import type { MonthlyAttendanceReport } from "./attendance-v2-api";

/** Cards count a student once per date and status, across both break sessions. */
export function dailyAttendanceCardTotals(
  report: MonthlyAttendanceReport,
  filters: { month: string; date: string; session: string },
) {
  const totals = { Present: 0, Absent: 0, Late: 0, Permission: 0, Free: 0 };
  // Summary counts alone cannot reveal whether both sessions share a status.
  if (report.details.length < report.data.reduce((sum, row) => sum + row.recorded, 0))
    return null;

  const latest = new Map<string, MonthlyAttendanceReport["details"][number]>();
  for (const record of report.details) {
    const date = record.attendanceDate.slice(0, 10);
    if (!date.startsWith(`${filters.month}-`)) continue;
    if (filters.date && date !== filters.date) continue;
    if (filters.session && record.attendanceSession !== filters.session) continue;
    const key = `${record.studentId}:${date}:${record.attendanceSession}`;
    const previous = latest.get(key);
    if (
      !previous ||
      record.revision > previous.revision ||
      (record.revision === previous.revision && record.updatedAt > previous.updatedAt) ||
      (record.revision === previous.revision && record.updatedAt === previous.updatedAt && record.id > previous.id)
    ) latest.set(key, record);
  }
  const seen = new Set<string>();
  for (const record of latest.values()) {
    if (!Object.hasOwn(totals, record.status)) continue;
    const key = `${record.studentId}:${record.attendanceDate.slice(0, 10)}:${record.status}`;
    if (seen.has(key)) continue;
    seen.add(key);
    totals[record.status]++;
  }
  return totals;
}
