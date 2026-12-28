import test from "node:test";
import assert from "node:assert/strict";
import {
  assessmentPayload,
  assessmentDefaults,
  assessmentTotal,
  enabledMaximum,
  validateAssessment,
} from "../src/lib/exam-assessment.ts";

const core = {
  hasTheory: true,
  hasPractical: true,
  hasMonthlyAssessment: true,
  theoryMaxMarks: "40.00",
  practicalMaxMarks: "50.00",
  monthlyAssessmentMaxMarks: "10.00",
};
const scores = { theory: "30", practical: "40", monthly: "8" };

test("missing historical defaults remain missing instead of becoming 100 or a pass mark of zero", () => {
  assert.deepEqual(assessmentDefaults({ hasTheory: true, hasPractical: false }), {
    theoryMaxMarks: undefined,
    practicalMaxMarks: undefined,
    hasMonthlyAssessment: false,
    monthlyAssessmentMaxMarks: undefined,
    passMark: undefined,
  });
});
test("an exam snapshot is read independently of subsequent subject default edits", () => {
  const subject = { ...core, passMark: "40.00" };
  const snapshot = assessmentDefaults(subject);
  subject.theoryMaxMarks = "80.00";
  subject.hasMonthlyAssessment = false;
  assert.equal(snapshot.theoryMaxMarks, 40);
  assert.equal(snapshot.hasMonthlyAssessment, true);
  assert.equal(assessmentDefaults(snapshot).monthlyAssessmentMaxMarks, 10);
});

test("enabled maximum accepts backend decimal strings and excludes disabled monthly allocation", () => {
  assert.equal(enabledMaximum(core), 100);
  assert.equal(enabledMaximum({ ...core, hasMonthlyAssessment: false }), 90);
});
test("Present requires each enabled component, with a useful blank versus zero error", () => {
  for (const component of ["theory", "practical", "monthly"]) {
    assert.match(validateAssessment({ ...scores, [component]: "" }, "Present", core), /required/);
    assert.match(validateAssessment({ ...scores, [component]: "  " }, "Present", core), /required/);
    assert.equal(validateAssessment({ ...scores, [component]: "0" }, "Present", core), undefined);
  }
});
test("zero marks are retained in requests and totals", () => {
  const zero = { theory: "0", practical: "0", monthly: "0" };
  assert.deepEqual(assessmentPayload(zero, "Present", core), {
    theoryMark: 0,
    practicalMark: 0,
    monthlyAssessmentMark: 0,
  });
  assert.equal(assessmentTotal(zero, "Present", core), 0);
});
test("monthly assessment is one supplied score with no averaging", () => {
  assert.equal(assessmentTotal(scores, "Present", core), 78);
  assert.equal(assessmentPayload(scores, "Present", core).monthlyAssessmentMark, 8);
});
test("General subjects send theory only and ignore disabled stale component values", () => {
  const general = { ...core, hasPractical: false, hasMonthlyAssessment: false };
  assert.equal(
    validateAssessment({ ...scores, practical: "999", monthly: "" }, "Present", general),
    undefined,
  );
  assert.deepEqual(assessmentPayload(scores, "Present", general), { theoryMark: 30 });
  assert.equal(assessmentTotal(scores, "Present", general), 30);
});
test("disabled monthly zero is omitted rather than accidentally submitted", () => {
  assert.deepEqual(
    assessmentPayload({ ...scores, monthly: "0" }, "Present", {
      ...core,
      hasMonthlyAssessment: false,
    }),
    { theoryMark: 30, practicalMark: 40 },
  );
});
for (const status of ["Absent", "Exempted"]) {
  test(`${status} omits every score and clears every component in partial corrections`, () => {
    assert.equal(validateAssessment(scores, status, core), undefined);
    assert.deepEqual(assessmentPayload(scores, status, core), {});
    assert.deepEqual(assessmentPayload(scores, status, core, true), {
      theoryMark: null,
      practicalMark: null,
      monthlyAssessmentMark: null,
    });
    assert.equal(assessmentTotal(scores, status, core), null);
  });
}
test("correction clears monthly marks when monthly is disabled", () => {
  assert.deepEqual(
    assessmentPayload(scores, "Present", { ...core, hasMonthlyAssessment: false }, true),
    { theoryMark: 30, practicalMark: 40, monthlyAssessmentMark: null },
  );
});
test("component validation rejects out-of-range and non-finite input", () => {
  for (const [field, value] of [
    ["theory", "41"],
    ["practical", "51"],
    ["monthly", "11"],
    ["monthly", "-1"],
    ["theory", "NaN"],
    ["monthly", "Infinity"],
  ]) {
    const invalid = { ...scores, [field]: value };
    assert.match(validateAssessment(invalid, "Present", core), /between/);
    assert.equal(assessmentTotal(invalid, "Present", core), null);
  }
});
test("fractional marks retain two-decimal totals", () => {
  assert.equal(
    assessmentTotal({ theory: "0.1", practical: "0.2", monthly: "0.3" }, "Present", core),
    0.6,
  );
});
