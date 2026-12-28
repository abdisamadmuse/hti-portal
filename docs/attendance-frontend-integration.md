# Attendance frontend integration

## Recording takes place in the app

The admin portal Attendance page is a read-only viewer for attendance. Both `/attendance` and `/attendance/reports` show the report/history workspace. The sidebar exposes Reports and, where authorized, Absence follow-up. Attendance-taking and correction forms are not mounted in the portal. Backend mark endpoints remain available to the app. Administrative class assignments and account management remain available under their existing permissions.

## Admin viewing by section

Reports and student attendance history use Department → Class → Section (when available) → Term, followed by month and optional date/session filters. Section choices come from the scoped admin `/attendance/{kind}/sections` endpoints; admin reports do not use the mobile roster endpoint. Class changes clear section and dependent filters. All Sections omits `classSectionId` and includes students without a section. Classes without sections have no section selector.

The same query, including `classSectionId`, `attendanceDate` and `attendanceSession`, is used for summary, details, differences, follow-up and the backend Excel export. Printing includes the selected context and backend totals. Status and Not Taken totals come from the server, with unavailable coverage remaining Unavailable.

This requires the updated attendance service/routes in the backend checkout and a backend restart/deployment. Existing records do not have historical section snapshots; section-filtered history uses current student membership. Attendance entry and mark validation are unchanged by this viewing-only update.

The frontend follows `backend/ATTENDANCE_API.md` in the sibling `hti-back-end-main` checkout. All requests use the existing authenticated API transport and configured `VITE_API_URL`; no separate credentials or backend changes are introduced.

- `/attendance` has Daily Attendance and Lesson Attendance report tabs. Teacher accounts start on lessons; attendance takers start on daily attendance.
- Entry selectors use active `/attendance/{kind}/scopes`. Daily entry uses class/year/term; lesson entry uses assignment and a required stable period identifier. Each uses its separate roster and mark endpoint.
- Corrections compare both status and remarks, require a reason and the exact roster revision, and send it in `versions`. HTTP 409 blocks further saving until roster reload. Saved records expose `/attendance/audit/{kind}/{id}`.
- SuperAdmin, Director, DeputyDirector and StudentAffairs manage direct class assignments on the Attendance page. HeadDepartment is review-only. The backend remains authoritative for assignment authorization.
- Monthly reports and student history use `/attendance/{kind}/monthly`. Counts, percentages, unique absent dates, expected coverage, differences and follow-up patterns come directly from that response. The frontend never derives expected sessions from weekdays or the current time.
- `notTaken: null` or unavailable coverage displays **Unavailable**; `percentage: null` displays a dash. Available zero values remain zero. Exports download the backend's `format=xlsx` workbook. Print / Save PDF includes the selected monthly view, details and review panel.
- Daily absence follow-up and dashboard daily status reads use `/attendance/daily`, never compatibility lesson reads. Follow-up deduplicates recorded daily absent dates; missing records and lesson absences do not become daily absences. The dashboard no longer assumes certain weekdays have no scheduled attendance.

## Validation and deployment

`tests/attendance-v2.test.mjs` checks the Abdisamad report rendering, separate endpoints, multiple periods, correction payloads, audit/export/assignment contracts and frontend role restrictions. It uses mocked transport and server-supplied report fixtures; it does not submit school records.

The deployed backend must include the documented attendance migration and routes. Complete calendar/timetable snapshots must be supplied to the backend before expected coverage becomes available. No schedule is fabricated by this frontend.

Authenticated end-to-end verification against the deployed backend remains a deployment check: test an assigned attendance taker, a teacher, an administrator and a review-only department head, including concurrent corrections and an actual Excel download. Browser interaction and a live authenticated backend session were not available during local verification.

## Free (F) daily releases

Authorized AttendanceTaker, StudentAffairs, Director, DeputyDirector and SuperAdmin users can open Record daily attendance on the Attendance page. Report-only pages and student profiles remain read-only. Teacher lesson attendance does not expose Free.

The entry panel uses active daily scopes and the admin section-filtered daily roster. It sends only the displayed roster and includes classSectionId for a selected section. Release reasons are required in each Free record's remarks; bulk marking only prepares a draft. Users can adjust individual statuses and remarks, then review the exact class, section, term, date, session, students and correction reason before Confirm and submit. Context changes discard the reviewed snapshot and prompt for unsaved edits. Each break session is independent.

Changes to saved records require the current roster revisions in versions and a separate correctionReason. HTTP 409 blocks resubmission until the roster is reloaded. No teacher profile or subject assignment is needed for daily releases.

Free counts and violet badges appear in daily summaries, recorded history, print/PDF and backend Excel exports. F is included in daily calendars. Backend percentages remain authoritative; an all-Free denominator has a null rate and renders as a dash. No aggregate percentage is invented when only per-row percentages are supplied. Free is excluded from the denominator, is not Not Taken and does not count as absence.

Deploy the documented backend Free enum migration and API before this frontend. No database migration or backend code was modified here. Browser verification used fully mocked requests as a StudentAffairs user and covered section-only bulk drafts, exceptions, review without saving, current revisions, 409 reload and a successful submission.
