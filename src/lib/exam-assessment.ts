/** Matches the backend assessment component contract. Decimal responses may be strings. */
export interface AssessmentConfiguration {
  hasTheory: boolean;
  hasPractical: boolean;
  hasMonthlyAssessment?: boolean;
  theoryMaxMarks?: number | string | null;
  practicalMaxMarks?: number | string | null;
  monthlyAssessmentMaxMarks?: number | string | null;
}
export const assessmentComponents = [
  ["hasTheory", "theoryMaxMarks", "theory", "theoryMark", "Theory"],
  ["hasPractical", "practicalMaxMarks", "practical", "practicalMark", "Practical"],
  [
    "hasMonthlyAssessment",
    "monthlyAssessmentMaxMarks",
    "monthly",
    "monthlyAssessmentMark",
    "Monthly Assessment",
  ],
] as const;
export type AssessmentScores = { theory: string; practical: string; monthly: string };

/** The API uses theoryMaxMarks for the whole exam unless practical marks are separate. */
export function marksColumns(configs: Pick<AssessmentConfiguration, "hasPractical">[]) {
  const separate = configs.some((c) => c.hasPractical);
  const mixed = separate && configs.some((c) => !c.hasPractical);
  return {
    first: mixed ? "Exam/Theory" : separate ? "Theory" : "Exam Marks",
    separate,
    components: assessmentComponents.filter(([flag]) => flag !== "hasPractical" || separate),
  };
}
export function maximumLabel(field: (typeof assessmentComponents)[number][1], separate: boolean) {
  if (field === "theoryMaxMarks") return separate ? "Theory Maximum Marks" : "Exam Maximum Marks";
  return field === "practicalMaxMarks"
    ? "Practical Maximum Marks"
    : "Monthly Assessment Maximum Marks";
}
/** Works for subject defaults and saved exam snapshots, without filling historical gaps. */
export function assessmentDefaults(
  config: AssessmentConfiguration & { passMark?: number | string | null },
) {
  const numberOrMissing = (value: number | string | null | undefined) =>
    value == null || value === "" ? undefined : Number(value);
  return {
    theoryMaxMarks: numberOrMissing(config.theoryMaxMarks),
    practicalMaxMarks: numberOrMissing(config.practicalMaxMarks),
    hasMonthlyAssessment: config.hasMonthlyAssessment ?? false,
    monthlyAssessmentMaxMarks: numberOrMissing(config.monthlyAssessmentMaxMarks),
    passMark: numberOrMissing(config.passMark),
  };
}
export function enabledMaximum(config: AssessmentConfiguration) {
  return assessmentComponents.reduce(
    (total, [flag, maximum]) => total + (config[flag] ? Number(config[maximum] ?? 0) : 0),
    0,
  );
}
export function validateAssessment(
  scores: AssessmentScores,
  status: string,
  config: AssessmentConfiguration,
) {
  if (status !== "Present") return undefined;
  for (const [flag, maximum, field, , label] of assessmentComponents) {
    if (!config[flag]) continue;
    if (scores[field].trim() === "") return `${label} mark is required (enter 0 for zero)`;
    const mark = Number(scores[field]);
    if (!Number.isFinite(mark) || mark < 0 || mark > Number(config[maximum]))
      return `${label} must be between 0 and ${config[maximum]}`;
  }
  return undefined;
}
/** Null clears existing scores in partial corrections; manual saves omit disabled scores. */
export function assessmentPayload(
  scores: AssessmentScores,
  status: string,
  config: AssessmentConfiguration,
  correction = false,
) {
  const result: {
    theoryMark?: number | null;
    practicalMark?: number | null;
    monthlyAssessmentMark?: number | null;
  } = {};
  for (const [flag, , field, key] of assessmentComponents) {
    if (correction)
      result[key] = config[flag] && status === "Present" ? Number(scores[field]) : null;
    else if (config[flag] && status === "Present") result[key] = Number(scores[field]);
  }
  return result;
}
export function assessmentTotal(
  scores: AssessmentScores,
  status: string,
  config: AssessmentConfiguration,
) {
  if (status !== "Present" || validateAssessment(scores, status, config)) return null;
  return (
    Math.round(
      assessmentComponents.reduce(
        (total, [flag, , field]) => total + (config[flag] ? Number(scores[field]) : 0),
        0,
      ) * 100,
    ) / 100
  );
}
