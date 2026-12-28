import type { Attendance, AttendanceSession, Department, Program, Student } from "./types";

export const DASHBOARD_TIME_ZONE = "Africa/Nairobi";
export const SCHOOL_WEEKDAYS = ["Axad", "Isniin", "Talaado", "Arbaco", "Khamiis", "Jimce", "Sabti"];
export const entityId = (value: number | { id: number } | null | undefined) =>
  typeof value === "number" ? value : value?.id;

export function localSchoolDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: DASHBOARD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function schoolDay(date: string) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return { name: SCHOOL_WEEKDAYS[weekday], working: weekday !== 4 && weekday !== 5 };
}

type DashboardStudent = Student & {
  graduationYear?: number | string | null;
  graduationDate?: string | null;
};
export type ProgramCounts = { vocational: number; secondary: number; other: number; total: number };
export type BreakdownRow = ProgramCounts & { name: string };
const emptyCounts = (): ProgramCounts => ({ vocational: 0, secondary: 0, other: 0, total: 0 });
export function officialGraduationYear(student: DashboardStudent) {
  if (student.status !== "Graduated") return undefined;
  const raw = student.graduationYear;
  if (raw != null && /^\d{4}$/.test(String(raw))) {
    const year = Number(raw);
    if (year >= 1900 && year <= 9999) return year;
  }
  if (student.graduationDate && /^\d{4}-\d{2}-\d{2}/.test(student.graduationDate)) {
    const date = new Date(student.graduationDate);
    if (Number.isFinite(date.getTime())) return date.getUTCFullYear();
  }
  return undefined;
}

export function summarizeStudents(
  records: DashboardStudent[],
  programs: Program[],
  departments: Department[],
) {
  const students = [...new Map(records.map((student) => [student.id, student])).values()];
  const programNames = new Map(programs.map((program) => [program.id, program.name]));
  const category = (student: Student): keyof Omit<ProgramCounts, "total"> => {
    const name =
      typeof student.programId === "object" && student.programId
        ? student.programId.name
        : programNames.get(student.programId);
    const normalized = name?.trim().toLowerCase();
    return normalized === "vocational"
      ? "vocational"
      : normalized === "secondary"
        ? "secondary"
        : "other";
  };
  const enrolled = students.filter((student) => student.status === "Active" && student.isActive);
  const totals = emptyCounts();
  const gender = { vocational: { male: 0, female: 0 }, secondary: { male: 0, female: 0 } };
  const departmentRows = new Map<number | undefined, BreakdownRow>(
    departments.map((department) => [department.id, { name: department.name, ...emptyCounts() }]),
  );
  for (const student of enrolled) {
    const key = category(student);
    totals[key]++;
    totals.total++;
    if (key !== "other") {
      if (student.gender === "Male") gender[key].male++;
      if (student.gender === "Female") gender[key].female++;
    }
    const id = entityId(student.departmentId);
    let row = departmentRows.get(id);
    if (!row) {
      row = {
        name:
          typeof student.departmentId === "object" && student.departmentId
            ? student.departmentId.name
            : id == null
              ? "Unassigned"
              : `Department #${id}`,
        ...emptyCounts(),
      };
      departmentRows.set(id, row);
    }
    row[key]++;
    row.total++;
  }
  let undatedGraduates = 0;
  const graduations = new Map<number, BreakdownRow>();
  for (const student of students.filter((student) => student.status === "Graduated")) {
    const year = officialGraduationYear(student);
    if (year === undefined) {
      undatedGraduates++;
      continue;
    }
    const row = graduations.get(year) ?? { name: String(year), ...emptyCounts() };
    row[category(student)]++;
    row.total++;
    graduations.set(year, row);
  }
  return {
    totals,
    gender,
    departments: [...departmentRows.values()],
    enrolledIds: new Set(enrolled.map((student) => student.id)),
    graduations: [...graduations.entries()].sort(([a], [b]) => a - b).map(([, row]) => row),
    undatedGraduates,
  };
}

// One status per student in the selected session. Subject marks use the latest saved mark.
// Present / all recorded students matches the existing attendance-rate calculation.
export function summarizeAttendance(
  records: Attendance[],
  date: string,
  session: AttendanceSession,
  enrolledIds: Set<number>,
) {
  const latest = new Map<number, Attendance>();
  for (const record of records) {
    const id = entityId(record.studentId);
    if (
      id == null ||
      !enrolledIds.has(id) ||
      record.attendanceDate.slice(0, 10) !== date ||
      record.attendanceSession !== session
    )
      continue;
    const previous = latest.get(id);
    const time = Date.parse(record.updatedAt || record.createdAt) || 0;
    const previousTime = previous ? Date.parse(previous.updatedAt || previous.createdAt) || 0 : -1;
    if (!previous || time > previousTime || (time === previousTime && record.id > previous.id))
      latest.set(id, record);
  }
  const counts = { Present: 0, Late: 0, Absent: 0, Permission: 0 };
  for (const record of latest.values()) if (record.status in counts) counts[record.status as keyof typeof counts]++;
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return {
    counts,
    total,
    rate: total ? (counts.Present / total) * 100 : 0,
    unrecorded: Math.max(0, enrolledIds.size - total),
  };
}

export async function collectPages<T extends { id: number }>(
  fetchPage: (page: number) => Promise<{ data: T[]; total?: number; totalPages?: number }>,
) {
  const rows = new Map<number, T>();
  for (let page = 1; ; page++) {
    const response = await fetchPage(page);
    if (!response.data.length) {
      if (response.total != null && rows.size < response.total)
        throw new Error("The server returned an incomplete set of records. Please refresh.");
      return [...rows.values()];
    }
    const previousSize = rows.size;
    response.data.forEach((record) => rows.set(record.id, record));
    if (rows.size === previousSize)
      throw new Error("The server did not return the next page of records. Please refresh.");
    if (response.total != null && rows.size >= response.total) return [...rows.values()];
    if (response.totalPages != null && page >= response.totalPages) {
      if (response.total != null && rows.size < response.total)
        throw new Error("The server returned an incomplete set of records. Please refresh.");
      return [...rows.values()];
    }
  }
}
