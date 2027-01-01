import test from "node:test";
import assert from "node:assert/strict";
import { load, exam, transport } from "./exam-test-utils.mjs";
const cfg = load("lib/exam-configuration", {
  "./exam-api": exam,
  "./exam-assessment": load("lib/exam-assessment"),
});
const api = load("services/examSubjectService", { "@/lib/api": transport });
const target = { _id: 4, departmentId: { _id: 5 }, academicYearId: 7, isActive: true };
const general = {
  id: 6,
  isActive: true,
  subjectType: "General",
  hasTheory: true,
  hasPractical: false,
  theoryMaxMarks: "70.15",
  passMark: "0",
  practicalMaxMarks: 20,
  hasMonthlyAssessment: true,
  monthlyAssessmentMaxMarks: "29.85",
};
const core = { ...general, subjectType: "Core", departmentId: 5, hasPractical: true };
test("Form Two combines four general and four department subjects without class assignments", () => {
  const common = [1, 2, 3, 4].map((id) => ({ ...general, id }));
  const agriculture = ["HAM", "ASA", "WBL", "ENV"].map((code, i) => ({
    ...core,
    code,
    id: 10 + i,
    departmentId: i ? { id: 5 } : null,
  }));
  const other = { ...core, id: 20, departmentId: 8 };
  const catalog = [...common, agriculture[1], other];
  const subjects = cfg.assignmentCatalog(
    catalog,
    [...agriculture, other, { ...core, id: 21, isActive: false }],
    5,
  );
  assert.deepEqual(
    subjects.filter((s) => cfg.eligible(s, target, 7)).map(exam.id),
    [1, 2, 3, 4, 11, 10, 12, 13],
  );
  const mechanic = { ...target, departmentId: 8 };
  assert.deepEqual(
    subjects.filter((s) => cfg.eligible(s, mechanic, 7)).map(exam.id),
    [1, 2, 3, 4, 20],
  );
  assert.deepEqual(cfg.assignmentCatalog(catalog, [], 5), catalog);
});
const saved = {
  ...general,
  id: 101,
  subjectId: { id: 6 },
  departmentId: 5,
  classId: 4,
  totalMaxMarks: "100.00",
};
test("Enabled components and decimal strings determine totals, including a zero pass mark", () => {
  assert.equal(cfg.validate(general).total, 100);
  assert.equal(cfg.validate(core).total, 120);
  assert.equal(cfg.percentage(general), "0%");
  assert.equal(cfg.percentage({ ...core, passMark: 60 }), "50%");
  const off = { ...general, hasMonthlyAssessment: false };
  assert.equal(cfg.validate(off).total, 70.15);
  assert.deepEqual(cfg.payload(off), {
    hasTheory: true,
    hasPractical: false,
    practicalMaxMarks: 0,
    isActive: true,
    theoryMaxMarks: 70.15,
    hasMonthlyAssessment: false,
    monthlyAssessmentMaxMarks: 29.85,
    passMark: 0,
  });
});
test("Reject invalid maximums, missing defaults and invalid pass marks", () => {
  for (const value of ["", " ", null, undefined, -1, "0.123", "2a", Infinity]) {
    assert.equal(cfg.validate({ ...core, passMark: value }).valid, false);
    assert.equal(cfg.validate({ ...core, theoryMaxMarks: value }).valid, false);
  }
  for (const patch of [
    { practicalMaxMarks: 0 },
    { monthlyAssessmentMaxMarks: 0 },
    { theoryMaxMarks: 0 },
    { passMark: 120.01 },
  ])
    assert.throws(() => cfg.payload({ ...core, ...patch }));
});
test("General, Core, academic year, active and duplicate eligibility", () => {
  assert(cfg.eligible(core, target, 7));
  assert(cfg.eligible(general, { ...target, departmentId: 8 }, 7));
  assert(!cfg.eligible(core, { ...target, departmentId: 8 }, 7));
  assert(!cfg.eligible(core, target, 8));
  assert(!cfg.eligible({ ...core, isActive: false }, target, 7));
  assert(!cfg.eligible(core, { ...target, isActive: false }, 7));
  assert.equal(
    cfg.plan(target, 6, saved, general, 7, [{ ...saved, isActive: false }]).reason,
    "Already Assigned",
  );
  assert.equal(cfg.plan(target, 6, saved, core, 7, []).reason, "");
  assert.match(cfg.plan(target, 6, core, general, 7, []).reason, /Incompatible/);
});
test("Counts distinguish classes, departments, active totals and repeated subjects", () => {
  const list = [
    saved,
    { ...saved, classId: { _id: 8 }, departmentId: { id: 5 } },
    { ...saved, classId: 9, departmentId: 7, isActive: false },
  ];
  assert.deepEqual(cfg.summary(list), {
    Departments: 2,
    Classes: 3,
    "Subject assignments": 3,
    Active: 2,
    Inactive: 1,
  });
  assert.deepEqual(cfg.totals(list), [140.3, 0, 59.7, 200]);
  assert.equal(cfg.issues(saved).length, 0);
  assert(cfg.issues({ ...saved, passMark: null }).length);
});
test("Copy preserves stored values and uses only individual configuration endpoints", () => {
  const item = cfg.plan(
    { ...target, _id: 10 },
    6,
    saved,
    { ...general, theoryMaxMarks: 50 },
    7,
    [],
  );
  assert.equal(item.reason, "");
  const request = api.createExamSubject(9, {
    classId: 10,
    subjectId: 6,
    ...cfg.payload(item.settings),
  });
  assert.equal(request.path, "/exams/9/subjects");
  assert.equal(request.body.theoryMaxMarks, 70.15);
  assert.equal(request.body.hasPractical, false);
  assert.equal(request.body.practicalMaxMarks, 0);
  for (const key of ["totalMaxMarks", "departmentId"]) assert(!(key in request.body));
  assert.equal(api.getExamSubjectById(saved.id).path, "/exam-subjects/101");
  assert.deepEqual(api.updateExamSubject(saved.id, { isActive: false }), {
    path: "/exam-subjects/101",
    method: "PUT",
    body: { isActive: false },
  });
  assert.equal(api.deleteExamSubject(saved.id).path, "/exam-subjects/101");
});
test("Sequential processing skips duplicates and isolates failed assignments for retry", async () => {
  const items = [1, 2, 3].map((key) => ({ key, reason: key === 2 ? "Already Assigned" : "" }));
  const calls = [],
    progress = [];
  const result = await cfg.savePlans(
    items,
    async (item) => {
      calls.push(item.key);
      if (item.key === 3) throw Error("Backend validation");
    },
    (n) => progress.push(n),
  );
  assert.deepEqual(
    result.map((r) => r.state),
    ["saved", "duplicate", "failed"],
  );
  assert.equal(result[2].message, "Backend validation");
  assert.deepEqual(progress, [1, 2, 3]);
  await cfg.savePlans(
    items.filter((i) => result.some((r) => r.key === i.key && r.state === "failed")),
    async (i) => calls.push(i.key),
    () => {},
  );
  assert.deepEqual(calls, [1, 3, 3]);
});

test("Core defaults use an independent practical switch and retain the department", () => {
  const form = {
    ...core,
    name: " Networking ",
    code: "net",
    departmentId: "5",
    hasPractical: false,
    theoryMaxMarks: "70",
    monthlyAssessmentMaxMarks: "30",
    passMark: "50",
  };
  assert.deepEqual(cfg.subjectPayload(form), {
    name: "Networking",
    code: "NET",
    subjectType: "Core",
    departmentId: 5,
    hasTheory: true,
    hasPractical: false,
    theoryMaxMarks: 70,
    practicalMaxMarks: 0,
    hasMonthlyAssessment: true,
    monthlyAssessmentMaxMarks: 30,
    passMark: 50,
    isActive: true,
  });
  assert.throws(() => cfg.subjectPayload({ ...form, departmentId: "none" }));
  assert.throws(() => cfg.subjectPayload({ ...form, hasPractical: true, practicalMaxMarks: 0 }));
  const standard = cfg.subjectPayload({
    ...form,
    theoryMaxMarks: 100,
    hasMonthlyAssessment: false,
  });
  assert.equal(cfg.validate(standard).total, 100);
  assert.equal(cfg.validate({ ...standard, passMark: 101 }).valid, false);
  const generalInput = cfg.subjectPayload({ ...form, subjectType: "General", hasPractical: true });
  assert.equal(generalInput.departmentId, null);
  assert.equal(generalInput.hasPractical, false);
  assert.equal(generalInput.practicalMaxMarks, 0);
  assert(cfg.differentMode({ hasPractical: true }, form));
});
test("Combining keeps optional monthly marks separate and never mutates a saved snapshot", () => {
  const snapshot = Object.freeze({
    ...core,
    theoryMaxMarks: "40.25",
    practicalMaxMarks: "29.75",
    monthlyAssessmentMaxMarks: "30",
    passMark: 50,
  });
  assert.equal(cfg.validate(snapshot).total, 100);
  assert.equal(cfg.validate({ ...snapshot, hasMonthlyAssessment: false }).total, 70);
  const next = cfg.combinedSettings(snapshot, true);
  assert.equal(next.theoryMaxMarks, 70);
  assert.equal(cfg.validate(next).total, 100);
  assert.equal(cfg.payload(next).practicalMaxMarks, 0);
  assert.equal(cfg.payload(next).hasPractical, false);
  assert.equal(cfg.validate(cfg.combinedSettings(snapshot, false)).total, 70.25);
  assert.equal(snapshot.hasPractical, true);
  assert.equal(cfg.payload(snapshot).practicalMaxMarks, 29.75);
  assert.equal(cfg.payload(snapshot).hasPractical, true);
});
test("Assessment headings reflect combined, separate and mixed marks", () => {
  const { marksColumns, maximumLabel } = load("lib/exam-assessment");
  assert.equal(marksColumns([general]).first, "Exam Marks");
  assert.equal(marksColumns([general]).components.length, 2);
  assert.equal(marksColumns([core]).first, "Theory");
  assert.equal(marksColumns([core, general]).first, "Exam/Theory");
  assert.equal(marksColumns([core, general]).components.length, 3);
  assert.equal(maximumLabel("theoryMaxMarks", false), "Exam Maximum Marks");
  assert.equal(maximumLabel("theoryMaxMarks", true), "Theory Maximum Marks");
});

test("Exam eligibility includes unassigned department subjects", () => {
  const formTwo = { id: 40, departmentId: { id: 5 } };
  assert(cfg.subjectAppliesToClass(general, formTwo));
  assert(cfg.subjectAppliesToClass(core, formTwo));
  assert(!cfg.subjectAppliesToClass({ ...core, departmentId: 8 }, formTwo));
  assert(cfg.subjectAppliesToClass({ ...core, isActive: false }, formTwo));
});

test("Class filter excludes other forms and deduplicates subjects across exams", () => {
  assert.equal(api.getClassExamSubjects(40).path, "/exam-subjects?classId=40&isActive=true");
  const row = { classId: 40, departmentId: 5, subjectId: 8, isActive: true };
  const assignments = [
    row,
    { ...row, classId: { _id: 40 }, subjectId: { id: 8 } },
    { ...row, classId: 41, subjectId: 9 },
    { ...row, isActive: false, subjectId: 10 },
  ];
  assert.deepEqual([...cfg.classSubjectIds(assignments, 40)], [8]);
  assert.equal(cfg.classSubjectIds(assignments, 42).size, 0);
});
