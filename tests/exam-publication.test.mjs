import test from "node:test";
import assert from "node:assert/strict";
import { canPublishExam, classReady, classPublished } from "../src/lib/exam-publication.ts";

test("one class may publish while another class has missing marks", () => {
  const check = { examId: 11, status: "Open", errors: [{ classId: 27 }] };
  assert.equal(classReady(11, 37, check), true);
  assert.equal(classReady(11, 27, check), false);
  assert.equal(classReady(11, 37, { ...check, errors: [{}] }), false);
  const partial = { status: "Open", resultsPublished: false, publishedClassIds: [37] };
  assert.equal(classPublished(partial, 37), true);
  assert.equal(classPublished(partial, 27), false);
  assert.equal(classPublished(partial), false);
});

const exam = { id: 9, status: "Open", resultsPublished: false };
const readiness = { examId: 9, readyToPublish: true, errors: [] };
test("publishing requires a successful backend readiness decision for the selected exam", () => {
  assert.equal(canPublishExam(exam, readiness, false), true);
  assert.equal(canPublishExam(exam, undefined, false), false);
  assert.equal(canPublishExam(exam, { ...readiness, examId: 8 }, false), false);
  assert.equal(canPublishExam(exam, readiness, true), false);
});
test("missing marks and stale summaries prevent publication even when local totals exist", () => {
  for (const message of ["Missing theory mark", "Calculated result is stale"]) {
    assert.equal(
      canPublishExam(exam, { ...readiness, readyToPublish: false, errors: [{ message }] }, false),
      false,
    );
    assert.equal(canPublishExam(exam, { ...readiness, errors: [{ message }] }, false), false);
  }
});
test("Draft, Published and Closed cannot publish using cached Open readiness", () => {
  for (const status of ["Draft", "Published", "Closed"])
    assert.equal(canPublishExam({ ...exam, status }, readiness, false), false);
  assert.equal(canPublishExam({ ...exam, resultsPublished: true }, readiness, false), false);
});
