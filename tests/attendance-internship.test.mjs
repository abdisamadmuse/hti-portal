import test from "node:test";
import assert from "node:assert/strict";
import { isInternshipVisit, internshipScheduleLabel } from "../src/lib/attendance-internship.ts";
import {
  buildMonthlyAttendanceSheet,
  monthlyAttendancePrintHtml,
  createMonthlyAttendancePdf,
} from "../src/lib/attendance-monthly-sheet.ts";
import {
  studentMonthlyAttendancePrintHtml,
  createStudentMonthlyAttendancePdf,
} from "../src/lib/student-attendance-print.ts";

const row = {
  studentId: 1,
  fullName: "Student",
  classId: 10,
  className: "Form Four",
  departmentName: "Renewable Energy",
  termId: 1,
  Present: 1,
  Absent: 0,
  Late: 0,
  Permission: 0,
  Free: 0,
  recorded: 1,
  notTaken: null,
  percentage: 100,
  uniqueAbsentDates: [],
  coverage: "unavailable",
};
const record = {
  id: 1,
  studentId: 1,
  classId: 10,
  termId: 1,
  attendanceDate: "2026-11-03",
  attendanceSession: "BeforeBreak",
  status: "Present",
  remarks: "",
  revision: 0,
};
const report = { data: [row], details: [record], review: [], followUp: [], formula: "" };
test("Energy Form Four visits are Tuesday only; Auto Mechanic Form Four visits are Saturday and Sunday only", () => {
  assert.equal(isInternshipVisit(row, "2026-11-03"), true);
  assert.equal(isInternshipVisit(row, "2026-11-04"), false);
  assert.equal(isInternshipVisit({ ...row, departmentName: "Auto Mechanic" }, "2026-11-07"), true);
  assert.equal(isInternshipVisit({ ...row, departmentName: "Auto Mechanic" }, "2026-11-08"), true);
  assert.equal(isInternshipVisit({ ...row, departmentName: "Auto Mechanic" }, "2026-11-09"), false);
  assert.equal(internshipScheduleLabel(row), "Internship Visit: Tuesday");
});
test("other forms, General Mechanic and unknown department names are not classified as internship", () => {
  for (const className of ["Form Three", "Form Fourteen", "Class 14", undefined])
    assert.equal(isInternshipVisit({ ...row, className }, "2026-11-03"), false);
  assert.equal(
    isInternshipVisit({ ...row, departmentName: "General Mechanic" }, "2026-11-07"),
    false,
  );
  assert.equal(isInternshipVisit({ ...row, departmentName: undefined }, "2026-11-03"), false);
  assert.equal(
    isInternshipVisit(
      { ...row, className: "Class Four", departmentName: "Energy Department" },
      "2026-11-03",
    ),
    true,
  );
});
test("class sheets highlight visits, preserve saved statuses and backend totals, and leave lesson attendance alone", async () => {
  const options = { kind: "daily", month: "2026-11", context: "", academicYear: "2026", report };
  const sheet = buildMonthlyAttendanceSheet(options);
  assert.deepEqual(sheet.rows[0].slice(6, 8), ["P", "IV"]);
  assert.equal(sheet.internshipCells[0][4], true);
  assert.match(monthlyAttendancePrintHtml(sheet), /class="internship" title="Internship Visit"/);
  assert.equal(sheet.stats.find(([name]) => name === "PRESENT")[1], "1");
  assert.equal(sheet.stats.at(-1)[1], "100%");
  const lesson = buildMonthlyAttendanceSheet({ ...options, kind: "lesson" });
  assert.equal(lesson.rows[0].includes("IV"), false);
  const pdf = await createMonthlyAttendancePdf(sheet);
  assert.match(pdf.output(), /Internship Visit/);
});
test("student print and PDF show the internship calendar label with actual attendance preserved", async () => {
  const options = {
    studentId: 1,
    month: "2026-11",
    academicYear: "2026",
    context: "Term 1",
    daily: report,
    lesson: { ...report, data: [], details: [] },
  };
  const html = studentMonthlyAttendancePrintHtml(options);
  assert.match(html, /status-IV">IV/);
  assert.match(html, /status-P">P/);
  assert.match(html, /IV = Internship Visit/);
  const pdf = await createStudentMonthlyAttendancePdf(options);
  assert.match(pdf.output(), /Internship Visit/);
});
