import { getExams } from "@/services/examService";
import { getExamSubjects } from "@/services/examSubjectService";
import { getClassResults } from "@/services/resultService";
import { getDepartmentAnalysis } from "@/services/reportService";
import { id, rows } from "@/lib/exam-api";
import type { DashboardDepartment } from "./dashboard-api";

interface Score {
  department: number;
  exam: number;
  passed: number;
  failed: number;
  sum: number;
  count: number;
  student?: number;
  name?: string;
}
export function summarizeScores(scores: Score[]) {
  const students = new Map<number, { name: string; sum: number; count: number }>();
  const departments = new Map<
    number,
    {
      sum: number;
      count: number;
      passed: number;
      failed: number;
      trend: Map<number, { sum: number; count: number }>;
    }
  >();
  for (const s of scores) {
    const d = departments.get(s.department) ?? {
      sum: 0,
      count: 0,
      passed: 0,
      failed: 0,
      trend: new Map<number, { sum: number; count: number }>(),
    };
    d.sum += s.sum;
    d.count += s.count;
    d.passed += s.passed;
    d.failed += s.failed;
    if (s.count) {
      const point = d.trend.get(s.exam) ?? { sum: 0, count: 0 };
      point.sum += s.sum;
      point.count += s.count;
      d.trend.set(s.exam, point);
      if (s.student && s.name) {
        const person = students.get(s.student) ?? { name: s.name, sum: 0, count: 0 };
        person.sum += s.sum;
        person.count += s.count;
        students.set(s.student, person);
      }
    }
    departments.set(s.department, d);
  }
  return {
    departments,
    top: Array.from(students, ([key, s]) => ({ key, name: s.name, score: s.sum / s.count })).sort(
      (a, b) => b.score - a.score || a.name.localeCompare(b.name),
    ),
  };
}

export async function dashboardPerformance(
  year: number | undefined,
  term: number | undefined,
  departments: DashboardDepartment[],
  individual: boolean,
  signal: AbortSignal,
) {
  const exams = rows(
    await getExams({
      academicYearId: year ? String(year) : undefined,
      termId: term ? String(term) : undefined,
    }),
  )
    .filter(
      (e) =>
        ((e.status === "Published" && e.resultsPublished) ||
          (individual && e.status === "Open" && !!e.publishedClassIds?.length)) &&
        (!year || id(e.academicYearId) === year) &&
        (!term || id(e.termId) === term),
    )
    .sort(
      (a, b) =>
        (a.startDate || a.createdAt || "").localeCompare(b.startDate || b.createdAt || "") ||
        id(a) - id(b),
    );
  const scores: Score[] = [];
  for (const exam of exams) {
    signal.throwIfAborted();
    const examId = id(exam);
    if (individual) {
      const groups = new Map(
        rows(await getExamSubjects(examId))
          .filter(
            (s) =>
              s.isActive &&
              (exam.status === "Published" || exam.publishedClassIds?.includes(id(s.classId))),
          )
          .map((s) => [id(s.classId), id(s.departmentId)]),
      );
      const entries = [...groups];
      for (let i = 0; i < entries.length; i += 4) {
        signal.throwIfAborted();
        const batch = await Promise.all(
          entries.slice(i, i + 4).map(async ([classId, department]) => {
            const response = await getClassResults({ examId, classId });
            return response.data.map((r) => {
              const student =
                r.student ??
                r.Student ??
                (typeof r.studentId === "object" ? r.studentId : undefined);
              return {
                department,
                exam: examId,
                passed: Number(r.overallStatus === "Pass"),
                failed: Number(r.overallStatus === "Fail"),
                sum: Number(r.averagePercentage ?? 0),
                count: Number(r.averagePercentage != null),
                student: id(r.studentId),
                name: student?.fullName ?? r.studentName,
              };
            });
          }),
        );
        scores.push(...batch.flat());
      }
    } else {
      for (const d of departments.filter((d) =>
        d.classes.some((c) => !year || c.academicYearId === year),
      )) {
        signal.throwIfAborted();
        const report = await getDepartmentAnalysis({ examId, departmentId: d.id });
        for (const c of report.classes) {
          const count = c.averagePercentage == null ? 0 : c.passed + c.failed;
          scores.push({
            department: d.id,
            exam: examId,
            passed: c.passed,
            failed: c.failed,
            count,
            sum: Number(c.averagePercentage ?? 0) * count,
          });
        }
      }
    }
  }
  return summarizeScores(scores);
}
