import assert from "node:assert/strict";
import { test } from "node:test";
import {
  collectPages,
  localSchoolDate,
  officialGraduationYear,
  schoolDay,
  summarizeAttendance,
  summarizeStudents,
} from "../src/lib/dashboard-summary.ts";

const student = (id, extra = {}) => ({
  id,
  status: "Active",
  isActive: true,
  programId: 1,
  departmentId: 10,
  gender: "Male",
  ...extra,
});
const programs = [
  { id: 1, name: "Vocational" },
  { id: 2, name: "Secondary" },
];
const departments = [
  { id: 10, name: "IT" },
  { id: 11, name: "Mechanic" },
];

test("enrollment counts unique active students, resolves populated references, and reconciles departments", () => {
  const summary = summarizeStudents(
    [
      student(1),
      student(1),
      student(2, { programId: { id: 2, name: "Secondary" }, gender: "Female" }),
      student(3, { status: "Graduated" }),
      student(4, { isActive: false }),
      student(5, { status: "Suspended" }),
      student(6, { programId: 99, departmentId: null }),
    ],
    programs,
    departments,
  );
  assert.deepEqual(summary.totals, { total: 3, vocational: 1, secondary: 1, other: 1 });
  assert.deepEqual(summary.gender, {
    vocational: { male: 1, female: 0 },
    secondary: { male: 0, female: 1 },
  });
  assert.equal(
    summary.departments.reduce((sum, row) => sum + row.total, 0),
    summary.totals.total,
  );
  assert.equal(summary.departments.find((row) => row.name === "Mechanic").total, 0);
  assert.equal(summary.departments.find((row) => row.name === "Unassigned").other, 1);
});

test("graduation history only uses official dates on graduated records", () => {
  const summary = summarizeStudents(
    [
      student(1, { status: "Graduated", graduationYear: "2024" }),
      student(1, { status: "Graduated", graduationYear: "2024" }),
      student(2, { status: "Graduated", programId: 2, graduationDate: "2024-06-15" }),
      student(3, {
        status: "Graduated",
        academicYearId: { id: 1, name: "2025-2026" },
        createdAt: "2025-01-01",
      }),
      student(4, { graduationYear: 2024 }),
      student(5, { status: "Dropped", graduationYear: 2024 }),
      student(6, { status: "Graduated", graduationYear: "invalid", graduationDate: "2026-99-99" }),
    ],
    programs,
    departments,
  );
  assert.deepEqual(summary.graduations, [
    { name: "2024", total: 2, vocational: 1, secondary: 1, other: 0 },
  ]);
  assert.equal(summary.undatedGraduates, 2);
  assert.equal(
    officialGraduationYear(student(1, { status: "Graduated", academicYearId: 2026 })),
    undefined,
  );
});

const mark = (id, studentId, extra = {}) => ({
  id,
  studentId,
  attendanceDate: "2026-10-18",
  attendanceSession: "BeforeBreak",
  status: "Present",
  updatedAt: "2026-10-18T08:00:00Z",
  ...extra,
});
test("attendance deduplicates students and subject marks by latest saved mark in the chosen session", () => {
  const records = [
    mark(1, 1),
    mark(2, 1, { status: "Late", updatedAt: "2026-10-18T09:00:00Z" }),
    mark(3, 1, { attendanceSession: "AfterBreak", status: "Absent" }),
    mark(4, { id: 2 }),
    mark(5, 3, { status: "Permission" }),
    mark(6, 4, { status: "Absent" }),
    mark(7, 5),
    mark(8, 2, { attendanceDate: "2026-10-17", status: "Absent" }),
  ];
  const result = summarizeAttendance(
    records,
    "2026-10-18",
    "BeforeBreak",
    new Set([1, 2, 3, 4, 6]),
  );
  assert.deepEqual(result.counts, { Present: 1, Late: 1, Absent: 1, Permission: 1 });
  assert.equal(result.total, 4);
  assert.equal(result.rate, 25);
  assert.equal(result.unrecorded, 1);
});

test("attendance mark ties resolve deterministically by record id", () => {
  const records = [mark(2, 1, { status: "Absent" }), mark(1, 1)];
  assert.equal(
    summarizeAttendance(records, "2026-10-18", "BeforeBreak", new Set([1])).counts.Absent,
    1,
  );
  assert.equal(summarizeAttendance([], "2026-10-18", "BeforeBreak", new Set([1])).rate, 0);
});

test("school dates use East Africa time and Thursday/Friday are not school days", () => {
  assert.equal(localSchoolDate(new Date("2026-10-17T22:00:00Z")), "2026-10-18");
  assert.deepEqual(schoolDay("2026-10-17"), { name: "Sabti", working: true });
  assert.deepEqual(schoolDay("2026-10-18"), { name: "Axad", working: true });
  assert.equal(schoolDay("2026-10-22").working, false);
  assert.equal(schoolDay("2026-10-23").working, false);
});

test("pagination reads all pages and removes repeated records", async () => {
  const pages = [
    { data: [{ id: 1 }, { id: 2 }], total: 3, totalPages: 2 },
    { data: [{ id: 2 }, { id: 3 }], total: 3, totalPages: 2 },
  ];
  assert.deepEqual(await collectPages(async (page) => pages[page - 1]), [
    { id: 1 },
    { id: 2 },
    { id: 3 },
  ]);
  const noMetadata = [{ data: [{ id: 1 }] }, { data: [{ id: 2 }] }, { data: [] }];
  assert.equal((await collectPages(async (page) => noMetadata[page - 1])).length, 2);
});

test("pagination rejects repeated and incomplete pages instead of reporting partial statistics", async () => {
  await assert.rejects(
    collectPages(async () => ({ data: [{ id: 1 }], total: 5 })),
    /next page/,
  );
  await assert.rejects(
    collectPages(async (page) => ({ data: page === 1 ? [{ id: 1 }] : [], total: 5 })),
    /incomplete/,
  );
});
