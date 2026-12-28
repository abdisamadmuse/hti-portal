import test from "node:test";
import assert from "node:assert/strict";
import { dailyAttendanceCardTotals } from "../src/lib/attendance-daily-card-totals.ts";

const mark = (id, studentId, date, session, status, revision = 1) => ({
  id, studentId, attendanceDate: date, attendanceSession: session, status,
  revision, updatedAt: `2026-11-04T10:00:00Z`,
});
const details = [
  mark(1, 1, "2026-11-02", "BeforeBreak", "Present"),
  mark(2, 1, "2026-11-02", "AfterBreak", "Present"),
  mark(3, 2, "2026-11-02", "BeforeBreak", "Absent"),
  mark(4, 2, "2026-11-02", "AfterBreak", "Present"),
  mark(5, 1, "2026-11-03", "BeforeBreak", "Present"),
];
const report = { data: [{ recorded: 5 }], details };
const filters = { month: "2026-11", date: "", session: "" };

test("daily cards collapse matching sessions but preserve different statuses and dates", () => {
  assert.deepEqual(dailyAttendanceCardTotals(report, filters), {
    Present: 3, Absent: 1, Late: 0, Permission: 0, Free: 0,
  });
  assert.equal(report.details.length, 5);
});

test("one student absent before break and present after break counts one in each card on a selected date", () => {
  const sample = { data: [{ recorded: 2 }], details: details.filter((r) => r.studentId === 2) };
  assert.deepEqual(dailyAttendanceCardTotals(sample, { ...filters, date: "2026-11-02" }), {
    Present: 1, Absent: 1, Late: 0, Permission: 0, Free: 0,
  });
  assert.equal(dailyAttendanceCardTotals(sample, { ...filters, session: "AfterBreak" }).Absent, 0);
});

test("duplicate records and outdated corrections do not inflate daily cards", () => {
  const sample = { data: [{ recorded: 1 }], details: [
    mark(1, 1, "2026-11-02", "BeforeBreak", "Absent"),
    mark(2, 1, "2026-11-02", "BeforeBreak", "Free", 2),
    mark(2, 1, "2026-11-02", "BeforeBreak", "Free", 2),
  ] };
  assert.deepEqual(dailyAttendanceCardTotals(sample, filters), {
    Present: 0, Absent: 0, Late: 0, Permission: 0, Free: 1,
  });
});

test("missing details cannot be inferred from session summary counts", () => {
  assert.equal(dailyAttendanceCardTotals({ ...report, details: [] }, filters), null);
  assert.deepEqual(dailyAttendanceCardTotals({ data: [], details: [] }, filters), {
    Present: 0, Absent: 0, Late: 0, Permission: 0, Free: 0,
  });
});
