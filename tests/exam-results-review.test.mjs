import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./exam-test-utils.mjs";
const { calculateSequential, normalizeSummary, resultStats, pct } = load("lib/result-review");
const { canAccessPath } = load("lib/rbac", { "@/lib/modules": load("lib/modules") });
test("Review and dashboard are restricted to exam managers and super admins", () => {
  for (const role of [
    "ExamManager",
    "SuperAdmin",
    "HeadDepartment",
    "Teacher",
    "Director",
    "StudentAffairs",
    "AttendanceTaker",
    "DeputyDirector",
  ]) {
    const manager = ["ExamManager", "SuperAdmin"].includes(role);
    for (const path of ["/exams/review", "/exams/dashboard"])
      assert.equal(canAccessPath({ role }, path), manager);
    for (const path of ["/results/term", "/results/report-cards"])
      assert.equal(canAccessPath({ role }, path), manager || role === "HeadDepartment");
  }
});
test("Class calculations run in sequence and isolate retryable failures", async () => {
  let active = 0;
  const completed = [];
  const failures = await calculateSequential(
    [3, 4, 8],
    async (key) => {
      assert.equal(active++, 0);
      await Promise.resolve();
      active--;
      if (key === 4) throw Error("Missing grading scale");
    },
    (done) => completed.push(done),
  );
  assert.deepEqual(completed, [1, 2, 3]);
  assert.deepEqual(failures, [{ key: 4, message: "Missing grading scale" }]);
});
test("Official fields retain tied rankings, zero marks and missing values", () => {
  const rows = [
    { classPosition: 1, averagePercentage: "80.50", overallStatus: "Pass" },
    { classPosition: 1, averagePercentage: 80.5, overallStatus: "Pass" },
    {
      classPosition: 3,
      totalMarksObtained: 0,
      totalMaximumMarks: 100,
      grade: "F",
      averagePercentage: "0",
      overallStatus: "Fail",
    },
    { classPosition: null, averagePercentage: null, overallStatus: "Incomplete" },
  ].map(normalizeSummary);
  assert.deepEqual(
    rows.map((r) => r.classPosition),
    [1, 1, 3, null],
  );
  assert.equal(rows[2].totalObtained, 0);
  assert.equal(rows[2].totalMaximum, 100);
  assert.equal(rows[2].overallGrade, "F");
  assert.equal(pct(resultStats(rows).average), "53.67%");
  assert.equal(resultStats(rows).highest, 80.5);
  assert.equal(resultStats(rows).incomplete, 1);
  assert.equal(resultStats([rows[3]]).average, null);
});
