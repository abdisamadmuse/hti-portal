import { reportAttendancePercentage } from "@/lib/attendance-status";
import type { AttendanceKind, MonthlyAttendanceReport } from "@/lib/attendance-v2-api";
import { attendancePercentage } from "@/lib/attendance-v2-api";

export function StudentAttendanceOverview({
  report,
  month,
  kind,
}: {
  report: MonthlyAttendanceReport;
  month: string;
  kind: AttendanceKind;
}) {
  const totals = report.data.reduce(
    (sum, row) => ({
      Present: sum.Present + row.Present,
      Absent: sum.Absent + row.Absent,
      Late: sum.Late + row.Late,
      Permission: sum.Permission + row.Permission,
      Free: sum.Free + (row.Free ?? 0),
    }),
    { Present: 0, Absent: 0, Late: 0, Permission: 0, Free: 0 },
  );
  const recorded = totals.Present + totals.Absent + totals.Late + totals.Permission + totals.Free;
  const percentage = reportAttendancePercentage(report);
  const label = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T12:00:00Z`));
  const outcomes = [
    ["Present records", totals.Present, "#00bd83"],
    ["Absent records", totals.Absent, "#f43f5e"],
    ["Late records", totals.Late, "#e5a100"],
    ["Permission records", totals.Permission, "#00a7e8"],
    ...(kind === "daily" ? [["Free (F)", totals.Free, "#7c3aed"] as const] : []),
  ] as const;
  return (
    <div className="student-attendance-overview space-y-5">
      {!recorded && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          No saved {kind === "daily" ? "daily" : "lesson"} attendance records for the selected
          period.
        </p>
      )}
      <div className="student-attendance-cards grid gap-4 md:grid-cols-2">
        <section className="student-attendance-panel" aria-labelledby="student-attendance-summary">
          <h3 id="student-attendance-summary" className="student-attendance-label">
            Attendance summary
          </h3>
          <div className="student-attendance-rate-content flex items-center gap-5 py-3">
            <div
              className="student-attendance-ring"
              role="img"
              aria-label={`Attendance rate: ${attendancePercentage(percentage)}`}
              style={{
                background: `conic-gradient(#084dc4 ${(percentage ?? 0) * 3.6}deg, #edf2f7 0deg)`,
              }}
            >
              <div>
                <strong>{attendancePercentage(percentage)}</strong>
                <span>Attendance rate</span>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-800">{label}</p>
              <p className="text-xs text-muted-foreground">
                {kind === "daily" ? "Daily class attendance" : "Subject lesson attendance"}
              </p>
              <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                {recorded ? `${recorded} saved records` : "No records"}
              </span>
            </div>
          </div>
        </section>
        <section className="student-attendance-panel" aria-labelledby="student-attendance-outcomes">
          <h3 id="student-attendance-outcomes" className="student-attendance-label">
            Outcome statistics
          </h3>
          <dl className="student-attendance-outcomes mt-4 text-sm">
            {outcomes.map(([name, count, color]) => (
              <div key={name} className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ background: color }}
                  />
                  {name}
                </dt>
                <dd className="font-medium tabular-nums">{count}</dd>
              </div>
            ))}
            <div className="student-attendance-total flex items-center justify-between gap-3 border-t pt-3">
              <dt>Total attendance records</dt>
              <dd className="font-semibold tabular-nums text-blue-700">{recorded}</dd>
            </div>
          </dl>
        </section>
      </div>
      <section
        className="student-attendance-panel overflow-hidden !p-0"
        aria-labelledby="student-monthly-summary"
      >
        <div className="px-5 py-4">
          <h3 id="student-monthly-summary" className="text-sm font-semibold uppercase">
            Monthly attendance summary
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Saved {kind === "daily" ? "daily sessions" : "subject lessons"} for the selected month
            and filters.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-y bg-slate-50">
              <tr>
                {[
                  "Month",
                  "Total Present",
                  "Total Absent",
                  "Total Late",
                  "Total Permission",
                  ...(kind === "daily" ? ["Free (F)"] : []),
                  "Total Records",
                  "Attendance rate",
                ].map((text) => (
                  <th key={text} className="px-4 py-3 font-semibold">
                    {text}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-4 py-4">{label}</td>
                {outcomes.map(([name, count, color]) => (
                  <td key={name} className="px-4 py-4 tabular-nums" style={{ color }}>
                    {count}
                  </td>
                ))}
                <td className="px-4 py-4 tabular-nums">{recorded}</td>
                <td className="px-4 py-4">
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                    {attendancePercentage(percentage)}
                  </span>
                </td>
              </tr>
            </tbody>
            <tfoot className="bg-[#084dc4] font-semibold text-white">
              <tr>
                <th className="px-4 py-3">Selected total</th>
                {[
                  totals.Present,
                  totals.Absent,
                  totals.Late,
                  totals.Permission,
                  ...(kind === "daily" ? [totals.Free] : []),
                  recorded,
                  attendancePercentage(percentage),
                ].map((value, index) => (
                  <td key={index} className="px-4 py-3 tabular-nums">
                    {value}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="px-5 py-3 text-xs text-muted-foreground">
          Present ÷ (Present + Absent + Late + Permission) × 100. Free and Not taken are excluded;
          missing records are not absences.
        </p>
      </section>
    </div>
  );
}
