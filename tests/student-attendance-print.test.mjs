import test from "node:test";
import assert from "node:assert/strict";
import {
  studentMonthlyAttendancePrintHtml,
  createStudentMonthlyAttendancePdf,
} from "../src/lib/student-attendance-print.ts";
const row = {
  studentId: 1,
  fullName: "Abdisamad",
  admissionNo: "HTI-1",
  classId: 1,
  termId: 1,
  subjectId: 3,
  subjectName: "Maths",
  Present: 2,
  Absent: 2,
  Late: 1,
  Permission: 1,
  recorded: 6,
  notTaken: null,
  percentage: 33.3,
  uniqueAbsentDates: [],
  coverage: "unavailable",
};
const record = {
  studentId: 1,
  classId: 1,
  termId: 1,
  subjectId: 3,
  attendanceDate: "2026-10-03",
  attendanceSession: "BeforeBreak",
  status: "Present",
};
const report = (data = [], details = []) => ({
  data,
  details,
  review: [],
  followUp: [],
  formula: "",
});
const options = {
  studentId: 1,
  studentName: "Abdisamad",
  month: "2026-10",
  academicYear: "2026-2027",
  context: "Term 1",
  daily: report([], [record, { ...record, attendanceSession: "AfterBreak", status: "Absent" }]),
  lesson: report(
    [row],
    [
      record,
      { ...record, lessonId: "P2" },
      { ...record, attendanceDate: "2026-10-04", status: "Absent" },
      { ...record, attendanceDate: "2026-10-04", status: "Absent", lessonId: "P2" },
      { ...record, attendanceDate: "2026-10-05", status: "Late" },
      { ...record, attendanceDate: "2026-10-06", status: "Permission" },
    ],
  ),
};
test("subject table counts distinct days for each status and preserves backend percentage and coverage", () => {
  const html = studentMonthlyAttendancePrintHtml(options);
  assert.match(
    html,
    /Maths<\/td><td>1<\/td><td>1<\/td><td>1<\/td><td>1<\/td><td>Unavailable<\/td><td>33.3%/,
  );
  for (const header of [
    "Days attended",
    "Days absent",
    "Days late",
    "Permission",
    "Not Taken",
    "Attendance %",
  ])
    assert.ok(html.includes("<th>" + header + "</th>"));
  assert.doesNotMatch(
    html,
    /Recorded lessons|Class \/ term|Recommendation summary|Days attended counts|P = Present|Unique daily absent dates|Daily expected coverage|Monthly totals/,
  );
});
test("daily grid retains both session statuses, all dates, holidays and missing dashes", () => {
  const html = studentMonthlyAttendancePrintHtml(options);
  for (const text of [
    "Days 1-31",
    "31<small>Sat",
    "Before break",
    "After break",
    "status-P",
    "status-X",
    "status-H",
    "status--",
  ])
    assert.ok(html.includes(text));
  const feb = studentMonthlyAttendancePrintHtml({ ...options, month: "2024-02" });
  assert.match(feb, /Days 1-29/);
  assert.doesNotMatch(feb, /30<small>|31<small>/);
});
test("incomplete saved detail coverage is unavailable instead of fabricated day counts", () => {
  const html = studentMonthlyAttendancePrintHtml({ ...options, lesson: report([row]) });
  assert.match(
    html,
    /Maths<\/td><td>Unavailable<\/td><td>Unavailable<\/td><td>Unavailable<\/td><td>Unavailable/,
  );
});
test("student print escapes names and excludes other students", () => {
  const html = studentMonthlyAttendancePrintHtml({
    ...options,
    studentName: "Abdi <Muse>",
    lesson: report(
      [row, { ...row, studentId: 2, subjectName: "Private subject" }],
      options.lesson.details,
    ),
  });
  assert.match(html, /Abdi &lt;Muse&gt;/);
  assert.doesNotMatch(html, /Private subject/);
});
test("empty report has a dash percentage and no recommendation section", () => {
  const html = studentMonthlyAttendancePrintHtml({
    ...options,
    daily: report(),
    lesson: report([{ ...row, Present: 0, Absent: 0, Late: 0, Permission: 0, percentage: null }]),
  });
  assert.match(html, /Maths<\/td><td>0<\/td><td>0<\/td><td>0<\/td><td>0/);
  assert.doesNotMatch(html, /Recommendation|Confirm recording/);
});
test("actual PDF exports the same compact daily grid and subject columns", async () => {
  const pdf = await createStudentMonthlyAttendancePdf(options);
  assert.ok(pdf.internal.pageSize.getWidth() > pdf.internal.pageSize.getHeight());
  assert.equal(pdf.getNumberOfPages(), 1);
  const output = pdf.output();
  assert.ok(output.startsWith("%PDF-"));
  for (const text of [
    "Student Monthly Attendance Report",
    "Before break",
    "After break",
    "Maths",
    "Days absent",
    "Not Taken",
    "33.3%",
  ])
    assert.ok(output.includes(text), text);
  assert.doesNotMatch(output, /Recommendation summary|Recorded lessons/);
});
