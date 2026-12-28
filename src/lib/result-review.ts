import type { ResultSummary } from "@/types/exam-results";
export interface ClassProgress {
  classId: number;
  departmentId: number;
  students: number;
  expected: number;
  recorded: number;
  missing: number;
  passed: number;
  failed: number;
  incomplete: number;
}
export async function calculateSequential(
  ids: number[],
  calculate: (key: number) => Promise<unknown>,
  progress: (done: number) => void,
) {
  const failed: { key: number; message: string }[] = [];
  let done = 0;
  for (const key of ids) {
    try {
      await calculate(key);
    } catch (e) {
      failed.push({ key, message: e instanceof Error ? e.message : String(e) });
    }
    progress(++done);
  }
  return failed;
}
export function resultStats(list: ResultSummary[]) {
  const passed = list.filter((r) => r.overallStatus === "Pass").length;
  const failed = list.filter((r) => r.overallStatus === "Fail").length;
  const scores = list
    .flatMap((r) => (r.averagePercentage == null ? [] : [Number(r.averagePercentage)]))
    .filter(Number.isFinite);
  return {
    passed,
    failed,
    incomplete: list.filter((r) => r.overallStatus === "Incomplete").length,
    rate: passed + failed ? (100 * passed) / (passed + failed) : null,
    average: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    highest: scores.length ? Math.max(...scores) : null,
  };
}

export function normalizeSummary(r: ResultSummary): ResultSummary {
  return {
    ...r,
    totalObtained: r.totalMarksObtained ?? r.totalObtained,
    totalMaximum: r.totalMaximumMarks ?? r.totalMaximum,
    overallGrade: r.grade ?? r.overallGrade,
  };
}

export const pct = (n?: number | null) => (n == null ? "—" : Number(n).toFixed(2) + "%");
