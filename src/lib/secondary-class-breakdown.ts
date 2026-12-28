import type { Department, Program, SchoolClass, Student } from "./types";

export type SecondaryClassBreakdown = Record<
  string,
  Array<{ id: string; name: string; total: number }>
>;
const idOf = (value: number | { id: number } | null | undefined) =>
  typeof value === "number" ? value : value?.id;
export function secondaryClassBreakdown(
  students: Student[],
  programs: Program[],
  departments: Department[],
  classes: SchoolClass[],
): SecondaryClassBreakdown {
  const result: SecondaryClassBreakdown = {};
  for (const student of new Map(students.map((s) => [s.id, s])).values()) {
    if (!student.isActive || student.status !== "Active") continue;
    const program =
      typeof student.programId === "object"
        ? student.programId?.name
        : programs.find((p) => p.id === student.programId)?.name;
    if (program?.trim().toLowerCase() !== "secondary") continue;
    const departmentId = idOf(student.departmentId);
    const department =
      departments.find((d) => d.id === departmentId)?.name ??
      (typeof student.departmentId === "object" ? student.departmentId?.name : undefined) ??
      (departmentId == null ? "Unassigned" : `Department #${departmentId}`);
    const classId = idOf(student.classId);
    const name =
      classes.find((c) => c.id === classId)?.name ??
      (typeof student.classId === "object" ? student.classId?.name : undefined) ??
      (classId == null ? "Unassigned class" : `Class #${classId}`);
    const rows = (result[department] ??= []);
    const id = `${classId ?? "unassigned"}:${idOf(student.academicYearId) ?? "unknown"}`;
    const row = rows.find((c) => c.id === id);
    if (row) row.total += 1;
    else rows.push({ id, name, total: 1 });
  }
  for (const rows of Object.values(result))
    rows.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return result;
}
