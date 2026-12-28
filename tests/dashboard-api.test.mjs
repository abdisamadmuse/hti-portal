import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { attendanceWeek, moveAttendanceWeek } from "../src/lib/attendance-week.ts";
import { localSchoolDate } from "../src/lib/dashboard-summary.ts";

const dataUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;
async function compile(path, replacements = {}, stubs = false) {
  let source = await readFile(new URL(`../src/${path}`, import.meta.url), "utf8");
  if (path === "lib/api.ts")
    source = source.replace("import.meta.env.VITE_API_URL", '"https://configured.example/api"');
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
    if (!url && ["react", "react/jsx-runtime"].includes(specifier))
      url = import.meta.resolve(specifier);
    if (!url && stubs) {
      const names =
        node.importClause?.namedBindings?.elements?.map(
          (e) => e.propertyName?.text || e.name.text,
        ) ?? [];
      url = dataUrl(
        `import React from ${JSON.stringify(import.meta.resolve("react"))};\n` +
          names
            .map(
              (name) =>
                `export const ${name} = (props) => { ${name === "BarChart" ? "globalThis.__chartPoints = props.data;" : ""} return React.createElement('div', {className: props.className}, props.children); };`,
            )
            .join("\n"),
      );
    }
    if (url) outputText = outputText.replace(JSON.stringify(specifier), JSON.stringify(url));
  }
  return dataUrl(outputText);
}
const apiUrl = await compile("lib/api.ts");
const serviceUrl = await compile("lib/dashboard-api.ts", {
  "@/lib/api": apiUrl,
  "@/lib/students-api": dataUrl(
    "export const getStudents = () => { throw new Error('Student list must not be fetched'); };",
  ),
  "@/lib/dashboard-summary": dataUrl(
    "export const collectPages = () => { throw new Error('Pagination must not be used'); };",
  ),
});
const { getDashboard } = await import(serviceUrl);
const filters = {
  date: "2026-10-31",
  session: "BeforeBreak",
  trendSession: "AfterBreak",
  weekStart: "2026-10-31",
};
const sampleDay = {
  date: "2026-10-31",
  session: "BeforeBreak",
  counts: { Present: 24, Absent: 3, Late: 2, Permission: 1 },
  recorded: 30,
  percentages: { Present: 80, Absent: 10, Late: 6.7, Permission: 3.3 },
  presentPercentage: 80,
  hasData: true,
};
const sample = {
  filters: {
    ...filters,
    weekEnd: "2026-11-04",
    departmentIds: [5],
    timezone: "Africa/Nairobi",
    academicYearId: null,
  },
  students: {
    total: 777,
    vocational: { total: 555, male: 333, female: 222 },
    secondary: { total: 222, male: 111, female: 111 },
    other: { total: 0 },
  },
  departments: [
    {
      id: 5,
      name: "Information Technology",
      code: "ICT",
      total: 30,
      vocational: 20,
      secondary: 10,
      other: 0,
      classes: [
        { id: 10, name: "Form Two", shift: "Morning", academicYearId: 2026, total: 20 },
        { id: 11, name: "Form Two", shift: "Afternoon", academicYearId: 2026, total: 0 },
      ],
    },
    {
      id: 6,
      name: "Empty department",
      total: 0,
      vocational: 0,
      secondary: 0,
      other: 0,
      classes: [],
    },
  ],
  todayAttendance: sampleDay,
  weeklyAttendance: attendanceWeek("2026-10-31").map((day) => ({
    ...sampleDay,
    date: day.date,
    dayName: `API ${day.day}`,
  })),
  upcomingActivities: [],
  upcomingActivitiesAvailable: false,
};

test("summary request reads response.data, uses configured transport/token and omits the all-years filter", async () => {
  const previousFetch = globalThis.fetch;
  const previousWindow = globalThis.window;
  globalThis.window = {};
  globalThis.localStorage = { getItem: (key) => (key === "hti_token" ? "test-token" : null) };
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ data: sample }));
  };
  try {
    const controller = new AbortController();
    const data = await getDashboard(filters, controller.signal);
    assert.equal(data.students.total, 777);
    assert.equal(calls.length, 1);
    const url = new URL(calls[0].url);
    assert.equal(url.origin, "https://configured.example");
    assert.equal(url.pathname, "/api/dashboard");
    assert.equal(url.searchParams.has("academicYearId"), false);
    assert.equal(url.searchParams.has("departmentId"), false);
    assert.equal(url.searchParams.get("date"), "2026-10-31");
    assert.equal(url.searchParams.get("session"), "BeforeBreak");
    assert.equal(url.searchParams.get("trendSession"), "AfterBreak");
    assert.equal(calls[0].options.headers.Authorization, "Bearer test-token");
    assert.equal(calls[0].options.signal, controller.signal);
    await getDashboard({ ...filters, academicYearId: 2026 });
    assert.equal(new URL(calls[1].url).searchParams.get("academicYearId"), "2026");
  } finally {
    globalThis.fetch = previousFetch;
    globalThis.window = previousWindow;
    delete globalThis.localStorage;
  }
});

test("summary propagates HTTP errors and cancels the supplied request signal", async () => {
  const previousFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: "Invalid week start" }), { status: 400 });
    await assert.rejects(getDashboard(filters), /Invalid week start/);
    globalThis.fetch = (_url, { signal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener("abort", () => reject(new DOMException("Cancelled", "AbortError"))),
      );
    const controller = new AbortController();
    const pending = getDashboard(filters, controller.signal);
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  } finally {
    globalThis.fetch = previousFetch;
  }
});

const queryStub = dataUrl(
  "export const useQuery = options => globalThis.__dashboardQuery(options);",
);
const summaryUrl = await compile("lib/dashboard-summary.ts");
const weeklyUrl = await compile(
  "components/dashboard/WeeklyAttendanceTrend.tsx",
  { "@/lib/attendance-week": await compile("lib/attendance-week.ts") },
  true,
);
const tableUrl = await compile("components/dashboard/ProgramDataTable.tsx", {}, true);
const demoUrl = await compile("lib/dashboard-demo.ts", {
  "./attendance-week": await compile("lib/attendance-week.ts"),
  "./dashboard-mock": await compile("lib/dashboard-mock.ts"),
});
const { shouldShowDashboardDemo, createDashboardDemo } = await import(demoUrl);
const pageUrl = await compile(
  "components/dashboard/DashboardPage.tsx",
  {
    "@tanstack/react-query": queryStub,
    "@/lib/dashboard-api": serviceUrl,
    "@/lib/dashboard-demo": demoUrl,
    "@/lib/dashboard-summary": summaryUrl,
    "@/lib/attendance-week": await compile("lib/attendance-week.ts"),
    "@/lib/auth": dataUrl(
      "export const getStoredUser = () => ({ id: 1, fullName: 'Test Admin', role: 'SuperAdmin' });",
    ),
    "@/lib/rbac": dataUrl("export const canAccessPath = () => true;"),
    "@/components/students/StudentYearContext": dataUrl(
      "export const useStudentYear = () => ({ yearFilter: globalThis.__dashboardYear ?? 'all', setYearFilter: () => {} });",
    ),
    "./WeeklyAttendanceTrend": weeklyUrl,
    "./ProgramDataTable": tableUrl,
  },
  true,
);
const { DashboardPage } = await import(pageUrl);
function renderDashboard(data, state = {}) {
  globalThis.__dashboardQueries = [];
  globalThis.__dashboardQuery = (options) => {
    globalThis.__dashboardQueries.push(options);
    if (options.queryKey[0] === "dashboard-performance")
      return { data: { top: [], departments: new Map() } };
    const metadata =
      options.queryKey[0] === "academic-years"
        ? [{ id: 2026, name: "2026-2027", isActive: true }]
        : [];
    return options.queryKey[0] === "dashboard"
      ? { data, isPending: false, isFetching: false, error: null, refetch() {}, ...state }
      : { data: { data: metadata }, isError: false };
  };
  return renderToStaticMarkup(React.createElement(DashboardPage));
}
test("dashboard renders server totals and one section for each requested summary", () => {
  const html = renderDashboard(sample);
  for (const text of [
    "777",
    "555",
    "333",
    "222",
    "111",
    "Information Technology",
    "Empty department",
    "Form Two",
    "Permission",
    "6.7%",
    "3.3%",
    "View report",
  ])
    assert.ok(html.includes(text), text);
  for (const heading of [
    "Enrollment by Class",
    "Top Performing Students",
    "Department Performance Overview",
    "Attendance Overview",
  ])
    assert.equal(html.split(heading).length, 2);
  assert.equal((html.match(/class="ad-kpi /g) ?? []).length, 4);
  assert.doesNotMatch(html, /Demo preview|Preview data/);
  assert.equal(
    globalThis.__dashboardQueries.filter((query) => query.queryKey[0] === "dashboard").length,
    1,
  );
  assert.equal(
    globalThis.__dashboardQueries.some((query) =>
      ["students", "classes", "programs", "attendance"].includes(query.queryKey[0]),
    ),
    false,
  );
  const requested = globalThis.__dashboardQueries.find((q) => q.queryKey[0] === "dashboard")
    .queryKey[1];
  assert.equal(requested.date, localSchoolDate());
  assert.equal(requested.weekStart, attendanceWeek(localSchoolDate())[0].date);
  assert.equal("departmentId" in requested, false);
});
test("weekly bars cover Saturday through Wednesday with recorded counts and rates", () => {
  const html = renderDashboard({
    ...sample,
    weeklyAttendance: attendanceWeek(localSchoolDate()).map(({ date }) => ({ ...sampleDay, date })),
  });
  for (const name of ["Sat", "Sun", "Mon", "Tue", "Wed"]) assert.ok(html.includes(name));
  assert.equal((html.match(/class="ad-bar"/g) ?? []).length, 5);
  assert.match(html, /Late 2/);
  assert.match(html, /Permission 1/);
  assert.match(html, /80%/);
  assert.equal(moveAttendanceWeek("2026-10-31", 1), "2026-11-07");
  assert.equal(moveAttendanceWeek("2026-10-31", -1), "2026-10-24");
});
test("no-data attendance shows its empty state without converting null percentages to zero", () => {
  const empty = {
    ...sampleDay,
    counts: { Present: 0, Absent: 0, Late: 0, Permission: 0 },
    recorded: 0,
    percentages: { Present: null, Absent: null, Late: null, Permission: null },
    presentPercentage: null,
    hasData: false,
  };
  const html = renderDashboard({
    ...sample,
    todayAttendance: empty,
    weeklyAttendance: [{ ...empty, dayName: "Sabti" }],
  });
  assert.match(html, /No attendance recorded for this week/);
  assert.doesNotMatch(html, />0%<|>0\.0%<|NaN/);
});
test("loading and errors hide metrics and expose retry, while backend percentages remain authoritative", () => {
  assert.match(renderDashboard(undefined, { isPending: true }), /Loading dashboard/);
  const errorHtml = renderDashboard(undefined, { error: new Error("Dashboard unavailable") });
  assert.match(errorHtml, /Dashboard unavailable/);
  assert.match(errorHtml, /Retry/);
  const html = renderDashboard({
    ...sample,
    todayAttendance: {
      ...sampleDay,
      presentPercentage: 12.34,
      percentages: { ...sampleDay.percentages, Present: 12.34 },
    },
  });
  assert.match(html, /12\.3%/);
});

const emptyAttendance = {
  ...sampleDay,
  counts: { Present: 0, Absent: 0, Late: 0, Permission: 0 },
  recorded: 0,
  percentages: { Present: null, Absent: null, Late: null, Permission: null },
  presentPercentage: null,
  hasData: false,
};
const emptyDashboard = {
  ...sample,
  students: {
    total: 0,
    male: 0,
    female: 0,
    vocational: { total: 0, male: 0, female: 0 },
    secondary: { total: 0, male: 0, female: 0 },
    other: { total: 0, male: 0, female: 0 },
  },
  departments: [],
  todayAttendance: emptyAttendance,
  weeklyAttendance: sample.weeklyAttendance.map((day) => ({
    ...emptyAttendance,
    date: day.date,
    dayName: day.dayName,
  })),
};
test("empty all-years dashboard shows empty states without demo data", () => {
  assert.equal(shouldShowDashboardDemo(emptyDashboard, "all", false, null), true);
  const before = JSON.stringify(emptyDashboard);
  const html = renderDashboard(emptyDashboard);
  assert.doesNotMatch(html, /Demo data|1,520/);
  assert.match(html, /No active enrollment/);
  assert.equal(JSON.stringify(emptyDashboard), before);
  const real = renderDashboard(sample);
  assert.doesNotMatch(real, /Demo data/);
  assert.match(real, /777/);
  const fixture = createDashboardDemo(emptyDashboard, filters);
  assert.equal(fixture.weeklyAttendance[0].session, "AfterBreak");
  assert.equal(fixture.todayAttendance.session, "BeforeBreak");
  fixture.departments.forEach((row) =>
    assert.equal(
      row.classes.reduce((n, c) => n + c.total, 0),
      row.total,
    ),
  );
});
test("demo never masks errors, loading, a filtered empty year or saved attendance without active enrollment", () => {
  assert.equal(shouldShowDashboardDemo(emptyDashboard, "2026", false, null), false);
  assert.equal(shouldShowDashboardDemo(emptyDashboard, "all", true, null), false);
  assert.equal(shouldShowDashboardDemo(emptyDashboard, "all", false, new Error("Failed")), false);
  assert.equal(
    shouldShowDashboardDemo({ ...emptyDashboard, todayAttendance: sampleDay }, "all", false, null),
    false,
  );
  assert.equal(
    shouldShowDashboardDemo(
      { ...emptyDashboard, weeklyAttendance: sample.weeklyAttendance },
      "all",
      false,
      null,
    ),
    false,
  );
  assert.equal(shouldShowDashboardDemo(sample, "all", false, null), false);
  assert.doesNotMatch(
    renderDashboard(emptyDashboard, { error: new Error("API unavailable") }),
    /Demo data/,
  );
  globalThis.__dashboardYear = "2026";
  try {
    assert.doesNotMatch(renderDashboard(emptyDashboard), /Demo data/);
  } finally {
    delete globalThis.__dashboardYear;
  }
});

test("daily dashboard includes Free and retains a null backend rate for all-Free sessions", () => {
  const attendance = {
    ...sampleDay,
    counts: { Present: 0, Absent: 0, Late: 0, Permission: 0, Free: 2 },
    recorded: 2,
    percentages: { Present: null, Absent: null, Late: null, Permission: null, Free: null },
    presentPercentage: null,
    hasData: true,
  };
  const html = renderDashboard({ ...sample, todayAttendance: attendance });
  assert.match(html, /Free/);
  assert.doesNotMatch(html, />0%<|NaN|No records/);
});

test("published results produce a five-student ranking and weighted department trends", async () => {
  const perfUrl = await compile("lib/dashboard-performance.ts", {}, true);
  const { summarizeScores } = await import(perfUrl);
  const scores = Array.from({ length: 6 }, (_, i) => ({
    student: i + 1,
    name: "Student " + i,
    department: 1,
    exam: 1,
    passed: 1,
    failed: 0,
    sum: 90 - i,
    count: 1,
  }));
  scores.push({ ...scores[0], exam: 2, sum: 0, passed: 0, failed: 1 });
  const { top, departments } = summarizeScores(scores);
  assert.equal(top.length, 5);
  assert.equal(top[0].key, 2);
  assert.equal(top[0].score, 89);
  assert.equal(departments.get(1).count, 7);
  assert.equal(departments.get(1).failed, 1);
  assert.deepEqual([...departments.get(1).trend.keys()], [1, 2]);
});
