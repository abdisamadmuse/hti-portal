# Dashboard integration

The dashboard loads all widget content from the authenticated GET /api/dashboard summary. The existing apiRequest transport supplies the configured API base URL and the logged-in user's Bearer token; only response.data is consumed.

- Student and program cards use backend totals and gender counts directly.
- Department rows and their nested classes come from the summary, including zero-enrollment rows. The department dropdown filters this table locally by ID; it never sends departmentId or changes the other widgets. Class IDs, shift and academic year distinguish identical names.
- Today's attendance uses counts, percentages, presentPercentage and hasData from the backend. Permission is always included in the populated attendance legend. Null percentages are displayed as a dash. Missing attendance is never an absence.
- Weekly bars use dayName and backend Present/Absent counts; tooltip details include Late and Permission. Days without data have no fabricated bars or attendance rate.
- Academic year changes send academicYearId; All academic years omits the parameter. date comes from Africa/Nairobi. session and trendSession are independent. weekStart is Saturday, and navigation moves it by exactly seven days.
- A single React Query summary query serves all widgets, refetches when its API filters change and periodically refreshes. Its AbortSignal cancels obsolete requests. Loading, error and Retry states replace placeholder metrics.
- Academic year and term configuration queries remain for the existing year selector and welcome banner. No student, class, program or daily-attendance list is fetched to calculate dashboard statistics. Other attendance pages retain their existing APIs.
- Demo fixtures appear only after a successful All academic years response with no active student counts and no saved daily or weekly attendance in the dashboard period. A visible Demo data banner distinguishes every preview. Selected-year empty states, loading and API errors never trigger fixtures. Live requests continue every minute, and real counts automatically replace the demo. The old environment flag cannot force demo mode or substitute fake academic years. Demo figures are display-only and are never saved. Upcoming activities respect the backend availability flag. Quick links and role-based navigation remain unchanged.

Run the dashboard integration tests, existing dashboard/date tests, TypeScript checks and the production build for validation. Automated tests use fixtures, not live school data.
