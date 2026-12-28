import test from "node:test";
import assert from "node:assert/strict";
import { secondaryClassBreakdown } from "../src/lib/secondary-class-breakdown.ts";

const programs = [{ id: 1, name: "Secondary" }, { id: 2, name: "Vocational" }];
const departments = [{ id: 3, name: "IT" }];
const classes = [{ id: 10, name: "Form One IT" }, { id: 11, name: "Form Two IT" }];
const student = (id, classId = 10, extra = {}) => ({ id, classId, programId: 1, departmentId: 3, academicYearId: 2026, isActive: true, status: "Active", ...extra });

test("groups active secondary students by department and class, excluding duplicates and other students", () => {
  const rows = secondaryClassBreakdown([student(1), student(1), student(2), student(3, 11), student(4, 10, { programId: 2 }), student(5, 10, { isActive: false }), student(6, 11, { status: "Graduated" })], programs, departments, classes);
  assert.deepEqual(rows.IT.map(r => [r.name, r.total]), [["Form One IT", 2], ["Form Two IT", 1]]);
  assert.equal(rows.IT.reduce((n, r) => n + r.total, 0), 3);
});

test("supports populated references and keeps different departments separate", () => {
  const rows = secondaryClassBreakdown([student(1, { id: 10, name: "Form One IT" }, { programId: { id: 1, name: "Secondary" }, departmentId: { id: 3, name: "IT" } }), student(2, { id: 12, name: "Form One Business" }, { departmentId: { id: 4, name: "Business" } })], programs, [], []);
  assert.equal(rows.IT[0].total, 1);
  assert.equal(rows.Business[0].name, "Form One Business");
  assert.equal(rows.Business[0].total, 1);
});

test("counts a thirty-student form correctly and preserves class identity across years", () => {
  const students = Array.from({ length: 30 }, (_, i) => student(i + 1));
  const rows = secondaryClassBreakdown([...students, student(31, 10, { academicYearId: 2025 })], programs, departments, classes);
  assert.equal(rows.IT.length, 2);
  assert.equal(rows.IT.find(r => r.id === "10:2026").total, 30);
  assert.equal(rows.IT.find(r => r.id === "10:2025").total, 1);
});

test("missing class names retain counts with explicit fallbacks", () => {
  const rows = secondaryClassBreakdown([student(1, 99), student(2, null)], programs, departments, []);
  assert.equal(rows.IT.find(r => r.name === "Class #99").total, 1);
  assert.equal(rows.IT.find(r => r.name === "Unassigned class").total, 1);
});
