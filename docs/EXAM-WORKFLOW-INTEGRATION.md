# Exam workflow integration

## Verified backend contract

Inspected the sibling backend at `../../hti-back-end-main/hti-back-end-main/backend`, including `ASSESSMENT-INTEGRATION.md`, exam and exam-mark routes, assessment/manual/Excel services, result calculation/publication services, and the historical importer. These are source-level checks; a live API/database integration run was not performed.

The frontend keeps existing authentication, role checks, department filters, API paths and response envelopes. It does not introduce a stored workflow status. No `.env` changes, migrations, backend edits or automatic historical-record updates are part of this change.

## Using the workflow

1. Create an exam from **Exams**. Select the year, term, name, type and dates. The backend creates Draft; its returned record supplies the displayed status. Creation opens the four-step workspace. Existing exams open it through the view action.
2. **Prepare Subjects:** add a class and subject. Saved subject defaults populate the form. Missing defaults remain blank and require explicit allocations. Saved configurations are exam snapshots; later subject-default edits do not change them. Draft-only overrides include theory/practical, optional monthly assessment and pass mark. Review the enabled maximum, then explicitly **Open Exam**.
3. **Enter Marks:** choose the class and use the class-wide sheet or single-subject sheet. Each enabled component is required for Present students. Zero is a score; blank is missing. Monthly Assessment is one consolidated term score supplied by the user, with no averaging. Absent and Exempted clear component inputs; manual requests omit their scores. Partial corrections send null to clear existing scores. Existing-mark edits require a reason; monthly values appear in correction history.
4. **Review & Publish:** calculate each configured class. The workspace stays on this step so further classes can be calculated. Backend `GET /exams/:examId/readiness` runs only while Open and for authorized managers. Resolve missing/invalid marks and recalculate stale summaries after corrections. Publishing requires successful readiness and explicit confirmation. Published exams use the dedicated unpublish action, then correction, recalculation, readiness and confirmed publication.

Excel downloads continue to use the backend's single-subject and class-wide template endpoints. Both preview tables include monthly values, and row errors block confirmation. Preview and confirmation remain separate backend calls; the backend reparses and validates the file. Class-wide Excel remains Present-only; use manual entry for Absent/Exempted. The server rechecks Open status, permissions and workbook metadata on every import, including when status changes after preview.

## Historical Results

Open **Historical Results → Import Historical Results**, or select the separate Historical Results import mode. Select the historical year, term, exam, department, class and optional section. Its subjects must already have active exam configurations.

For a current Form 2 student in 2026–2027, import Form 1 / 2025–2026 / Term 1 and Term 2 separately. Preserve the same historical result reference for both terms, or review the backend's historical-identity suggestions. Import replacement is off by default and scoped to the selected import context. Do not change current enrollment or create another registered account.

The actual importer accepts existing `.xlsx`/`.xls` files rather than offering a template-download endpoint. It reads the first populated worksheet, searches its first 30 rows for a header, and expects optional **Result Reference**, **Student Name**, subject-total columns, then optional **Total** and **Result**. It requires `academicYearId`, `termId`, `examId`, `departmentId`, `classId`, optional `classSectionId`, and `ngStatus`. Subject headings map to exam-subject IDs. Blank is Missing, NG uses the selected interpretation, and CH is Cheated. Subject totals are preserved without synthesizing component breakdowns.

The historical report now displays the imported term totals and recorded outcomes separately. The previous frontend fuzzy-name merging and combined annual-average calculation were removed. No annual aggregation rule is assumed. The existing, separate annual-results module is not used by this workflow.

### Backend gaps

- **Registered-student linking is unsupported.** In `src/modules/legacyResults/services/legacyResultService.js`, commit creates `LegacyResultStudent` with `studentId: null` and `admissionNo: null`. `studentMappings` accepts only row plus `legacyStudentKey`, not a registered student ID. Preview's `matchedStudent` can contain a placeholder `id: 0`; it is not evidence of an admission-number match. The UI explicitly identifies standalone historical records and requires acknowledging this limitation before commit. It never claims attachment to a current student's profile.
- Completing that requirement needs backend admission-number lookup in the authorized scope, explicit ambiguity/not-found errors, a validated registered-student mapping accepted by preview/commit, persisted `studentId`/`admissionNo`, and registered-student history queries that retain the historical class/year/term without mutating current enrollment. Existing historical identities must remain deduplicated across terms. No such endpoint or mapping is fabricated by this frontend.
- Historical template download is unavailable; only the real importer format is described. Annual aggregation remains unavailable in this flow pending a confirmed rule.
- The backend restricts exam APIs to managers even though some pre-existing frontend routes permit HeadDepartment read access. Those existing frontend permissions were preserved; backend 403 responses are surfaced, and no role received new permissions.
- Deployment must already include the assessment schema described by the backend integration document. Database state was not inspected or migrated.

## Modified files

- Workflow: `src/components/exam-results/ExamWorkflowPage.tsx`, `ExamWorkflowScope.tsx`, `ExamsPage.tsx`, `ExamDetailsPage.tsx`, `ExamSubjectConfigurationPage.tsx`; `src/routes/exam-results_.exams.$examId_.workflow.tsx`; generated `src/routeTree.gen.ts`.
- Marks and review: `src/components/exam-results/AllSubjectMarksSheet.tsx`, `ManualMarksPage.tsx`, `MarksTemplatePage.tsx`, `ExcelMarksUploadPage.tsx`, `ClassMarksUploadWorkflow.tsx`, `ResultsCalculationPage.tsx`, `PublicationDashboard.tsx`, `ErrorAlert.tsx`.
- Historical results and navigation: `src/components/exam-results/LegacyExcelImport.tsx`, `LegacyResultsPages.tsx`, `ImportModeSelector.tsx`, `ExamResultsNavigation.tsx`; `src/components/AppSidebar.tsx`.
- Subject defaults and contracts: `src/components/subjects/SubjectsPage.tsx`; `src/lib/types.ts`, `exam-assessment.ts`, `exam-publication.ts`; `src/types/exam-results.ts`; `src/services/examService.ts`, `examMarkService.ts`.
- Tests: `tests/exam-assessment.test.mjs`, `exam-publication.test.mjs`, `exam-api-contract.test.mjs`.

## Validation

```powershell
node --experimental-strip-types --test --test-isolation=none tests/exam-assessment.test.mjs tests/exam-publication.test.mjs tests/exam-api-contract.test.mjs tests/dashboard-summary.test.mjs tests/absence-follow-up.test.mjs
node node_modules/typescript/bin/tsc --noEmit
npm.cmd run build
```

Tests cover enabled monthly maxima, zero versus blank, finite/range validation, decimal responses, absent/exempted clearing, disabled monthly omission, correction reasons, independent snapshots, missing defaults, backend readiness authority, exact endpoint/envelope preservation, and separate historical term metadata. They do not establish live database behavior or browser end-to-end coverage.

Final results: **32 tests passed**, TypeScript passed, production build passed, and ESLint passed for all changed source/test files. Repository-wide ESLint still reports **135 errors in untouched files** (132 formatting errors and 3 other errors); those unrelated files were left unchanged. The build also reports the existing `vite-tsconfig-paths` deprecation/performance advisory.
