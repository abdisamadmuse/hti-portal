import { entityId } from "./dashboard-summary";
import type { Department, SchoolClass, Student } from "./types";

export function buildEnrollmentReport(
  students: Student[],
  departments: Department[],
  classes: SchoolClass[],
  year: string,
) {
  const reports = new Map<
    number | undefined,
    {
      id: string;
      name: string;
      rows: Map<string, { id: string; name: string; female: number; male: number; total: number }>;
    }
  >();
  const department = (id: number | undefined, name?: string) => {
    if (!reports.has(id))
      reports.set(id, {
        id: String(id ?? "unassigned"),
        name: departments.find((d) => d.id === id)?.name ?? name ?? "Unassigned department",
        rows: new Map(),
      });
    return reports.get(id)!;
  };
  departments.forEach((d) => department(d.id));
  const addClass = (
    id: number | undefined,
    yearId: number | undefined,
    departmentId: number | undefined,
    name: string,
    departmentName?: string,
  ) => {
    const report = department(departmentId, departmentName);
    const key = `${id ?? "unassigned"}:${yearId ?? "unknown"}`;
    if (!report.rows.has(key))
      report.rows.set(key, { id: key, name, female: 0, male: 0, total: 0 });
    return report.rows.get(key)!;
  };
  classes
    .filter((c) => c.isActive && (year === "all" || String(entityId(c.academicYearId)) === year))
    .forEach((c) => addClass(c.id, entityId(c.academicYearId), entityId(c.departmentId), c.name));
  for (const student of new Map(students.map((s) => [s.id, s])).values()) {
    if (
      !student.isActive ||
      student.status !== "Active" ||
      (year !== "all" && String(entityId(student.academicYearId)) !== year)
    )
      continue;
    const classId = entityId(student.classId);
    const schoolClass = classes.find((c) => c.id === classId);
    const name =
      schoolClass?.name ??
      (typeof student.classId === "object" ? student.classId?.name : undefined) ??
      (classId == null ? "Unassigned class" : `Class #${classId}`);
    const departmentName =
      typeof student.departmentId === "object" ? student.departmentId?.name : undefined;
    const row = addClass(
      classId,
      entityId(student.academicYearId),
      entityId(student.departmentId),
      name,
      departmentName,
    );
    row.total++;
    if (student.gender === "Female") row.female++;
    if (student.gender === "Male") row.male++;
  }
  return [...reports.values()]
    .map((report) => ({
      ...report,
      rows: [...report.rows.values()].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
