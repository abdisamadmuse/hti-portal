import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import { assessmentPayload } from "../src/lib/exam-assessment.ts";

// Exercise the actual services without HTTP, credentials or database writes.
const calls = [];
const response = { message: "backend message", data: { id: 42, status: "Draft" } };
globalThis.__examContractTransport = (path, options) => {
  calls.push({ path, options });
  return Promise.resolve(response);
};
const transportUrl = `data:text/javascript,${encodeURIComponent("export const apiRequest = (...args) => globalThis.__examContractTransport(...args); export const apiBlobRequest = apiRequest;")}`;
async function service(name) {
  const source = await readFile(new URL(`../src/services/${name}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import(
    `data:text/javascript,${encodeURIComponent(outputText.replaceAll('"@/lib/api"', JSON.stringify(transportUrl)))}`
  );
}
const exams = await service("examService");
const marks = await service("examMarkService");
const subjects = await service("examSubjectService");

test("annual template uses class-section IDs and optional explicit exams", async () => {
  await marks.downloadAnnualMarksTemplate({ academicYearId: 7, classId: 2, classSectionId: 8 });
  assert.equal(
    calls.at(-1).path,
    "/exam-marks/annual-template?academicYearId=7&classId=2&classSectionId=8",
  );
  await marks.downloadAnnualMarksTemplate({
    academicYearId: 7,
    classId: 2,
    classSectionId: 8,
    term1ExamId: 11,
    term2ExamId: 12,
  });
  const url = new URL(calls.at(-1).path, "https://example.test");
  assert.equal(url.searchParams.get("term1ExamId"), "11");
  assert.equal(url.searchParams.get("term2ExamId"), "12");
  assert.equal(url.searchParams.has("departmentId"), false);
});

test("annual preview and import send only the file with browser-managed multipart headers", async () => {
  const file = new File(["workbook"], "annual.xlsx");
  for (const [request, path] of [
    [marks.previewAnnualMarksImport, "/exam-marks/annual-import/preview"],
    [marks.importAnnualMarks, "/exam-marks/annual-import/confirm"],
  ]) {
    await request(file);
    const call = calls.at(-1);
    assert.equal(call.path, path);
    assert.equal(call.options.method, "POST");
    assert.equal(call.options.headers, undefined);
    assert.ok(call.options.body instanceof FormData);
    assert.deepEqual([...call.options.body.keys()], ["file"]);
    assert.equal(call.options.body.get("file"), file);
  }
});

test("single-term download, preview and import never request a second exam", async () => {
  const start = calls.length;
  await marks.downloadClassMarksTemplate({ examId: 11, classId: 2 });
  const file = new File(["term one"], "term-one.xlsx");
  await marks.previewClassMarksImport(file);
  await marks.confirmClassMarksImport(file);
  assert.deepEqual(
    calls.slice(start).map((call) => call.path),
    [
      "/exam-marks/class-template?examId=11&classId=2&includeTotals=false",
      "/exam-marks/class-import/preview",
      "/exam-marks/class-import/confirm",
    ],
  );
});

test("exam creation keeps backend envelope and does not send a synthetic workflow status", async () => {
  const input = {
    name: "Term 1",
    academicYearId: 7,
    termId: 8,
    examType: "Final",
    startDate: "2026-11-01",
    endDate: "2026-11-10",
  };
  assert.equal(await exams.createExam(input), response);
  const call = calls.at(-1);
  assert.equal(call.path, "/exams");
  assert.equal(call.options.method, "POST");
  assert.deepEqual(JSON.parse(call.options.body), input);
});
test("Open, readiness, publish and unpublish use the existing distinct endpoints", async () => {
  await exams.updateExamStatus({ id: 42, status: "Open" });
  assert.deepEqual(calls.at(-1), {
    path: "/exams/42/status",
    options: { method: "PATCH", body: '{"status":"Open"}' },
  });
  assert.equal(await exams.getExamReadiness(42), response);
  assert.equal(calls.at(-1).path, "/exams/42/readiness");
  assert.equal(calls.at(-1).options, undefined);
  await exams.publishExamResults(42);
  assert.deepEqual(calls.at(-1), { path: "/exams/42/publish", options: { method: "PATCH" } });
  await exams.unpublishExamResults(42);
  assert.deepEqual(calls.at(-1), { path: "/exams/42/unpublish", options: { method: "PATCH" } });
});
test("snapshot overrides keep the existing exam-subject endpoint and monthly settings", async () => {
  const snapshot = {
    theoryMaxMarks: 60,
    practicalMaxMarks: 30,
    hasMonthlyAssessment: true,
    monthlyAssessmentMaxMarks: 10,
    passMark: 40,
    isActive: true,
  };
  await subjects.updateExamSubject(25, snapshot);
  assert.equal(calls.at(-1).path, "/exam-subjects/25");
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), snapshot);
});
test("marks requests omit disabled monthly scores and retain supplied correction reasons", async () => {
  const score = assessmentPayload({ theory: "0", practical: "", monthly: "9" }, "Present", {
    hasTheory: true,
    hasPractical: false,
    hasMonthlyAssessment: false,
  });
  await marks.saveManualMarks({
    examId: 42,
    classId: 8,
    subjectId: 3,
    marks: [
      { studentId: 10, ...score, markStatus: "Present", remarks: "", reason: "Verified source" },
    ],
  });
  const call = calls.at(-1);
  assert.equal(call.path, "/exam-marks/manual");
  const [row] = JSON.parse(call.options.body).marks;
  assert.equal(row.theoryMark, 0);
  assert.equal(Object.hasOwn(row, "monthlyAssessmentMark"), false);
  assert.equal(row.reason, "Verified source");
  await marks.updateMark(1, {
    monthlyAssessmentMark: null,
    reason: "Exempted",
    markStatus: "Exempted",
  });
  assert.equal(calls.at(-1).path, "/exam-marks/1");
  assert.equal(JSON.parse(calls.at(-1).options.body).monthlyAssessmentMark, null);
});
test("historical previews submit each historical term and its actual metadata separately", async () => {
  const file = new File(["workbook"], "form-one.xlsx");
  for (const termId of [11, 12]) {
    await marks.previewLegacyMarksImport({
      file,
      academicYearId: 5,
      termId,
      examId: termId + 20,
      departmentId: 3,
      classId: 4,
      ngStatus: "Missing",
    });
    const call = calls.at(-1);
    assert.equal(call.path, "/legacy-results/import/preview");
    assert.equal(call.options.body.get("academicYearId"), "5");
    assert.equal(call.options.body.get("termId"), String(termId));
    assert.equal(call.options.body.get("classId"), "4");
    assert.equal(call.options.body.get("ngStatus"), "Missing");
    assert.equal(call.options.body.has("studentId"), false);
  }
});
test("historical confirmation uses historical identity keys, without fabricated registered-student mappings", async () => {
  await marks.commitLegacyMarksImport({
    importToken: "preview-token",
    subjectMappings: [{ excelHeading: "Math", examSubjectId: 25, suggestedExamSubjectId: 25 }],
    studentMappings: [{ row: 2, legacyStudentKey: "LST-EXISTING" }],
    ngStatus: "Absent",
    updateExisting: false,
  });
  const call = calls.at(-1);
  assert.equal(call.path, "/legacy-results/import/commit");
  const body = JSON.parse(call.options.body);
  assert.deepEqual(body.subjectMappings, [{ excelHeading: "Math", examSubjectId: 25 }]);
  assert.deepEqual(body.studentMappings, [{ row: 2, legacyStudentKey: "LST-EXISTING" }]);
  assert.equal(body.updateExisting, false);
});
