import { Bar, BarChart, LabelList, XAxis, YAxis, CartesianGrid } from "recharts";
import { ChevronLeft, ChevronRight, CalendarCheck, RefreshCw } from "lucide-react";
import type { DashboardData } from "@/lib/dashboard-api";
import { attendanceWeek } from "@/lib/attendance-week";
import type { AttendanceSession } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";

const config = {
  Present: { label: "Present", color: "#059669" },
  Absent: { label: "Absent", color: "#ef4444" },
};
export function WeeklyAttendanceTrend({
  rows,
  weekStart,
  session,
  onSessionChange,
  onWeekChange,
  loading,
  error,
  onRetry,
}: {
  rows: DashboardData["weeklyAttendance"];
  weekStart: string;
  session: AttendanceSession;
  onSessionChange: (session: AttendanceSession) => void;
  onWeekChange: (direction: number) => void;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  const days = attendanceWeek(weekStart);
  const points = rows.map((row) => ({
    ...row,
    day: row.dayName,
    Present: row.hasData ? row.counts.Present : null,
    Absent: row.hasData ? row.counts.Absent : null,
  }));
  const recordedDays = points.filter((point) => point.hasData);
  const presentTotal = recordedDays.reduce((sum, point) => sum + (point.Present ?? 0), 0);
  const absentTotal = recordedDays.reduce((sum, point) => sum + (point.Absent ?? 0), 0);
  const formatDate = (date: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }).format(new Date(date + "T12:00:00+03:00"));
  return (
    <Card className="attendance-trend min-w-0 overflow-hidden">
      <CardHeader className="space-y-4 p-5 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">Attendance trends</CardTitle>
            <CardDescription className="mt-1">
              Daily attendance across the school week
            </CardDescription>
          </div>
          <select
            className="h-8 rounded-lg border bg-white px-2 text-xs"
            aria-label="Weekly attendance session"
            value={session}
            onChange={(e) => onSessionChange(e.target.value as AttendanceSession)}
          >
            <option value="BeforeBreak">Before break</option>
            <option value="AfterBreak">After break</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-1">
            <Button
              size="icon"
              variant="outline"
              className="h-7 w-7"
              aria-label="Previous attendance week"
              onClick={() => onWeekChange(-1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs text-slate-500">
              {formatDate(days[0].date)} – {formatDate(days[4].date)}
            </span>
            <Button
              size="icon"
              variant="outline"
              className="h-7 w-7"
              aria-label="Next attendance week"
              onClick={() => onWeekChange(1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex gap-4 text-xs">
            {Object.entries(config).map(([key, value]) => (
              <span key={key} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: value.color }} />
                {value.label}
              </span>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-5 pb-5">
        {loading && (
          <div
            role="status"
            className="flex h-64 items-center justify-center text-sm text-muted-foreground"
          >
            Loading weekly attendance…
          </div>
        )}
        {!!error && (
          <div role="alert" className="space-y-3 py-12 text-center text-sm">
            <p>{error.message}</p>
            <Button variant="outline" onClick={onRetry}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        )}
        {!loading && !error && (
          <>
            <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-4">
  {[{ label: "Present marks", value: presentTotal.toLocaleString(), color: "text-emerald-700", bg: "bg-emerald-50/70" }, { label: "Absent marks", value: absentTotal.toLocaleString(), color: "text-rose-600", bg: "bg-rose-50/60" }, { label: "Days recorded", value: recordedDays.length + " / " + days.length, color: "text-slate-700", bg: "bg-slate-50" }].map((item) => <div key={item.label} className={item.bg + " rounded-xl px-3 py-3 sm:px-4"}><p className="text-[11px] font-medium text-slate-500">{item.label}</p><p className={item.color + " mt-1 text-xl font-semibold tracking-tight tabular-nums"}>{item.value}</p></div>)}
</div>
<div className="rounded-2xl border border-slate-100 bg-gradient-to-b from-slate-50/70 to-white p-2 sm:p-3">
<ChartContainer config={config} className="h-56 w-full aspect-auto sm:h-60">
              <BarChart
                accessibilityLayer
                data={points}
                barGap={6}
                barCategoryGap="24%"
                margin={{ top: 24, right: 12, left: 0, bottom: 4 }}
              >
                <defs>
  <linearGradient id="weeklyPresent" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#14b8a6" /><stop offset="100%" stopColor="#059669" /></linearGradient>
  <linearGradient id="weeklyAbsent" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fda4af" /><stop offset="100%" stopColor="#f43f5e" /></linearGradient>
</defs>
<CartesianGrid vertical={false} stroke="#e5eaf0" strokeDasharray="3 5" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={12}
                  interval={0}
                />
                <YAxis width={40} allowDecimals={false} tickLine={false} axisLine={false} />
                <ChartTooltip
                  cursor={{ fill: "#f1f5f9" }}
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload;
                    if (!active || !point) return null;
  return (
                      <div className="rounded-lg border bg-white p-3 text-xs shadow-md">
                        <p className="mb-2 font-semibold">
                          {point.dayName} / {point.date}
                        </p>
                        {!point.hasData ? (
                          <p>No attendance recorded.</p>
                        ) : (
                          <dl className="space-y-1">
                            {(["Present", "Absent", "Late", "Permission"] as const).map(
                              (status) => (
                                <div key={status} className="flex justify-between gap-5">
                                  <dt>{status}</dt>
                                  <dd>{point.counts[status]}</dd>
                                </div>
                              ),
                            )}
                          </dl>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="Present"
                  fill="url(#weeklyPresent)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="Present"
                    position="top"
                    offset={8}
                    fill="#047857"
                    fontSize={10}
                    formatter={(value: unknown) =>
                      typeof value === "number" ? value.toLocaleString() : ""
                    }
                  />
                </Bar>
                <Bar
                  dataKey="Absent"
                  fill="url(#weeklyAbsent)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="Absent"
                    position="top"
                    offset={8}
                    fill="#dc2626"
                    fontSize={10}
                    formatter={(value: unknown) =>
                      typeof value === "number" ? value.toLocaleString() : ""
                    }
                  />
                </Bar>
              </BarChart>
            </ChartContainer></div>
<div className="mt-3 grid grid-cols-5 gap-2">{points.map((point) => <div key={point.date} className="text-center"><p className="text-[10px] text-slate-400">{formatDate(point.date)}</p><p className={point.hasData ? "mt-1 text-[10px] font-medium text-emerald-600" : "mt-1 text-[10px] text-slate-400"}>{point.hasData ? "Recorded" : "No record"}</p></div>)}</div>
            {!points.some((p) => p.recorded > 0) && (
              <p className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-500">
                <CalendarCheck className="h-4 w-4" />
                No attendance recorded.
              </p>
            )}
            <table className="sr-only">
              <caption>Weekly recorded daily attendance</caption>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Date</th>
                  <th>Present</th>
                  <th>Absent</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.date}>
                    <th>{p.day}</th>
                    <td>{p.date}</td>
                    <td>{p.Present ?? "Not recorded"}</td>
                    <td>{p.Absent ?? "Not recorded"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Counts use saved daily attendance for the selected session. Missing records are not
              counted as absences.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
