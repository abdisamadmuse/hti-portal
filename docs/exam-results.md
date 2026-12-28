# Exam & Results frontend

## Setup

Install dependencies with `npm install`, set `VITE_API_URL` when the backend is not available at the same-origin `/api` path, then run `npm run dev`. Never place JWTs or other secrets in Vite environment variables.

## Roles

- SuperAdmin and ExamManager (shown as **Head of Exams**) manage the full module.
- HeadDepartment has backend-enforced, department-limited read access. Mutation controls are hidden.
- Other roles are denied by the application route guard unless application permissions are extended.

Frontend guards improve UX only; the backend remains the security authority.

## Route inventory

The project established `/exams` before the `/exam-results` module prefix. These intentional mappings avoid duplicate pages:

| Capability                       | Route                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------- |
| Exams                            | `/exams`                                                                                          |
| Exam details                     | `/exam-results/exams/:examId`                                                                     |
| Subject configuration            | `/exam-results/exams/:examId/subjects`                                                            |
| Excel template                   | `/exam-results/marks-template`                                                                    |
| Excel upload                     | `/exam-results/excel-upload`                                                                      |
| Manual marks                     | `/exam-results/manual-marks`                                                                      |
| Mark history                     | `/exam-results/manual-marks/:markId/history`                                                      |
| Grading scales                   | `/exam-results/grading-scales`                                                                    |
| Results, class and student views | `/exam-results/results`, `/class/:classId`, `/student/:studentId`                                 |
| Reports and analyses             | `/exam-results/reports` and its class, student, subject-analysis and department-analysis children |
| Promotion                        | `/exam-results/promotion` and its rules, preview and history children                             |

Old `/exams/*` placeholder URLs redirect to their implemented canonical pages.

## Workflows

Exam lifecycle: create Draft → configure subjects → Open → enter/import marks → calculate → publish. Corrections use unpublish → change marks → recalculate → publish again.

Excel imports accept `.xlsx` files up to 10 MB, preview before confirmation, retain the same in-memory file, and never store file contents in browser storage.

The template and upload pages have two independent tabs:

- **Current Exam — Single Term** is the default. Existing single-subject and class workbooks use the selected year, term, exam and class. A Term 1 exam works without Term 2 existing. Legacy workbook conversion also remains a single-term operation.
- **Historical Results — Both Terms** selects academic year, class and ClassSection. `GET /exam-marks/annual-template` downloads the prefilled Term 1 and Term 2 workbook. Optional `term1ExamId` and `term2ExamId` resolve multiple eligible exams. Both exams must be Open and unpublished; the frontend never creates exams. Department Heads can download only for their own department.

Historical preview (`POST /exam-marks/annual-import/preview`) and import (`POST /exam-marks/annual-import`) send only multipart `file`, with browser-managed boundaries and the shared bearer authentication. Only SuperAdmin and ExamManager can upload. Preview returns `{ valid, terms }`; success returns `{ message, summary: { terms } }`. The UI shows each term's record counts and errors, requires a valid preview of the current file before importing, and clears that preview when any selection or file changes. Both terms are revalidated and saved together by the backend.

Every enabled historical component must contain a number within its maximum or `NG`. NG means missing and counts as zero; blank cells and unsupported codes (including NE) are invalid. The backend preserves NG component details in remarks and calculates totals from the component cells.

Result calculation requires configured active subjects and complete program grading coverage. Ranking displayed by the frontend always comes from the backend.

Promotion requires Published results and an active rule. Preview recommendations come from the backend. Only explicit overrides and their required reasons are sent for transactional processing. Corrections retain permanent audit history.

## API and quality commands

All module requests use the centralized JWT API client and the backend `/api` routes documented by the HTI API. Run:

```text
npx tsc --noEmit
npm run lint
npm run build
```

The repository currently has no unit/component test runner or test script. Live workflow validation requires an authenticated backend populated with exam, marks, result and promotion fixtures.

## Known limitations

- The module has no automated test harness in the current project.
- Backend-generated Excel/PDF contents and transactional workflows cannot be validated without a running backend and representative data.
- Repository-wide lint includes legacy formatting and hook-name failures outside the Exam & Results module; see the latest acceptance report.
