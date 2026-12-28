import assert from "node:assert/strict";
import { test } from "node:test";
import { absenceFollowUps } from "../src/lib/absence-follow-up.ts";

const student = (id, fullName = `Student ${id}`, isActive = true) => ({ id, fullName, isActive });
const mark = (studentId, day, extra = {}) => ({
  studentId,
  academicYearId: 2026,
  attendanceDate: `2026-10-${String(day).padStart(2, "0")}`,
  status: "Absent",
  ...extra,
});

test("counts unique absent dates across sessions and subjects", () => {
  const marks = [
    mark(1, 1),
    mark(1, 1, { attendanceSession: "AfterBreak" }),
    mark(1, 1, { subjectId: 2 }),
    mark(1, 2),
    mark(1, 3),
  ];
  const alerts = absenceFollowUps(marks, [student(1)], 2026);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].days, 3);
});

test("excludes other years, non-absence marks, inactive students, and fewer than three days", () => {
  const marks = [
    mark(1, 1),
    mark(1, 2),
    mark(1, 3, { status: "Present" }),
    mark(1, 4, { academicYearId: 2025 }),
    mark(2, 1),
    mark(2, 2),
    mark(2, 3),
  ];
  assert.deepEqual(absenceFollowUps(marks, [student(1), student(2, "Inactive", false)], 2026), []);
});

test("handles populated references, deduplicates students, and prioritizes highest absence count", () => {
  const marks = [1, 2, 3, 4, 5].map((day) =>
    mark({ id: 1 }, day, { academicYearId: { id: 2026 } }),
  );
  marks.push(...[1, 2, 3].map((day) => mark(2, day)));
  const alerts = absenceFollowUps(marks, [student(2), student(1), student(1)], 2026);
  assert.deepEqual(
    alerts.map(({ student, days }) => [student.id, days]),
    [
      [1, 5],
      [2, 3],
    ],
  );
});
