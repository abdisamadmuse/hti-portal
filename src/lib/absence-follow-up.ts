import type { Attendance, Student } from "./types";

export function absenceFollowUps(
  records: Attendance[],
  students: Student[],
  academicYearId: number,
) {
  const absentDates = new Map<number, Set<string>>();
  for (const record of records) {
    const yearId =
      typeof record.academicYearId === "number" ? record.academicYearId : record.academicYearId.id;
    if (record.status !== "Absent" || yearId !== academicYearId) continue;
    const studentId = typeof record.studentId === "number" ? record.studentId : record.studentId.id;
    const dates = absentDates.get(studentId) ?? new Set<string>();
    dates.add(record.attendanceDate.slice(0, 10));
    absentDates.set(studentId, dates);
  }
  return [...new Map(students.map((student) => [student.id, student])).values()]
    .map((student) => ({ student, days: absentDates.get(student.id)?.size ?? 0 }))
    .filter(({ student, days }) => student.isActive && days >= 3)
    .sort((a, b) => b.days - a.days || a.student.fullName.localeCompare(b.student.fullName));
}
