import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const dataUrl = source => `data:text/javascript,${encodeURIComponent(source)}`;
async function compile(path, replace = {}) {
  let source = await readFile(new URL(`../src/${path}`, import.meta.url), "utf8");
  source = source.replaceAll("import.meta.env.VITE_API_URL", JSON.stringify("https://portal.test/api"));
  let { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  for (const [specifier, url] of Object.entries(replace)) outputText = outputText.replaceAll(JSON.stringify(specifier), JSON.stringify(url));
  return dataUrl(outputText);
}
const apiUrl = await compile("lib/api.ts");
const users = await import(await compile("lib/users-api.ts", { "./api": apiUrl }));
const modulesUrl = await compile("lib/modules.ts");
const rbac = await import(await compile("lib/rbac.ts", { "@/lib/modules": modulesUrl }));
const form = { fullName: " Attendance Staff ", email: " staff@example.test ", phone: " 5550100 ", password: "test-password", role: "AttendanceTaker", departmentIds: ["3", "8"], attendanceShift: "Afternoon", isActive: true };

test("attendance taker payload sends all departments, the primary department and shift, without a teacher", () => {
  const payload = users.userPayload(form);
  assert.deepEqual(payload.departmentIds, [3, 8]);
  assert.equal(payload.departmentId, 3);
  assert.equal(payload.attendanceShift, "Afternoon");
  assert.equal(payload.teacherId, undefined);
  assert.equal(payload.fullName, "Attendance Staff");
  assert.equal(payload.email, "staff@example.test");
  assert.equal(payload.phone, "5550100");
});

test("department editing preserves existing multi-assignments, handles populated IDs and supports legacy users", () => {
  assert.deepEqual(users.assignedDepartmentIds({ departmentId: 3, departmentIds: [{ id: 3 }, 8, 8] }), [3, 8]);
  assert.deepEqual(users.assignedDepartmentIds({ departmentId: { id: 9 }, departmentIds: [] }), [9]);
  assert.deepEqual(users.assignedDepartmentIds({ departmentId: null }), []);
  assert.deepEqual(users.assignedDepartmentIds({ departmentId: 99, departmentIds: [8, 3] }), [8, 3]);
  assert.equal(users.userPayload({ ...form, departmentIds: ["8"] }, true).departmentId, 8);
});

test("teacher conversion requires a numeric profile and omits attendance settings and blank credentials", () => {
  const teacher = { ...form, role: "Teacher", teacherId: 3, email: "", password: "" };
  assert.deepEqual(users.userPayload(teacher, true), {
    fullName: "Attendance Staff", phone: "5550100", role: "Teacher", teacherId: 3, isActive: true,
  });
  for (const teacherId of [null, 0, -1, "3", 1.5]) {
    assert.throws(() => users.userPayload({ ...teacher, teacherId }, true), /teacher profile/);
  }
  assert.throws(() => users.userPayload(teacher), /password/);
  assert.throws(() => users.userPayload({ ...teacher, email: "5550100" }, true), /email/);
  const accounts = [{ id: 1, teacherId: 3 }, { id: 2, teacher: { id: 4 } }];
  assert.deepEqual([...users.assignedTeachers(accounts, 1)], [4]);
  assert.deepEqual([...users.assignedTeachers(accounts, null)], [3, 4]);
});

test("attendance takers require a department, valid supplied email, password and shift", () => {
  assert.match(users.userFormError({ ...form, departmentIds: [] }), /at least one/);
  assert.throws(() => users.userPayload({ ...form, departmentIds: [] }), /at least one/);
  assert.match(users.userFormError({ ...form, email: "invalid" }), /email/);
  assert.match(users.userFormError({ ...form, password: "short" }), /6 characters/);
  assert.match(users.userFormError({ ...form, attendanceShift: "Night" }), /shift/);
  assert.match(users.userFormError({ ...form, departmentIds: ["invalid"] }), /valid departments/);
});

test("editing keeps passwords unchanged unless supplied and preserves other roles' assignments", () => {
  const edited = users.userPayload({ ...form, password: "", role: "Director", departmentIds: ["8", "3"] }, true);
  assert.equal(Object.hasOwn(edited, "password"), false);
  assert.deepEqual(edited.departmentIds, [8, 3]);
  assert.equal(edited.departmentId, 8);
  assert.equal(edited.role, "Director");
  assert.equal(users.userPayload({ ...form, role: "Director", departmentIds: [] }).departmentId, null);
});

test("users and department requests use the authenticated transport and POST/PUT contracts", async () => {
  const previous = { fetch: globalThis.fetch, window: globalThis.window, localStorage: globalThis.localStorage };
  const calls = [];
  let response = { message: "Saved", data: [] };
  let status = 200;
  globalThis.window = {};
  globalThis.localStorage = { getItem: key => key === "hti_token" ? "superadmin-test-token" : null };
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify(response), { status, headers: { "Content-Type": "application/json" } });
  };
  try {
    response = { data: [{ id: 3, name: "Engineering" }] };
    assert.deepEqual(await users.getUserDepartments(), response.data);
    assert.equal(calls.at(-1).url, "https://portal.test/api/departments");
    response = [{ id: 8, name: "Business" }];
    assert.deepEqual(await users.getUserDepartments(), response);
    response = { message: "Saved", data: [] };
    await users.getUsers();
    assert.equal(calls.at(-1).url, "https://portal.test/api/users");
    await users.saveUser({ id: null, user: form });
    assert.equal(calls.at(-1).options.method, "POST");
    assert.deepEqual(JSON.parse(calls.at(-1).options.body).departmentIds, [3, 8]);
    await users.saveUser({ id: 12, user: { ...form, password: "", isActive: false } });
    assert.equal(calls.at(-1).url, "https://portal.test/api/users/12");
    assert.equal(calls.at(-1).options.method, "PUT");
    assert.equal(JSON.parse(calls.at(-1).options.body).isActive, false);
    assert.equal(Object.hasOwn(JSON.parse(calls.at(-1).options.body), "password"), false);
    await users.setUserStatus({ id: 12, enable: true });
    assert.equal(calls.at(-1).options.method, "PUT");
    assert.deepEqual(JSON.parse(calls.at(-1).options.body), { isActive: true });
    for (const call of calls) assert.equal(call.options.headers.Authorization, "Bearer superadmin-test-token");
    response = { message: "Department access denied" }; status = 403;
    await assert.rejects(users.getUserDepartments(), /Department access denied/);
  } finally {
    globalThis.fetch = previous.fetch;
    if (previous.window === undefined) delete globalThis.window; else globalThis.window = previous.window;
    if (previous.localStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage = previous.localStorage;
  }
});

test("Users menu is available to SuperAdmin and blocked for other dashboard roles", () => {
  assert.equal(rbac.canAccessPath({ role: "SuperAdmin" }, "/users"), true);
  assert.equal(rbac.canAccessPath({ role: "SuperAdmin" }, "/users/12"), true);
  for (const role of ["Director", "DeputyDirector", "StudentAffairs", "HeadDepartment", "AttendanceTaker", "Teacher", "ExamManager"]) {
    assert.equal(rbac.canAccessPath({ role }, "/users"), false, role);
  }
});
