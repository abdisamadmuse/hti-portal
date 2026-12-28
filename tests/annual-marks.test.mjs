import test from "node:test";
import assert from "node:assert/strict";
import { annualTerms, isValidAnnualPreview } from "../src/lib/annual-marks.ts";

const term = (id) => ({
  exam: { id, name: `Exam ${id}`, status: "Open", resultsPublished: false },
  summary: { create: 2, update: 1, unchanged: 3, errors: 0 },
  errors: [],
});
const preview = () => ({ valid: true, terms: [term(1), term(2)] });

test("annual imports require a server-validated preview containing both terms", () => {
  assert.equal(isValidAnnualPreview(null), false);
  assert.equal(isValidAnnualPreview({ valid: true, terms: [] }), false);
  assert.equal(isValidAnnualPreview({ valid: true, terms: [term(1)] }), false);
  assert.equal(isValidAnnualPreview({ ...preview(), valid: false }), false);
  assert.equal(isValidAnnualPreview(preview()), true);
});

test("either term's errors, closed status or publication block the complete import", () => {
  for (const index of [0, 1]) {
    for (const invalid of [
      {
        ...term(index),
        errors: [{ row: 7, studentName: "Student", subject: "Math", message: "Blank mark" }],
      },
      { ...term(index), summary: { errors: 1 } },
      { ...term(index), valid: false },
      { ...term(index), exam: { ...term(index).exam, status: "Closed" } },
      { ...term(index), exam: { ...term(index).exam, resultsPublished: true } },
    ]) {
      const value = preview();
      value.terms[index] = invalid;
      assert.equal(isValidAnnualPreview(value), false);
    }
  }
  assert.equal(
    isValidAnnualPreview({ ...preview(), errors: [{ message: "Missing sheet" }] }),
    false,
  );
});

test("term summaries preserve new, updated, unchanged counts and workbook errors", () => {
  const values = annualTerms({ term1: term(1), term2: term(2) });
  assert.deepEqual(
    values.map(({ label }) => label),
    ["Term 1", "Term 2"],
  );
  assert.deepEqual(values[0].data.summary, { create: 2, update: 1, unchanged: 3, errors: 0 });
  assert.equal(
    isValidAnnualPreview({ valid: true, terms: { term1: term(1), term2: term(2) } }),
    true,
  );
});
