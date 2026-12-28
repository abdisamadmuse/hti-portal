import type {
  AnnualMarksImportPreview,
  AnnualMarksTerm,
  AnnualMarksTerms,
} from "../types/exam-results";

export function annualTerms(
  terms: AnnualMarksTerms | undefined,
): Array<{ label: string; data: AnnualMarksTerm }> {
  if (!terms || typeof terms !== "object") return [];
  return Object.entries(terms)
    .filter(([, data]) => data && typeof data === "object")
    .map(([key, data], index) => ({
      label:
        data.termName ??
        data.sheetName ??
        (typeof data.term === "string" ? data.term : data.term?.name) ??
        (/^term[ _-]?[12]$/i.test(key)
          ? key.replace(/^term[ _-]?/i, "Term ")
          : `Term ${index + 1}`),
      data,
    }));
}

/** The server validates marks and exam eligibility; never infer validity from counts alone. */
export function isValidAnnualPreview(preview: AnnualMarksImportPreview | null): boolean {
  const terms = annualTerms(preview?.terms);
  return (
    preview?.valid === true &&
    terms.length === 2 &&
    (preview.errors?.length ?? 0) === 0 &&
    terms.every(
      ({ data }) =>
        data.valid !== false &&
        (data.errors?.length ?? 0) === 0 &&
        (data.summary?.errors ?? 0) === 0 &&
        (data.exam?.status === undefined || data.exam.status === "Open") &&
        data.exam?.resultsPublished !== true,
    )
  );
}
