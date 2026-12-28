import test from "node:test";
import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { load, exam, service } from "./exam-test-utils.mjs";
const access = load("lib/rbac", { "@/lib/modules": load("lib/modules") });
test("Opening an exam updates its details and all cached exam lists", () => {
  const client = new QueryClient();
  const draft = { id: 11, status: "Draft" };
  const other = { id: 12, status: "Draft" };
  const all = ["exams", "list", "all"];
  const year = ["exams", "list", "5"];
  client.setQueryData(all, { count: 2, data: [draft, other] });
  client.setQueryData(year, [draft]);
  const opened = { ...draft, status: "Open" };
  exam.syncExam(client, { data: opened });
  assert.deepEqual(client.getQueryData(all), { count: 2, data: [opened, other] });
  assert.deepEqual(client.getQueryData(year), [opened]);
  assert.deepEqual(client.getQueryData(["exams", "details", 11]), { data: opened });
  client.clear();
});
test("Only examination managers and super admins may enter exam management", () => {
  for (const role of [
    "SuperAdmin",
    "ExamManager",
    "Teacher",
    "Director",
    "DeputyDirector",
    "HeadDepartment",
    "StudentAffairs",
    "AttendanceTaker",
  ])
    for (const path of [
      "/exams",
      "/exams/manage",
      "/exams/subjects",
      "/exams/marks-entry",
      "/exams/import-marks",
    ])
      assert.equal(
        access.canAccessPath({ role }, path),
        ["SuperAdmin", "ExamManager"].includes(role),
      );
  assert.equal(access.homeForRole("ExamManager"), "/exams/manage");
});
test("Exam list filters by academic year and resolves term IDs", () => {
  assert.equal(service.getExams({ academicYearId: "2" }).path, "/exams?academicYearId=2");
  assert.equal(exam.label({ _id: 1 }, [{ id: 1, name: "Term 1" }]), "Term 1");
});
test("Create and edit allow only the selected year's terms and permitted fields", () => {
  const refs = {
    years: [{ _id: 1 }],
    terms: [
      { id: 2, academicYearId: { _id: 1 } },
      { id: 3, academicYearId: 2 },
    ],
  };
  const data = {
    academic: "1",
    term: "2",
    name: "  Final  ",
    type: "Final",
    start: "2026-12-10",
    end: "2026-12-20",
  };
  const create = exam.saveDraft(undefined, refs, data);
  assert.deepEqual(create, {
    method: "POST",
    path: "/exams",
    body: {
      name: "Final",
      academicYearId: 1,
      termId: 2,
      examType: "Final",
      startDate: data.start,
      endDate: data.end,
    },
  });
  assert.deepEqual(exam.saveDraft({ _id: 7, status: "Draft" }, refs, data), {
    ...create,
    method: "PUT",
    path: "/exams/7",
  });
  for (const change of [
    { term: "3" },
    { type: "invalid" },
    { name: " " },
    { academic: "2" },
    { end: "2026-12-01" },
  ])
    assert.throws(() => exam.saveDraft(undefined, refs, { ...data, ...change }));
  assert.throws(() => exam.saveDraft({ id: 7, status: "Open" }, refs, data));
});
test("Only permitted transitions, no generic publication or deletion outside Draft", () => {
  for (const [status, action, target] of [
    ["Draft", "Open Exam", "Open"],
    ["Open", "Close Exam", "Closed"],
    ["Open", "Return to Draft", "Draft"],
    ["Closed", "Reopen Exam", "Open"],
  ])
    assert.deepEqual(exam.transition({ id: 4, status }, action), {
      path: "/exams/4/status",
      method: "PATCH",
      body: { status: target },
    });
  assert.deepEqual(exam.transition({ _id: 4, status: "Published" }, "Unpublish Results"), {
    path: "/exams/4/unpublish",
    method: "PATCH",
    body: undefined,
  });
  assert.equal(exam.transition({ id: 4, status: "Draft" }, "Delete Exam").method, "DELETE");
  for (const status of ["Published", "Open", "Closed"])
    assert.throws(() => exam.transition({ id: 4, status }, "Delete Exam"));
  assert.throws(() => exam.transition({ id: 4, status: "Open" }, "Publish"));
});
