import type { summarizeStudents } from "@/lib/dashboard-summary";

// Display-only fixtures for the automatic empty-dashboard preview.
export const dashboardMockYears = [{ id: 2026, name: "2026/2027", isActive: true }];
// Preview-only class counts; each department reconciles with the preview Secondary total.
export const dashboardMockSecondaryClasses: Record<
  string,
  Array<{ id: string; name: string; total: number }>
> = Object.fromEntries(
  [
    ["IT", [30, 30, 30, 30]],
    ["Renewable Energy", [15, 15, 10, 10]],
    ["Auto Mechanic", [10, 10, 5, 5]],
    ["General Mechanic", [5, 5, 5, 5]],
    ["Business & Office Administration", [45, 45, 45, 45]],
    ["Interior Design", [20, 20, 15, 15]],
    ["Agriculture", [40, 40, 35, 35]],
  ].map(([department, totals]) => [
    department,
    (totals as number[]).map((total, index) => ({
      id: `${department}-${index}`,
      name: `${["Form One", "Form Two", "Form Three", "Form Four"][index]} ${department}`,
      total,
    })),
  ]),
);

export const dashboardMockSummary: ReturnType<typeof summarizeStudents> = {
  totals: { total: 1520, vocational: 900, secondary: 620, other: 0 },
  gender: { vocational: { male: 580, female: 320 }, secondary: { male: 380, female: 240 } },
  departments: [
    { name: "IT", vocational: 180, secondary: 120 },
    { name: "Renewable Energy", vocational: 150, secondary: 50 },
    { name: "Auto Mechanic", vocational: 120, secondary: 30 },
    { name: "General Mechanic", vocational: 90, secondary: 20 },
    { name: "Business & Office Administration", vocational: 60, secondary: 180 },
    { name: "Interior Design", vocational: 20, secondary: 70 },
    { name: "Agriculture", vocational: 280, secondary: 150 },
  ].map((row) => ({ ...row, other: 0, total: row.vocational + row.secondary })),
  graduations: [
    { name: "2020", vocational: 80, secondary: 60 },
    { name: "2021", vocational: 95, secondary: 70 },
    { name: "2022", vocational: 110, secondary: 85 },
    { name: "2023", vocational: 130, secondary: 90 },
    { name: "2024", vocational: 160, secondary: 100 },
    { name: "2025", vocational: 140, secondary: 110 },
    { name: "2026", vocational: 120, secondary: 100 },
  ].map((row) => ({ ...row, other: 0, total: row.vocational + row.secondary })),
  enrolledIds: new Set<number>(),
  undatedGraduates: 0,
};

export function dashboardMockAttendance(session: "BeforeBreak" | "AfterBreak") {
  const counts =
    session === "BeforeBreak"
      ? { Present: 1145, Late: 58, Absent: 42, Permission: 0 }
      : { Present: 1120, Late: 45, Absent: 60, Permission: 20 };
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return {
    counts,
    total,
    rate: (counts.Present / total) * 100,
    unrecorded: dashboardMockSummary.totals.total - total,
  };
}
