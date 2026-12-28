import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  emptyAttendanceViewFilters,
  changeAttendanceViewFilter,
} from "../src/lib/attendance-view-filters.ts";

const dataUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
const calls = [];
globalThis.__attendanceTransport = (path, options) => {
  calls.push({ path, options });
  return Promise.resolve({
    data: [],
    details: [],
    review: [],
    followUp: [],
    formula: "backend formula",
  });
};
const transport = dataUrl(
  "export const apiRequest = (...args) => globalThis.__attendanceTransport(...args); export const apiBlobRequest = apiRequest;",
);
async function compile(path, replacements = {}, stub = false) {
  const source = await readFile(new URL(`../src/${path}`, import.meta.url), "utf8");
  let { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const ast = ts.createSourceFile(
    "component.js",
    outputText,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  for (const node of ast.statements) {
    if (!ts.isImportDeclaration(node)) continue;
    const specifier = node.moduleSpecifier.text;
    let url = replacements[specifier];
    if (!url && (specifier === "react" || specifier === "react/jsx-runtime"))
      url = import.meta.resolve(specifier);
    if (!url && stub) {
      const names =
        node.importClause?.namedBindings?.elements?.map(
          (e) => e.propertyName?.text || e.name.text,
        ) ?? [];
      url = dataUrl(names.map((name) => `export const ${name} = () => null;`).join("\n"));
    }
    if (url) outputText = outputText.replace(JSON.stringify(specifier), JSON.stringify(url));
  }
  return dataUrl(outputText);
}
const serviceUrl = await compile("lib/attendance-v2-api.ts", { "./api": transport });
const service = await import(serviceUrl);
const entry = await import(await compile("lib/attendance-entry.ts"));
const statusUrl = await compile("lib/attendance-status.ts");
const view = await import(
  await compile(
    "components/attendance/AttendanceWorkspace.tsx",
    { "@/lib/attendance-v2-api": serviceUrl },
    true,
  )
);
const recordsView = await import(
  await compile(
    "components/attendance/AttendanceRecordsTable.tsx",
    { "@/lib/attendance-v2-api": serviceUrl },
    true,
  )
);
const rbac = await import(
  await compile("lib/rbac.ts", {
    "@/lib/modules": dataUrl("export const isModulePathEnabled = () => true;"),
  })
);
const auth = await import(await compile("lib/auth.ts", { "@/lib/api": transport }));

const dailyContext = {
  classId: 10,
  academicYearId: 2026,
  termId: 1,
  date: "2026-10-28",
  session: "BeforeBreak",
};
const row = {
  id: 100,
  fullName: "Abdisamad",
  admissionNo: "HTI100",
  status: "Present",
  remarks: "",
  attendance: null,
};
const recorded = { ...row, attendance: { id: 17, status: "Present", remarks: "", revision: 0 } };
const summary = {
  studentId: 100,
  fullName: "Abdisamad",
  admissionNo: "HTI100",
  classId: 10,
  className: "Form 1",
  termId: 1,
  termName: "Term 1",
  Present: 40,
  Absent: 0,
  Late: 0,
  Permission: 0,
  recorded: 40,
  notTaken: null,
  percentage: 100,
  uniqueAbsentDates: [],
  coverage: "unavailable",
};
const report = (data) => ({
  data,
  details: [],
  review: [],
  followUp: [],
  formula: service.attendanceFormula,
});

test("daily entry and lesson periods use separate API routes and preserve exact roster revisions", async () => {
  const corrected = { ...recorded, status: "Late" };
  const submission = entry.buildAttendanceSubmission(dailyContext, [corrected], "Checked register");
  await service.markAttendanceV2("daily", submission);
  assert.equal(calls.at(-1).path, "/attendance/daily/mark");
  assert.deepEqual(JSON.parse(calls.at(-1).options.body).versions, { 100: 0 });
  assert.equal(JSON.parse(calls.at(-1).options.body).correctionReason, "Checked register");
  for (const lessonId of ["P1", "P2"]) {
    await service.markAttendanceV2(
      "lesson",
      entry.buildAttendanceSubmission(
        { assignmentId: 7, date: dailyContext.date, session: dailyContext.session, lessonId },
        [row],
        "",
      ),
    );
    assert.equal(calls.at(-1).path, "/attendance/lesson/mark");
    const body = JSON.parse(calls.at(-1).options.body);
    assert.equal(body.lessonId, lessonId);
    assert.equal(body.assignmentId, 7);
    assert.equal(body.classId, undefined);
  }
});

test("corrections require a reason and an actual revision; remarks-only changes are corrections", () => {
  assert.throws(
    () =>
      entry.buildAttendanceSubmission(
        dailyContext,
        [{ ...recorded, remarks: "Permission confirmed" }],
        "",
      ),
    /reason/,
  );
  assert.throws(
    () =>
      entry.buildAttendanceSubmission(
        dailyContext,
        [
          {
            ...recorded,
            status: "Absent",
            attendance: { ...recorded.attendance, revision: undefined },
          },
        ],
        "Checked",
      ),
    /revision/,
  );
  assert.deepEqual(entry.buildAttendanceSubmission(dailyContext, [recorded], "").versions, {});
  assert.deepEqual(entry.buildAttendanceSubmission(dailyContext, [row], "").versions, {});
});

test("daily roster needs a class context and no teacher assignment; lesson roster includes its period", async () => {
  const controller = new AbortController();
  await service.getAttendanceRosterV2("daily", dailyContext, controller.signal);
  assert.match(calls.at(-1).path, /^\/attendance\/daily\/roster\?/);
  assert.equal(
    new URL(calls.at(-1).path, "https://test.local").searchParams.has("assignmentId"),
    false,
  );
  assert.equal(calls.at(-1).options.signal, controller.signal);
  await service.getAttendanceRosterV2("lesson", {
    assignmentId: 7,
    date: dailyContext.date,
    session: dailyContext.session,
    lessonId: "P2",
  });
  assert.match(calls.at(-1).path, /lesson\/roster\?.*lessonId=P2/);
});

test("monthly filters, historical scopes, exports and audits follow the backend contract", async () => {
  const query = service.attendanceQuery({
    academicYearId: 2026,
    month: "2026-10",
    studentId: 100,
    teacherId: 7,
    subjectId: 3,
    termId: "",
  });
  await service.getMonthlyAttendance("lesson", query);
  assert.equal(calls.at(-1).path, `/attendance/lesson/monthly?${query}`);
  assert.equal(new URL(calls.at(-1).path, "https://test.local").searchParams.has("termId"), false);
  await service.exportMonthlyAttendance("daily", query);
  assert.equal(calls.at(-1).path, `/attendance/daily/monthly?${query}&format=xlsx`);
  await service.getAttendanceScopes("lesson", "2026", true);
  assert.match(calls.at(-1).path, /history=1/);
  await service.getAttendanceAudit("lesson", 17);
  assert.equal(calls.at(-1).path, "/attendance/audit/lesson/17");
});

test("admin section lookup and report/export requests carry the same section, date and session", async () => {
  const controller = new AbortController();
  await service.getAttendanceSections("daily", "2026", "10", controller.signal);
  assert.equal(calls.at(-1).path, "/attendance/daily/sections?academicYearId=2026&classId=10");
  assert.equal(calls.at(-1).options.signal, controller.signal);
  const query = service.attendanceQuery({
    academicYearId: 2026,
    classId: 10,
    classSectionId: 2,
    termId: 1,
    month: "2026-10",
    attendanceDate: "2026-10-28",
    attendanceSession: "BeforeBreak",
    studentId: 100,
  });
  await service.getMonthlyAttendance("daily", query);
  assert.equal(calls.at(-1).path, `/attendance/daily/monthly?${query}`);
  await service.exportMonthlyAttendance("daily", query);
  assert.equal(calls.at(-1).path, `/attendance/daily/monthly?${query}&format=xlsx`);
  const allSections = service.attendanceQuery({
    academicYearId: 2026,
    classId: 10,
    classSectionId: "",
    month: "2026-10",
  });
  assert.equal(new URLSearchParams(allSections).has("classSectionId"), false);
});

test("viewer cascade resets section when class or department changes", () => {
  const selected = {
    ...emptyAttendanceViewFilters,
    departmentId: "3",
    classId: "10",
    classSectionId: "2",
    termId: "1",
    subjectId: "5",
    teacherId: "7",
  };
  const changedClass = changeAttendanceViewFilter(selected, "classId", "11");
  assert.equal(changedClass.departmentId, "3");
  assert.equal(changedClass.classId, "11");
  assert.equal(changedClass.classSectionId, "");
  assert.equal(changedClass.termId, "");
  assert.deepEqual(changeAttendanceViewFilter(selected, "departmentId", "4"), {
    ...emptyAttendanceViewFilters,
    departmentId: "4",
  });
  assert.equal(changeAttendanceViewFilter(selected, "termId", "2").classSectionId, "2");
});

test("assignment creation and revocation use the direct class assignment endpoints", async () => {
  const input = { userId: 2, classId: 10, academicYearId: 2026, termId: 1 };
  await service.assignAttendanceClass(input);
  assert.equal(calls.at(-1).path, "/attendance/class-assignments");
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), input);
  await service.revokeAttendanceClass(3);
  assert.equal(calls.at(-1).path, "/attendance/class-assignments/3");
  assert.equal(calls.at(-1).options.method, "DELETE");
});

test("Teacher and AttendanceTaker access remains scoped, while department heads are read-only", () => {
  assert.equal(entry.canRecordAttendance("Teacher", "lesson"), true);
  assert.equal(entry.canRecordAttendance("Teacher", "daily"), false);
  assert.equal(entry.canRecordAttendance("AttendanceTaker", "daily"), true);
  assert.equal(entry.canRecordAttendance("HeadDepartment", "daily"), false);
  assert.equal(service.attendanceAdminRoles.includes("AttendanceTaker"), false);
  const teacher = { role: "Teacher" };
  assert.equal(rbac.canAccessPath(teacher, "/attendance/reports"), true);
  assert.equal(rbac.canAccessPath(teacher, "/attendance/follow-up"), false);
  assert.equal(rbac.canAccessPath(teacher, "/students"), false);
  assert.equal(rbac.homeForRole("Teacher"), "/attendance");
});

test("stored Teacher logins are recognized instead of being rejected by the dashboard", () => {
  const previousWindow = globalThis.window;
  const previousStorage = globalThis.localStorage;
  const entries = new Map([
    [
      "hti_token",
      `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`,
    ],
    ["hti_user", JSON.stringify({ id: 4, role: "Teacher", teacherId: 7 })],
  ]);
  globalThis.window = {};
  globalThis.localStorage = {
    getItem: (key) => entries.get(key) ?? null,
    removeItem: (key) => entries.delete(key),
  };
  try {
    assert.equal(auth.getStoredUser().role, "Teacher");
    assert.equal(auth.getStoredUser().teacherId, 7);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
  }
});

test("Abdisamad daily sample renders 40 present, 100% and zero unique absent dates", () => {
  const html = renderToStaticMarkup(
    React.createElement(view.MonthlySummaryTable, { kind: "daily", report: report([summary]) }),
  );
  assert.match(html, /Abdisamad/);
  assert.match(html, /Form 1/);
  assert.match(html, />40<\/td>/);
  assert.match(html, />100%<\/span>/);
  assert.match(html, /<span>0<\/span>/);
  assert.match(html, /Unavailable/);
});

test("Abdisamad subject sample preserves backend lesson counts and percentages", () => {
  const rows = [
    {
      ...summary,
      subjectId: 1,
      subjectName: "Mathematics",
      recorded: 12,
      Present: 4,
      Absent: 8,
      percentage: 33.3,
    },
    { ...summary, subjectId: 2, subjectName: "Computer Application", recorded: 8, Present: 8 },
    { ...summary, subjectId: 3, subjectName: "English", recorded: 10, Present: 10 },
  ];
  const html = renderToStaticMarkup(
    React.createElement(view.MonthlySummaryTable, { kind: "lesson", report: report(rows) }),
  );
  assert.match(html, /Mathematics<\/td><td[^>]*>12<\/td><td[^>]*>4<\/td><td[^>]*>8<\/td>/);
  assert.match(html, /33\.3%/);
  assert.match(html, /Computer Application<\/td><td[^>]*>8<\/td><td[^>]*>8<\/td>/);
  assert.match(html, /English<\/td><td[^>]*>10<\/td><td[^>]*>10<\/td>/);
  assert.equal((html.match(/100%/g) || []).length, 2);
  assert.doesNotMatch(html, /Unique absent dates/);
});

test("missing coverage is Unavailable, empty percentage is a dash, backend zero stays zero", () => {
  const html = renderToStaticMarkup(
    React.createElement(view.MonthlySummaryTable, {
      kind: "daily",
      report: report([
        { ...summary, Present: 0, recorded: 0, percentage: null },
        { ...summary, studentId: 101, coverage: "available", notTaken: 0, percentage: 0 },
      ]),
    }),
  );
  assert.match(html, /Unavailable/);
  assert.match(html, />—<\/td>/);
  assert.match(html, />0%<\/span>/);
  assert.equal(
    service.attendanceCoverage({ ...summary, coverage: "unavailable", notTaken: 0 }),
    "Unavailable",
  );
  // Rendering trusts the server percentage instead of recomputing it from the counts.
  assert.equal(service.attendancePercentage(72.4), "72.4%");
});

test("eight Mathematics differences are flagged as lessons, without creating daily absences", () => {
  const sample = {
    ...report([summary]),
    review: Array.from({ length: 8 }, (_, i) => ({
      id: i + 1,
      studentId: 100,
      subjectId: 1,
      attendanceDate: "2026-10-01",
      attendanceSession: "BeforeBreak",
      lessonId: `P${i + 1}`,
    })),
    followUp: [
      {
        studentId: 100,
        fullName: "Abdisamad",
        subjectId: 1,
        subjectName: "Mathematics",
        missedLessonsWhileDailyPresent: 8,
        message: "Review required.",
      },
    ],
  };
  const html = renderToStaticMarkup(React.createElement(view.MonthlyFollowUp, { report: sample }));
  assert.match(html, /8 recorded lesson absences/);
  assert.match(html, /Abdisamad · Mathematics/);
  assert.match(html, /8 missed lessons while recorded Present at school/);
  assert.match(html, /not daily absences/);
  assert.equal(sample.data[0].Absent, 0);
  assert.deepEqual(sample.data[0].uniqueAbsentDates, []);
});

test("reference table displays real department, section, counts and last attendance without mixing records", () => {
  const row = {
    ...summary,
    departmentId: 3,
    sectionName: "Section B",
    Present: 4,
    Absent: 8,
    recorded: 12,
    percentage: 33.3,
  };
  const result = {
    ...report([row]),
    details: [
      { studentId: 100, classId: 10, termId: 1, attendanceDate: "2026-10-28T00:00:00Z" },
      { studentId: 999, classId: 10, termId: 1, attendanceDate: "2026-10-31T00:00:00Z" },
    ],
  };
  const html = renderToStaticMarkup(
    React.createElement(recordsView.AttendanceRecordsTable, {
      kind: "daily",
      report: result,
      scopes: [{ classId: 10, departmentId: 3, departmentName: "ICT" }],
      rowOffset: 10,
      expanded: false,
      selected: new Set(),
      onToggleRow() {},
      onTogglePage() {},
      onViewHistory() {},
    }),
  );
  for (const heading of [
    "Student Name",
    "Student ID",
    "Department",
    "Class / Section",
    "Late",
    "Permission",
    "Last Attendance",
  ])
    assert.ok(html.includes(heading), heading);
  assert.match(html, /ICT/);
  assert.match(html, /Form 1 \/ Section B/);
  assert.match(html, /28 Oct 2026/);
  assert.doesNotMatch(html, /31 Oct 2026/);
  assert.match(html, /33\.3%/);
  assert.match(html, />11<\/td>/);
});

test("reference table never invents department, section, last date or attendance percentage", () => {
  const row = { ...summary, className: "Form Two", Present: 0, recorded: 0, percentage: null };
  const html = renderToStaticMarkup(
    React.createElement(recordsView.AttendanceRecordsTable, {
      kind: "daily",
      report: report([row]),
      scopes: [],
      rowOffset: 0,
      expanded: true,
      selected: new Set(),
      onToggleRow() {},
      onTogglePage() {},
      onViewHistory() {},
    }),
  );
  assert.match(html, /Unavailable/);
  assert.doesNotMatch(html, /Section A|Section B|100%|Oct 2026/);
  assert.match(html, /Not Taken/);
});

const studentOverview = await import(
  await compile("components/students/StudentAttendanceOverview.tsx", {
    "@/lib/attendance-status": statusUrl,
    "@/lib/attendance-v2-api": serviceUrl,
  })
);
test("student profile overview renders saved monthly counts and excludes missing records from its rate", () => {
  const html = renderToStaticMarkup(
    React.createElement(studentOverview.StudentAttendanceOverview, {
      report: report([
        { ...summary, Present: 15, Absent: 1, Late: 1, Permission: 1, percentage: 83.3 },
      ]),
      month: "2026-07",
      kind: "daily",
    }),
  );
  assert.match(html, /July 2026/);
  assert.match(html, /83.3%/);
  assert.match(html, /Late records/);
  assert.match(html, /Monthly attendance summary/);
  assert.doesNotMatch(html, /sample attendance|Good standing/i);
});
test("student profile empty overview shows no records and a dash without sample statistics", () => {
  const html = renderToStaticMarkup(
    React.createElement(studentOverview.StudentAttendanceOverview, {
      report: report([]),
      month: "2026-07",
      kind: "lesson",
    }),
  );
  assert.match(html, /No saved lesson attendance records/);
  assert.match(html, /Attendance rate: ?/);
  assert.doesNotMatch(html, /88%|Good standing/);
});

test("Director and Student Affairs MVP access includes only Dashboard, Students and Attendance", () => {
  for (const role of ["Director", "StudentAffairs"]) {
    const user = { role };
    for (const path of [
      "/",
      "/students",
      "/students/42",
      "/students/new",
      "/students/edit/42",
      "/attendance",
      "/attendance/reports",
      "/attendance/follow-up",
    ])
      assert.equal(rbac.canAccessPath(user, path), true, role + " " + path);
    for (const path of [
      "/teachers",
      "/departments",
      "/classes",
      "/programs",
      "/terms",
      "/academic-years",
      "/subjects",
      "/discipline",
      "/exams",
      "/exam-results/results",
      "/exam-results/manual-marks",
      "/reports",
      "/finance",
      "/users",
      "/settings",
    ])
      assert.equal(rbac.canAccessPath(user, path), false, role + " " + path);
    assert.equal(rbac.homeForRole(role), "/");
    assert.equal(rbac.hasPermission(user, "students.edit"), true);
    assert.equal(rbac.hasPermission(user, "attendance.report"), true);
    assert.equal(rbac.hasPermission(user, "marks.view"), false);
    assert.equal(rbac.hasPermission(user, "exams.manage"), false);
  }
  assert.equal(rbac.canAccessPath({ role: "SuperAdmin" }, "/users"), true);
  assert.equal(rbac.canAccessPath({ role: "DeputyDirector" }, "/teachers"), true);
});

test("explicit logout removes credentials before replacing the protected page with login", () => {
  const previousWindow = globalThis.window;
  const previousStorage = globalThis.localStorage;
  const values = new Map([
    ["hti_token", "test-token"],
    ["hti_user", "test-user"],
    ["unrelated", "keep"],
  ]);
  let destination;
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    removeItem: (key) => values.delete(key),
  };
  globalThis.window = {
    location: {
      replace: (path) => {
        assert.equal(values.has("hti_token"), false);
        assert.equal(values.has("hti_user"), false);
        destination = path;
      },
    },
  };
  try {
    auth.logoutAndRedirect();
    assert.equal(destination, "/login");
    assert.equal(values.get("unrelated"), "keep");
  } finally {
    globalThis.window = previousWindow;
    globalThis.localStorage = previousStorage;
  }
});

test("daily Free submits to the existing endpoint and never reaches lesson marking", async () => {
  const rows = [
    {
      id: 100,
      fullName: "Abdisamad",
      admissionNo: "HTI100",
      attendance: null,
      status: "Free",
      remarks: "Released after final exam",
    },
  ];
  const body = entry.buildAttendanceSubmission(
    { ...dailyContext, classSectionId: 2, session: "AfterBreak" },
    rows,
    "",
  );
  await service.markAttendanceV2("daily", body);
  const call = calls.at(-1);
  assert.equal(call.path, "/attendance/daily/mark");
  assert.equal(JSON.parse(call.options.body).classSectionId, 2);
  assert.equal(JSON.parse(call.options.body).records[0].status, "Free");
  const count = calls.length;
  await assert.rejects(service.markAttendanceV2("lesson", body), /daily/);
  assert.equal(calls.length, count);
});
test("student all-Free history shows its count and a dash rate without a no-records state", () => {
  const html = renderToStaticMarkup(
    React.createElement(studentOverview.StudentAttendanceOverview, {
      report: report([
        {
          ...summary,
          Present: 0,
          Absent: 0,
          Late: 0,
          Permission: 0,
          Free: 2,
          recorded: 2,
          eligible: 0,
          percentage: null,
        },
      ]),
      month: "2026-11",
      kind: "daily",
    }),
  );
  assert.match(html, /Free \(F\)/);
  assert.doesNotMatch(html, /No saved daily attendance records|>0%<|NaN/);
});
