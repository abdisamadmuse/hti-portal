import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMonthlyAttendanceSheet,
  monthlyAttendancePrintHtml,
  createMonthlyAttendancePdf,
} from "../src/lib/attendance-monthly-sheet.ts";

const row = {
  studentId: 1,
  fullName: "Abdisamad <Muse>",
  admissionNo: "HTI-1",
  classId: 2,
  className: "Form Two",
  departmentName: "ICT",
  sectionName: "Section A",
  termId: 1,
  termName: "Term 1",
  Present: 1,
  Absent: 1,
  Late: 0,
  Permission: 0,
  recorded: 2,
  notTaken: null,
  percentage: 50,
  uniqueAbsentDates: ["2026-10-01"],
  coverage: "unavailable",
};
const record = {
  id: 1,
  studentId: 1,
  classId: 2,
  termId: 1,
  attendanceDate: "2026-10-01",
  attendanceSession: "BeforeBreak",
  status: "Present",
  remarks: "",
  revision: 0,
  updatedAt: "",
};
const options = {
  kind: "daily",
  month: "2026-10",
  context: "Form Two / ICT / Section A / Term 1",
  academicYear: "2026-2027",
  report: {
    data: [row],
    details: [record, { ...record, id: 2, attendanceSession: "AfterBreak", status: "Absent" }],
    review: [],
    followUp: [],
    formula: "",
  },
};

test("monthly print uses real statuses, two sessions, missing dashes and safe school names", () => {
  const sheet = buildMonthlyAttendanceSheet(options);
  assert.equal(sheet.head.length, 33);
  assert.equal(sheet.rows[0].length, 64);
  assert.equal(sheet.rows[0][1], row.fullName);
  assert.deepEqual(sheet.rows[0].slice(2, 6), ["P", "X", "H", "H"]);
  assert.deepEqual(sheet.stats.at(-1), ["RATE", "50%"]);
  assert.match(sheet.note, /Unavailable/);
  const html = monthlyAttendancePrintHtml(sheet);
  assert.match(html, /Abdisamad &lt;Muse&gt;/);
  assert.match(html, /Section A/);
  assert.match(html, /ATTENDANCE TAKER/);
  assert.match(html, /size:A4 landscape/);
  assert.match(html, /class="absent">X/);
  assert.match(html, /<th colspan="2" class="holiday" title="Holiday">1<br>THU<\/th>/);
  assert.doesNotMatch(html, /HTI-1/);
  assert.match(sheet.legend, /left = Before break; right = After break/);
});

test("leap months, empty reports and unrecorded attendance never imply absences", () => {
  const sheet = buildMonthlyAttendanceSheet({
    ...options,
    month: "2024-02",
    report: {
      ...options.report,
      data: [{ ...row, Present: 0, Absent: 0, recorded: 0, percentage: null }],
      details: [],
    },
  });
  assert.equal(sheet.head.length, 31);
  assert.equal(sheet.stats.at(-1)[1], "-");
  assert.ok(sheet.rows[0].slice(2).every((cell) => cell === "-" || cell === "H"));
  const empty = buildMonthlyAttendanceSheet({
    ...options,
    report: { ...options.report, data: [], details: [] },
  });
  assert.match(monthlyAttendancePrintHtml(empty), /No attendance records/);
});

test("lesson export preserves multiple periods and excludes unrelated students and subjects", () => {
  const sheet = buildMonthlyAttendanceSheet({
    ...options,
    kind: "lesson",
    report: {
      ...options.report,
      data: [{ ...row, subjectId: 3, subjectName: "Maths" }],
      details: [
        { ...record, subjectId: 3, lessonId: "P1" },
        { ...record, subjectId: 3, lessonId: "P2", status: "Absent" },
        { ...record, subjectId: 4, lessonId: "P3" },
        { ...record, studentId: 9, subjectId: 3, lessonId: "P4" },
      ],
    },
  });
  assert.equal(sheet.rows[0][2], "P1:P P2:X");
  assert.equal(sheet.rows[0][3], "H");
  assert.equal(sheet.rows[0][1], row.fullName);
});

test("actual PDF is landscape, paginates large classes and contains signatures", async () => {
  const sheet = buildMonthlyAttendanceSheet({
    ...options,
    report: {
      ...options.report,
      data: Array.from({ length: 100 }, (_, i) => ({ ...row, studentId: i + 1 })),
    },
  });
  const pdf = await createMonthlyAttendancePdf(sheet);
  assert.ok(pdf.internal.pageSize.getWidth() > pdf.internal.pageSize.getHeight());
  assert.ok(pdf.getNumberOfPages() > 1);
  const output = pdf.output();
  assert.ok(output.startsWith("%PDF-"));
  assert.match(output, /Monthly Class Attendance Sheet/);
  assert.match(output, /OFFICIAL STAMP/);
});

test("Thursday and Friday are holiday markers without replacing saved statuses or changing totals", () => {
  const sheet = buildMonthlyAttendanceSheet(options);
  assert.deepEqual(sheet.holidayDays.slice(0, 4), [true, true, false, false]);
  assert.deepEqual(sheet.rows[0].slice(2, 10), ["P", "X", "H", "H", "-", "-", "-", "-"]);
  assert.deepEqual(sheet.stats.slice(1, 4), [
    ["MARKED SESSIONS", "2"],
    ["PRESENT", "1"],
    ["ABSENT", "1"],
  ]);
  assert.match(sheet.legend, /H = Holiday/);
  assert.match(monthlyAttendancePrintHtml(sheet), /class="holiday-mark">H/);
});
