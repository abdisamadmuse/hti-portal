import test from "node:test";
import assert from "node:assert/strict";
import { buildAttendanceSubmission, canRecordAttendance } from "../src/lib/attendance-entry.ts";
import {
  markDisplayedStudentsFree,
  dailyAttendanceStatuses,
  lessonAttendanceStatuses,
  reportAttendancePercentage,
} from "../src/lib/attendance-status.ts";
import {
  buildMonthlyAttendanceSheet,
  monthlyAttendancePrintHtml,
  createMonthlyAttendancePdf,
} from "../src/lib/attendance-monthly-sheet.ts";
import {
  studentMonthlyAttendancePrintHtml,
  createStudentMonthlyAttendancePdf,
} from "../src/lib/student-attendance-print.ts";

const context = {
  classId: 10,
  academicYearId: 2026,
  termId: 1,
  classSectionId: 2,
  date: "2026-11-01",
  session: "AfterBreak",
};
const student = (id, attendance = null) => ({
  id,
  fullName: `Student ${id}`,
  admissionNo: `HTI-${id}`,
  attendance,
  status: attendance?.status ?? "Present",
  remarks: attendance?.remarks ?? "",
});
const summary = {
  studentId: 1,
  fullName: "Student 1",
  admissionNo: "HTI-1",
  classId: 10,
  termId: 1,
  Present: 0,
  Absent: 0,
  Late: 0,
  Permission: 0,
  Free: 2,
  recorded: 2,
  eligible: 0,
  notTaken: null,
  percentage: null,
  uniqueAbsentDates: [],
  coverage: "unavailable",
};
const record = {
  id: 5,
  studentId: 1,
  classId: 10,
  termId: 1,
  attendanceDate: "2026-11-01",
  attendanceSession: "AfterBreak",
  status: "Free",
  remarks: "Released after final exam",
  revision: 3,
  updatedAt: "2026-11-01T12:00:00Z",
};
const report = { data: [summary], details: [record], review: [], followUp: [], formula: "" };

test("bulk Free is an immutable draft restricted to the displayed students and release reason", () => {
  const rows = [student(1), student(2)];
  const free = markDisplayedStudentsFree(rows, "  Released after final exam  ");
  assert.deepEqual(
    free.map((row) => row.id),
    [1, 2],
  );
  assert.ok(
    free.every((row) => row.status === "Free" && row.remarks === "Released after final exam"),
  );
  assert.ok(rows.every((row) => row.status === "Present"));
  assert.throws(() => markDisplayedStudentsFree(rows, " "), /release reason/i);
  assert.throws(() => markDisplayedStudentsFree(rows, "x".repeat(2001)), /2,000/);
  free[1] = { ...free[1], status: "Absent", remarks: "Individual exception" };
  const body = buildAttendanceSubmission(context, free, "");
  assert.equal(body.classSectionId, 2);
  assert.equal(body.session, "AfterBreak");
  assert.deepEqual(
    body.records.map((row) => [row.studentId, row.status]),
    [
      [1, "Free"],
      [2, "Absent"],
    ],
  );
});
test("Free corrections retain revisions and require both release and correction reasons", () => {
  const saved = student(1, { ...record, status: "Present", remarks: "", revision: 0 });
  const [changed] = markDisplayedStudentsFree([saved], "Released after final exam");
  assert.throws(() => buildAttendanceSubmission(context, [changed], ""), /correction reason/);
  const body = buildAttendanceSubmission(context, [changed], "Approved exam release");
  assert.deepEqual(body.versions, { 1: 0 });
  assert.equal(body.correctionReason, "Approved exam release");
  assert.throws(
    () => buildAttendanceSubmission(context, [{ ...changed, remarks: "" }], "Correction"),
    /release reason/,
  );
  assert.throws(
    () =>
      buildAttendanceSubmission(
        context,
        [{ ...changed, attendance: { ...saved.attendance, revision: undefined } }],
        "Correction",
      ),
    /revision/,
  );
});
test("Free is daily-only and authorized for takers and Student Affairs administrators", () => {
  assert.ok(dailyAttendanceStatuses.includes("Free"));
  assert.equal(lessonAttendanceStatuses.includes("Free"), false);
  assert.throws(
    () =>
      buildAttendanceSubmission(
        { assignmentId: 7, date: context.date, session: context.session },
        markDisplayedStudentsFree([student(1)], "Released"),
        "",
      ),
    /daily/,
  );
  for (const role of [
    "AttendanceTaker",
    "StudentAffairs",
    "Director",
    "SuperAdmin",
    "DeputyDirector",
  ])
    assert.equal(canRecordAttendance(role, "daily"), true);
  for (const role of ["Teacher", "HeadDepartment", "ExamManager"])
    assert.equal(canRecordAttendance(role, "daily"), false);
});
test("all-Free monthly reports preserve null backend percentages and include F with its count", async () => {
  const sheet = buildMonthlyAttendanceSheet({
    kind: "daily",
    month: "2026-11",
    context: "Form 1 / Section A",
    academicYear: "2026",
    report,
  });
  assert.equal(sheet.rows[0][3], "F");
  assert.deepEqual(
    sheet.stats.find(([label]) => label === "FREE (F)"),
    ["FREE (F)", "2"],
  );
  assert.deepEqual(sheet.stats.at(-1), ["RATE", "-"]);
  assert.equal(reportAttendancePercentage(report), null);
  assert.match(monthlyAttendancePrintHtml(sheet), />F<\/span>/);
  const pdf = await createMonthlyAttendancePdf(sheet);
  assert.ok(pdf.output().includes("FREE \\(F\\)"));
});
test("student print/PDF retain the Free daily calendar and count without adding it to subjects", async () => {
  const options = {
    studentId: 1,
    studentName: "Student 1",
    month: "2026-11",
    academicYear: "2026",
    context: "Term 1",
    daily: report,
    lesson: { data: [], details: [], review: [], followUp: [], formula: "" },
  };
  const html = studentMonthlyAttendancePrintHtml(options);
  assert.match(html, /status-F">F/);
  assert.match(html, /Free \(F\): 2/);
  const pdf = await createStudentMonthlyAttendancePdf(options);
  assert.ok(pdf.output().includes("Free \\(F\\): 2"));
});
test("backend percentages remain authoritative even when local counts imply a different rate", () => {
  assert.equal(
    reportAttendancePercentage({
      ...report,
      data: [{ ...summary, Present: 4, Free: 8, percentage: 87.6 }],
    }),
    87.6,
  );
});
