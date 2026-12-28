import test from "node:test";
import assert from "node:assert/strict";
import { attendanceWeek, moveAttendanceWeek } from "../src/lib/attendance-week.ts";

test("attendance trend displays Sabti through Arbaco in chronological order", () => {
  const week = attendanceWeek("2026-10-30");
  assert.deepEqual(week.map(d => d.day), ["Sabti", "Axad", "Isniin", "Talaado", "Arbaco"]);
  assert.deepEqual(week.map(d => d.date), ["2026-10-24", "2026-10-25", "2026-10-26", "2026-10-27", "2026-10-28"]);
  assert.equal(attendanceWeek("2026-10-31")[0].date, "2026-10-31");
});
test("week navigation handles month and year boundaries", () => {
  assert.equal(attendanceWeek("2027-01-01")[0].date, "2026-12-26");
  assert.equal(attendanceWeek("2027-01-01")[4].date, "2026-12-30");
  assert.equal(moveAttendanceWeek("2026-12-26", 1), "2027-01-02");
  assert.equal(moveAttendanceWeek("2027-01-02", -1), "2026-12-26");
});
