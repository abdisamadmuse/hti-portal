import type { Attendance } from "@/lib/types";

export function attendanceTotals(records: Attendance[]) {
  const totals = { present: 0, absent: 0, late: 0, permission: 0, total: records.length, rate: 0 };
  for (const record of records) {
    if (record.status === "Present") totals.present++;
    if (record.status === "Absent") totals.absent++;
    if (record.status === "Late") totals.late++;
    if (record.status === "Permission") totals.permission++;
  }
  totals.rate = totals.total ? totals.present / totals.total * 100 : 0;
  return totals;
}

export function attendanceMonths(records: Attendance[]) {
  const groups = new Map<string, Attendance[]>();
  for (const record of records) {
    const month = record.attendanceDate.slice(0, 7);
    const group = groups.get(month) ?? [];
    group.push(record);
    groups.set(month, group);
  }
  return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([key, rows]) => ({
    key,
    records: [...rows].sort((a, b) => a.attendanceDate.localeCompare(b.attendanceDate)),
    ...attendanceTotals(rows),
  }));
}

export function attendanceMonthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}
