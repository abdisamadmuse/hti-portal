import test from "node:test";
import assert from "node:assert/strict";
import { exam, load } from "./exam-test-utils.mjs";
const m = load("lib/marks-entry", {
  "./exam-api": exam,
  "./exam-assessment": load("lib/exam-assessment"),
});
const excel = load("lib/marks-import", {
  "./exam-api": exam,
  "./annual-marks": load("lib/annual-marks"),
});
const c = { hasTheory: true, theoryMaxMarks: 70, passMark: 40, totalMaxMarks: 70 };
const d = { ...m.baseline(), theory: "40" };
test("Marks Entry keeps valid subjects when a class has missing subject references", () => {
  const selection = m.marksSearch({ year: 5, term: 4, examId: 11, department: 2, classId: 27 });
  const valid = [{ classId: 27, subjectId: { id: 7, code: "ENG" } }, { classId: 27, subjectId: 8 }];
  const result = m.classAssignments([
    ...valid,
    { classId: 27, subjectId: null },
    { classId: 27 },
    { classId: 28, subjectId: null },
  ], selection.classId);
  assert.deepEqual(result, { subjects: valid, missing: 2 });
});
test("Four assessment layouts include only enabled fields and use configured pass marks", () => {
  for (const hasPractical of [false, true])
    for (const hasMonthlyAssessment of [false, true]) {
      const config = {
        ...c,
        hasPractical,
        hasMonthlyAssessment,
        practicalMaxMarks: 20,
        monthlyAssessmentMaxMarks: 10,
        totalMaxMarks: 70 + 20 * hasPractical + 10 * hasMonthlyAssessment,
      };
      const row = m.markRow({ id: 1 }, { ...d, practical: "0", monthly: "0" }, config);
      const data = m.entryPayload(row, config);
      assert.equal(data.theoryMark, 40);
      assert.equal("practicalMark" in data, hasPractical);
      assert.equal("monthlyAssessmentMark" in data, hasMonthlyAssessment);
      assert.equal(row.result, "Pass");
      assert.equal(row.percentage, 4000 / config.totalMaxMarks);
      assert.equal(m.components(config)[0].title, hasPractical ? "Theory" : "Exam Marks");
    }
});
test("Zero, blanks, range, decimals and attendance remain distinct", () => {
  assert.equal(m.markRow({ id: 1 }, undefined, c).result, "Pending");
  assert.equal(m.inspect({ ...d, theory: "0" }, c).result, "Fail");
  assert(m.inspect({ ...d, theory: "39.99" }, c).valid);
  for (const theory of ["", "-1", "70.01", "1.123", "NaN"])
    assert.equal(m.inspect({ ...d, theory }, c).result, "Pending");
  for (const status of ["Absent", "Exempted"])
    assert.deepEqual(m.entryPayload(m.markRow({ id: 1 }, { ...d, status }, c), c), {
      markStatus: status,
    });
  const pending = m.markRow({ id: 1 }, d, {
    ...c,
    hasMonthlyAssessment: true,
    monthlyAssessmentMaxMarks: 20,
  });
  assert.throws(() => m.entryPayload(pending, c));
});
test("Correction requires a reason, clears existing scores and skips disabled fields", () => {
  const s = { id: 5, mark: { id: 88, resultStatus: "Pass", theoryMark: 65 } };
  assert.equal(m.baseline(s.mark).status, "Present");
  assert(m.markRow(s, d, c).invalid);
  assert.deepEqual(
    m.entryPayload(m.markRow(s, { ...d, status: "Absent", reason: "Review" }, c), c),
    { markStatus: "Absent", reason: "Review", theoryMark: null },
  );
});
test("Pasted rows follow student IDs and cannot overflow or duplicate the roster", () => {
  const rows = [11, 5].map((id) => m.markRow({ id }, undefined, c));
  const patch = m.pasteEdits("0\r\n41.25", rows, 0, 0, c);
  assert.equal(patch[11].theory, "0");
  assert.equal(patch[5].theory, "41.25");
  assert.throws(() => m.pasteEdits("1\t2", rows, 0, 0, c));
  assert.throws(() => m.checkSheet({ students: [{ id: 2 }, { _id: 2 }] }, {}), /duplicate/);
  for (const status of ["Draft", "Closed", "Published"]) assert(!m.canEnter({ status }));
  assert(!m.canEnter({ status: "Open", resultsPublished: true }));
});
test("Import requires matching workbook context, valid flags and no errors in either term", () => {
  const ctx = { examId: 1, term2ExamId: 2, classId: 4, subjectId: 5, mode: "single" };
  const part = {
    valid: true,
    exam: { id: 1 },
    configuration: { classId: 4, subjectId: 5 },
    summary: { errors: 0 },
    errors: [],
  };
  assert.equal(excel.validatePreview(part, ctx), "");
  for (const change of [
    { valid: false },
    { errors: [{}] },
    { summary: { errors: 1 } },
    { exam: { id: 2 } },
    { configuration: { classId: 3, subjectId: 5 } },
  ])
    assert(excel.validatePreview({ ...part, ...change }, ctx));
  const first = { valid: true, exam: { id: 1 }, class: { id: 4 }, errors: [] };
  const second = { ...first, exam: { id: 2 } };
  assert.equal(excel.validatePreview(first, { ...ctx, mode: "class" }), "");
  const annual = (terms) =>
    excel.validatePreview({ valid: true, terms }, { ...ctx, mode: "annual" });
  assert.equal(annual([first, second]), "");
  assert(annual([first, { ...second, valid: false }]));
  assert(annual([first, { ...second, errors: [{}] }]));
  assert(annual([second, first]));
  assert(annual([first]));
  for (const files of [
    [],
    [{ name: "x.xls", size: 1 }],
    [{ name: "x.xlsx", size: 10485761 }],
    [{}, {}],
  ])
    assert(excel.fileProblem(files));
});
test("Draft allows scoped template downloads without allowing marks entry", () => {
  const draft = { status: "Draft" };
  const open = { status: "Open" };
  for (const mode of ["single", "class"]) {
    assert(m.canDownloadTemplate(draft, mode));
    assert(!m.canDownloadTemplate({ status: "Closed" }, mode));
    assert(!m.canDownloadTemplate({ status: "Published" }, mode));
  }
  assert(!m.canEnter(draft));
  assert(!m.canDownloadTemplate(draft, "annual", open));
  assert(!m.canDownloadTemplate(open, "annual", draft));
  assert(m.canDownloadTemplate(open, "annual", open));
});
