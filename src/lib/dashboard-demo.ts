import type { DashboardData, DashboardFilters, DashboardAttendance } from "./dashboard-api";
import { attendanceWeek } from "./attendance-week";
import {
  dashboardMockSummary,
  dashboardMockAttendance,
  dashboardMockSecondaryClasses,
} from "./dashboard-mock";

/** A filtered empty year, failed request or unrecorded session is not an empty school. */
export function shouldShowDashboardDemo(
  data: DashboardData | undefined,
  yearFilter: string,
  loading: boolean,
  error: unknown,
) {
  if (!data || loading || error || yearFilter !== "all" || data.filters.academicYearId != null)
    return false;
  return (
    data.students.total === 0 &&
    data.students.vocational.total === 0 &&
    data.students.secondary.total === 0 &&
    data.students.other.total === 0 &&
    !data.departments.some((row) => row.total > 0 || row.classes.some((c) => c.total > 0)) &&
    !data.todayAttendance.hasData &&
    data.todayAttendance.recorded === 0 &&
    !data.weeklyAttendance.some((day) => day.hasData || day.recorded > 0)
  );
}

/** Display fixtures only: never saved, merged with real counts, or used after an API error. */
export function createDashboardDemo(live: DashboardData, filters: DashboardFilters): DashboardData {
  const summary = dashboardMockSummary;
  const attendance = (
    date: string,
    session: DashboardAttendance["session"],
  ): DashboardAttendance => {
    const fixture = dashboardMockAttendance(session);
    return {
      date,
      session,
      counts: fixture.counts,
      recorded: fixture.total,
      hasData: true,
      presentPercentage: Number(fixture.rate.toFixed(1)),
      percentages: {
        Present: Number(((fixture.counts.Present / fixture.total) * 100).toFixed(1)),
        Absent: Number(((fixture.counts.Absent / fixture.total) * 100).toFixed(1)),
        Late: Number(((fixture.counts.Late / fixture.total) * 100).toFixed(1)),
        Permission: Number(((fixture.counts.Permission / fixture.total) * 100).toFixed(1)),
      },
    };
  };
  return {
    ...live,
    students: {
      total: summary.totals.total,
      male: summary.gender.vocational.male + summary.gender.secondary.male,
      female: summary.gender.vocational.female + summary.gender.secondary.female,
      vocational: { total: summary.totals.vocational, ...summary.gender.vocational },
      secondary: { total: summary.totals.secondary, ...summary.gender.secondary },
      other: { total: 0, male: 0, female: 0 },
    },
    departments: summary.departments.map((row, index) => {
      const departmentId = -(index + 1);
      const classBase = { departmentId, academicYearId: 0, programId: 0, shift: "Demo", other: 0 };
      return {
        ...row,
        id: departmentId,
        code: "DEMO",
        classes: [
          {
            ...classBase,
            id: -(index * 10 + 1),
            name: "Vocational",
            total: row.vocational,
            vocational: row.vocational,
            secondary: 0,
          },
          ...(dashboardMockSecondaryClasses[row.name] ?? []).map((c, i) => ({
            ...classBase,
            id: -(index * 10 + i + 2),
            name: c.name,
            total: c.total,
            vocational: 0,
            secondary: c.total,
          })),
        ],
      };
    }),
    todayAttendance: attendance(filters.date, filters.session),
    weeklyAttendance: attendanceWeek(filters.weekStart).map((day) => ({
      ...attendance(day.date, filters.trendSession),
      dayName: day.day,
    })),
    upcomingActivities: [],
    upcomingActivitiesAvailable: false,
  };
}
