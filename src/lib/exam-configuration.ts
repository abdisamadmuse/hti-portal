import {
  assessmentComponents,
  maximumLabel,
  type AssessmentConfiguration,
} from "./exam-assessment";
import { id, label } from "./exam-api";
import type { Subject, SchoolClass, SubjectInput } from "./types";
import type { ExamSubject, ExamSubjectUpdate } from "@/types/exam-results";
type Numeric = number | string | null | undefined;
export type Settings = AssessmentConfiguration & { passMark?: Numeric; isActive: boolean };
export type Field = (typeof assessmentComponents)[number][1] | "passMark";
export const amount = (n: Numeric) => (n == null || String(n).trim() === "" ? NaN : Number(n));
export const round = (n: number) => Math.round(n * 100) / 100;
export const display = (n: Numeric) =>
  Number.isFinite(amount(n)) ? String(round(Number(n))) : "—";
export const percentage = (c: Settings, total = validate(c).total) =>
  total > 0 && Number.isFinite(amount(c.passMark))
    ? display((amount(c.passMark) * 100) / total) + "%"
    : "—";
export function validate(c: Settings) {
  const errors: Partial<Record<Field | "total", string>> = {};
  const valid = (v: Numeric) =>
    Number.isFinite(amount(v)) && /^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(String(v).trim());
  let total = 0;
  for (const [flag, key] of assessmentComponents) {
    if (!c[flag]) continue;
    if (!valid(c[key]) || amount(c[key]) <= 0)
      errors[key] = "Enter a positive maximum with up to two decimals.";
    else total += Math.round(amount(c[key]) * 100);
  }
  total /= 100;
  if (total <= 0) errors.total = "At least one positive maximum is required.";
  if (!valid(c.passMark) || amount(c.passMark) > total)
    errors.passMark = "Enter a pass mark from 0 to " + total + " with up to two decimals.";
  return { errors, total, valid: !Object.keys(errors).length };
}
export function combinedMaximum(c: Settings) {
  const theory = amount(c.theoryMaxMarks),
    practical = amount(c.practicalMaxMarks);
  return theory > 0 && practical > 0 && Number.isFinite(theory + practical)
    ? round(theory + practical)
    : undefined;
}
export function combinedSettings(c: Settings, combine: boolean): Settings {
  return {
    ...c,
    hasTheory: true,
    hasPractical: false,
    practicalMaxMarks: 0,
    theoryMaxMarks: combine ? (combinedMaximum(c) ?? c.theoryMaxMarks) : c.theoryMaxMarks,
  };
}
export function payload(c: Settings): ExamSubjectUpdate & {
  passMark: number;
  isActive: boolean;
  hasTheory: boolean;
  hasPractical: boolean;
  practicalMaxMarks: number;
} {
  if (!validate(c).valid) throw Error("Correct the assessment settings before saving.");
  return {
    hasMonthlyAssessment: !!c.hasMonthlyAssessment,
    ...(c.hasTheory ? { theoryMaxMarks: amount(c.theoryMaxMarks) } : {}),
    hasTheory: !!c.hasTheory,
    hasPractical: !!c.hasPractical,
    practicalMaxMarks: c.hasPractical ? amount(c.practicalMaxMarks) : 0,
    ...(c.hasMonthlyAssessment ||
    (amount(c.monthlyAssessmentMaxMarks) > 0 &&
      /^\d+(?:\.\d{1,2})?$/.test(String(c.monthlyAssessmentMaxMarks)))
      ? { monthlyAssessmentMaxMarks: amount(c.monthlyAssessmentMaxMarks) }
      : {}),
    passMark: amount(c.passMark),
    isActive: !!c.isActive,
  };
}
export type SubjectForm = Settings &
  Pick<SubjectInput, "name" | "code" | "subjectType"> & { departmentId: string };
export function subjectPayload(form: SubjectForm): SubjectInput {
  const core = form.subjectType === "Core";
  if (core && !(Number(form.departmentId) > 0))
    throw Error("Select a department for this Core subject.");
  return {
    name: form.name.trim(),
    code: form.code.trim().toUpperCase(),
    subjectType: form.subjectType,
    departmentId: core ? Number(form.departmentId) : null,
    ...payload({ ...form, hasTheory: true, hasPractical: core && form.hasPractical }),
  };
}
export const modeMismatch =
  "The server saved a different practical marks setting. Review the saved configuration before continuing.";
export function differentMode(saved: unknown, requested: Settings) {
  return (
    !!saved &&
    typeof saved === "object" &&
    "hasPractical" in saved &&
    saved.hasPractical != null &&
    !!saved.hasPractical !== !!requested.hasPractical
  );
}
// Only the department-scoped endpoint can supply a missing department reference.
export function assignmentCatalog(catalog: Subject[], core: Subject[], departmentId: number) {
  const subjects = new Map(catalog.filter((s) => id(s)).map((s) => [id(s), s]));
  for (const s of core) {
    const key = id(s);
    if (!key || !departmentId || s.subjectType !== "Core") continue;
    const existing = subjects.get(key);
    const department = id(s.departmentId) || id(existing?.departmentId);
    if (department && department !== departmentId) continue;
    subjects.set(key, { ...existing, ...s, departmentId });
  }
  return [...subjects.values()];
}

export const subjectAppliesToClass = (s: Subject, c: SchoolClass) =>
  s.subjectType === "General" ||
  (s.subjectType === "Core" && !!id(c.departmentId) && id(s.departmentId) === id(c.departmentId));

export const eligible = (s: Subject, c: SchoolClass, year: number) =>
  !!s.isActive && !!c.isActive && id(c.academicYearId) === year && subjectAppliesToClass(s, c);
export function summary(list: ExamSubject[]) {
  const active = list.filter((a) => a.isActive);
  return {
    Departments: new Set(list.map((a) => id(a.departmentId)).filter(Boolean)).size,
    Classes: new Set(list.map((a) => id(a.classId))).size,
    "Subject assignments": list.length,
    Active: active.length,
    Inactive: list.length - active.length,
  };
}
export function totals(list: ExamSubject[]) {
  const active = list.filter((a) => a.isActive);
  const sums = assessmentComponents.map(([flag, key]) =>
    round(
      active.reduce(
        (sum, c) => sum + (c[flag] && Number.isFinite(amount(c[key])) ? amount(c[key]) : 0),
        0,
      ),
    ),
  );
  return [...sums, round(sums.reduce((sum, n) => sum + n, 0))];
}
export function issues(c: ExamSubject) {
  const check = validate(c);
  const errors = Object.entries(check.errors).map(
    ([key, message]) =>
      (key === "passMark"
        ? "Pass mark"
        : key === "total"
          ? "Total"
          : maximumLabel(key as Exclude<Field, "passMark">, c.hasPractical)) +
      " — " +
      message,
  );
  if (check.valid && amount(c.totalMaxMarks) !== check.total)
    errors.push("Stored total differs from enabled maxima.");
  return errors;
}
export type Plan = {
  key: string;
  target: SchoolClass;
  subjectId: number;
  settings: Settings;
  reason: string;
};
export function plan(
  target: SchoolClass,
  subjectId: number,
  settings: Settings,
  subject: Subject | undefined,
  year: number,
  existing: ExamSubject[],
): Plan {
  const duplicate = existing.some(
    (a) => id(a.classId) === id(target) && id(a.subjectId) === subjectId,
  );
  const reason = duplicate
    ? "Already Assigned"
    : !subject || !eligible(subject, target, year)
      ? "Incompatible or inactive subject or class"
      : !settings.hasTheory || (subject.subjectType !== "Core" && settings.hasPractical)
        ? "Incompatible assessment components"
        : !validate(settings).valid
          ? "Invalid assessment settings"
          : "";
  return { target, subjectId, settings, reason, key: id(target) + ":" + subjectId };
}
export type Outcome = {
  key: string;
  state: "saved" | "failed" | "duplicate" | "warning";
  message: string;
};
export async function savePlans(
  plans: Plan[],
  save: (item: Plan) => Promise<unknown>,
  progress: (count: number) => void,
) {
  const results: Outcome[] = [];
  for (const item of plans) {
    progress(results.length + 1);
    if (item.reason) {
      results.push({
        key: item.key,
        state: item.reason === "Already Assigned" ? "duplicate" : "failed",
        message: item.reason,
      });
      continue;
    }
    try {
      await save(item);
      results.push({ key: item.key, state: "saved", message: "Assigned" });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to save assignment";
      results.push({
        key: item.key,
        state: /already (exists|assigned|configured)|duplicate/i.test(message)
          ? "duplicate"
          : "failed",
        message,
      });
    }
  }
  return results;
}

export const classLabel = (c: SchoolClass) => c.name + (c.shift ? " · " + c.shift : "");
export function subjectInfo(a: ExamSubject, subjects: Subject[]) {
  const ref = a.subjectId;
  return (
    (typeof ref === "object" && ref?.name ? ref : subjects.find((s) => id(s) === id(ref))) ?? {
      code: "—",
      name: label(ref),
      subjectType: "—",
    }
  );
}

export function classSubjectIds(assignments: ExamSubject[], classId: number) {
  return new Set(
    assignments
      .filter((row) => row.isActive && id(row.classId) === classId)
      .map((row) => id(row.subjectId))
      .filter(Boolean),
  );
}
