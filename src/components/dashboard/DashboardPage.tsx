import { Link } from "@tanstack/react-router";
import { canAccessPath } from "@/lib/rbac";
import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Building2,
  ChartNoAxesColumnIncreasing,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cog,
  GraduationCap,
  RefreshCw,
  SlidersHorizontal,
  Trophy,
  UserRound,
  UsersRound,
  Layers,
  Leaf,
  Palette,
  CircleCheck,
  CircleX,
  TrendingUp,
  TrendingDown,
  MoveRight,
  History,
  Zap,
  Wrench,
  ChartColumn,
  DraftingCompass,
  Laptop,
  type LucideIcon,
} from "lucide-react";
import { getStoredUser } from "@/lib/auth";
import { useStudentYear } from "@/components/students/StudentYearContext";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getTerms } from "@/lib/terms-api";
import {
  getDashboard,
  type DashboardDepartment,
  type DashboardAttendance,
} from "@/lib/dashboard-api";
import { dashboardPerformance } from "@/lib/dashboard-performance";
import { entityId, localSchoolDate } from "@/lib/dashboard-summary";
import { attendanceWeek, moveAttendanceWeek } from "@/lib/attendance-week";
import type { AttendanceSession } from "@/lib/types";
import { Dialog, DialogTrigger, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { EnrollmentReport } from "./EnrollmentReport";
import { ProgramDataTable } from "./ProgramDataTable";

const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (n: number | null | undefined) => (n == null ? "—" : Number(n.toFixed(1)) + "%");
const dateText = (s: string) =>
  new Date(s + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const palette = [
  "#9224fa",
  "#0bc321",
  "#086bff",
  "#ffa300",
  "#ff4036",
  "#00a692",
  "#5148e3",
  "#d64490",
];
function Ring({ value, large = false }: { value?: number | null; large?: boolean }) {
  return (
    <div className={"ad-ring" + (large ? " big" : "")}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" stroke={large ? "#dcfce3" : "#ffffff4d"} />
        {value != null && value > 0 && (
          <circle
            cx="50"
            cy="50"
            r="44"
            stroke={large ? "#11c525" : "white"}
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={value + " 100"}
            transform="rotate(-90 50 50)"
          />
        )}
      </svg>
      <div>
        <b>{pct(value)}</b>
        {large && (
          <span>
            Overall
            <br />
            Attendance
          </span>
        )}
      </div>
    </div>
  );
}
function Metric({
  title,
  icon: Icon,
  tone,
  value,
  gender,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tone: string;
  value: number | null;
  gender?: { male: number; female: number };
  children?: ReactNode;
}) {
  return (
    <article className={"ad-kpi " + tone}>
      <div className="ad-kpi-body">
        <span className="ad-symbol">
          <Icon aria-hidden="true" />
        </span>
        <div>
          <h3>{title}</h3>
          <strong>{value == null ? "—" : fmt(value)}</strong>
        </div>
      </div>
      {gender ? (
        <div className="ad-gender">
          {(["Male", "Female"] as const).map((g) => (
            <span key={g}>
              <UserRound />
              {g}: {fmt(g === "Male" ? gender.male : gender.female)}
            </span>
          ))}
        </div>
      ) : (
        children
      )}
      {tone !== "orange" && <Icon className="ad-watermark" aria-hidden="true" />}
    </article>
  );
}
function Enrollment({ departments, total }: { departments: DashboardDepartment[]; total: number }) {
  const chartId = useId();
  const counts = new Map<string, number>();
  for (const d of departments)
    for (const c of d.classes) if (c.total) counts.set(c.name, (counts.get(c.name) ?? 0) + c.total);
  const assigned = Array.from(counts.values()).reduce((sum, v) => sum + v, 0);
  if (total > assigned)
    counts.set("Unassigned", (counts.get("Unassigned") ?? 0) + total - assigned);
  const forms = ["form four", "form three", "form two", "form one"];
  const order = (name: string) => {
    const i = forms.indexOf(name.trim().toLowerCase());
    return i < 0 ? forms.length : i;
  };
  const entries = Array.from(counts).sort(
    ([a], [b]) => order(a) - order(b) || a.localeCompare(b, undefined, { numeric: true }),
  );
  if (!total) return <Empty>No active enrollment for this year.</Empty>;
  let offset = 0;
  const slices = entries.map(([name, count], i) => {
    const share = (count / total) * 100,
      start = offset;
    offset += share;
    return {
      name,
      count,
      share,
      start,
      color: palette[i % palette.length],
      angle: ((start + share / 2) * Math.PI) / 50,
    };
  });
  return (
    <div className="ad-enrollment">
      <div className="ad-donut">
        <svg viewBox="0 0 220 220" aria-hidden="true">
          <defs>
            {slices.map((s, i) => (
              <radialGradient key={s.name} id={chartId + i}>
                <stop
                  offset="45%"
                  stopColor={s.color}
                  style={{ stopColor: "color-mix(in srgb, " + s.color + " 80%, black)" }}
                />
                <stop offset="84%" stopColor={s.color} />
                <stop
                  offset="100%"
                  stopColor={s.color}
                  style={{ stopColor: "color-mix(in srgb, " + s.color + " 74%, white)" }}
                />
              </radialGradient>
            ))}
          </defs>
          {slices.map((s, i) => (
            <circle
              key={s.name}
              cx="110"
              cy="110"
              r="79"
              fill="none"
              stroke={"url(#" + chartId + i + ")"}
              strokeWidth="57"
              pathLength="100"
              strokeDasharray={
                Math.max(s.share - (entries.length > 1 ? 0.17 : 0), s.share * 0.8) + " 100"
              }
              strokeDashoffset={-s.start}
              transform="rotate(-90 110 110)"
            />
          ))}
          {slices.map(
            (s) =>
              s.share >= 7 && (
                <text
                  key={s.name}
                  x={110 + 80 * Math.sin(s.angle)}
                  y={114 - 80 * Math.cos(s.angle)}
                  fill="white"
                  fontSize="12"
                  fontWeight="750"
                  textAnchor="middle"
                >
                  {pct(s.share)}
                </text>
              ),
          )}
        </svg>
        <div>
          <UsersRound aria-hidden="true" />
          <strong>{fmt(total)}</strong>Total
          <br />
          Students
        </div>
      </div>
      <ul>
        {slices.map((s) => (
          <li key={s.name} style={{ "--class-color": s.color } as React.CSSProperties}>
            <GraduationCap aria-hidden="true" />
            <span>{s.name}</span>
            <b>
              {fmt(s.count)} <small>({pct(s.share)})</small>
            </b>
            <div className="ad-meter" aria-hidden="true">
              <i style={{ width: s.share + "%" }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
type RankedStudents = Awaited<ReturnType<typeof dashboardPerformance>>["top"];

function TopTen({ students }: { students: RankedStudents }) {
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reduced, setReduced] = useState(false);
  const rotating = students.length > 5 && !paused && !hovered && !reduced;
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => setPage((current) => 1 - current), 6000);
    return () => window.clearInterval(timer);
  }, [rotating]);
  if (students.length <= 5) return <Ranking students={students} />;
  return (
    <div>
      <div
        className="ad-rank-slides"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
      >
        {[0, 5].map((offset, i) => (
          <div key={offset} aria-hidden={page !== i}>
            <Ranking students={students.slice(offset, offset + 5)} offset={offset} />
          </div>
        ))}
      </div>
      <div className="ad-rank-controls" role="group" aria-label="Student ranks">
        {[0, 5].map((offset, i) => (
          <button
            key={offset}
            aria-pressed={page === i}
            onClick={() => {
              setPage(i);
              setPaused(true);
            }}
          >
            {offset + 1}–{Math.min(offset + 5, students.length)}
          </button>
        ))}
        {!reduced && (
          <button onClick={() => setPaused(!paused)}>{paused ? "Play" : "Pause"}</button>
        )}
      </div>
    </div>
  );
}

function Ranking({ students, offset = 0 }: { students: RankedStudents; offset?: number }) {
  return (
    <ol start={offset + 1} className="ad-ranking" title="Mean percentage across published exams">
      {students.map((s, i) => (
        <li key={s.key}>
          <span>{offset + i + 1}</span>
          <GraduationCap aria-hidden="true" />
          <strong>{s.name}</strong>
          <div className="ad-meter" aria-hidden="true">
            <i style={{ width: s.score + "%" }} />
          </div>
          <b>{s.score.toFixed(1)}%</b>
        </li>
      ))}
    </ol>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="ad-empty" role="status">
      {children}
    </div>
  );
}
function Trend({ values }: { values: number[] }) {
  const scores = values.filter(Number.isFinite);
  if (!scores.length) return <span title="No published scores in this period.">&mdash;</span>;
  if (scores.length === 1) {
    const hint = `One published exam (${pct(scores[0])}). Select a period with two or more exams to compare performance.`;
    return (
      <span className="ad-trend" role="img" aria-label={hint} title={hint}>
        <History size={18} strokeWidth={2.3} aria-hidden="true" />
      </span>
    );
  }
  const change = scores[scores.length - 1] - scores[0];
  const direction = change > 0 ? "Up" : change < 0 ? "Down" : "Unchanged";
  const Icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : MoveRight;
  const label = direction + " across published exams: " + scores.map(pct).join(" \u2192 ");
  return (
    <span
      className="ad-trend"
      data-direction={direction}
      role="img"
      aria-label={label}
      title={label}
    >
      <Icon size={18} strokeWidth={2.7} aria-hidden="true" />
    </span>
  );
}

const departmentColumns = [
  ["Department", Building2],
  ["Total Students", UsersRound],
  ["Average Score", ChartNoAxesColumnIncreasing],
  ["Pass Rate", CircleCheck],
  ["Fail Rate", CircleX],
  ["Trend", TrendingUp],
] as const;

const departmentStyles: [RegExp, LucideIcon, string][] = [
  [/agricultur/i, Leaf, "#16a34a"],
  [/business|administration/i, Layers, "#1681ed"],
  [/energy|electri/i, Zap, "#e9a300"],
  [/general mechanic/i, Cog, "#f05a23"],
  [/information technology|computer|^ICT$|^IT$/i, Laptop, "#8043d7"],
  [/interior|architecture/i, DraftingCompass, "#04a9a6"],
  [/mechanic/i, Wrench, "#1768df"],
  [/vocational/i, UsersRound, "#4876a3"],
  [/design|arts/i, Palette, "#c6468a"],
];

function Departments({
  rows,
  performance,
}: {
  rows: DashboardDepartment[];
  performance?: Awaited<ReturnType<typeof dashboardPerformance>>;
}) {
  if (!rows.length) return <Empty>No departments for this selection.</Empty>;
  return (
    <table className="ad-depts">
      <thead>
        <tr>
          {departmentColumns.map(([title, Icon]) => (
            <th key={title} scope="col">
              <span>
                <Icon aria-hidden="true" />
                {title}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((d, i) => {
          const r = performance?.departments.get(d.id);
          const decided = r ? r.passed + r.failed : 0;
          const [, Icon, color] =
            departmentStyles.find(([pattern]) => pattern.test(d.name)) ??
            departmentStyles[i % departmentStyles.length];
          return (
            <tr key={d.id}>
              <th scope="row">
                <span>
                  <Icon aria-hidden="true" style={{ backgroundColor: color }} />
                  {d.name}
                </span>
              </th>
              <td data-label="Students">
                <b>{fmt(d.total)}</b>
              </td>
              <td data-label="Average">{r?.count ? <b>{pct(r.sum / r.count)}</b> : "—"}</td>
              <td data-label="Pass">
                {r && decided ? <b>{pct((r.passed * 100) / decided)}</b> : "—"}
              </td>
              <td data-label="Fail">
                {r && decided ? <b>{pct((r.failed * 100) / decided)}</b> : "—"}
              </td>
              <td data-label="Trend">
                <Trend values={r ? Array.from(r.trend.values(), (p) => p.sum / p.count) : []} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
const sampleAttendance = [
  ["Saturday", 84],
  ["Sunday", 92],
  ["Monday", 78],
  ["Tuesday", 96],
  ["Wednesday", 90],
] as const;

function AttendancePreview() {
  const [selected, select] = useState<number | null>(null);
  const [hidden, hide] = useState(false);
  const average =
    sampleAttendance.reduce((sum, [, rate]) => sum + rate, 0) / sampleAttendance.length;
  const day = selected == null ? null : sampleAttendance[selected];
  return (
    <div className="ad-preview">
      <div className="ad-preview-header">
        <strong>Sample data</strong>
        <span>No attendance recorded this week.</span>
        <button onClick={() => hide(!hidden)} aria-expanded={!hidden}>
          {hidden ? "Show sample" : "Hide sample"}
        </button>
      </div>
      {!hidden && (
        <>
          <div className="ad-week">
            <Ring large value={average} />
            <div className="ad-bars" role="group" aria-label="Sample attendance by day">
              <div className="ad-scale" aria-hidden="true">
                {[100, 75, 50, 25, 0].map((n) => (
                  <span key={n}>{n}%</span>
                ))}
              </div>
              {sampleAttendance.map(([name, rate], i) => (
                <button
                  key={name}
                  className="ad-bar"
                  aria-pressed={selected === i}
                  aria-label={name + " " + rate + "% present"}
                  onClick={() => select(selected === i ? null : i)}
                >
                  <i style={{ height: rate + "%", animationDelay: i * 75 + "ms" }}>
                    <b>{rate}%</b>
                  </i>
                  <span>{name.slice(0, 3)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="ad-preview-detail" aria-live="polite">
            {day ? (
              <>
                <strong>{day[0]}</strong> · {day[1]} present · {100 - day[1]} absent
              </>
            ) : (
              "Select a day to see sample counts for 100 students."
            )}
          </div>
        </>
      )}
    </div>
  );
}
function Week({ days }: { days: (DashboardAttendance | undefined)[] }) {
  let present = 0,
    eligible = 0;
  for (const row of days)
    if (row?.presentPercentage != null) {
      const c = row.counts;
      present += c.Present;
      eligible += c.Present + c.Absent + c.Late + c.Permission;
    }
  return (
    <div className="ad-week">
      <Ring large value={eligible ? (100 * present) / eligible : null} />
      <div className="ad-bars">
        <div className="ad-scale">
          {[100, 75, 50, 25, 0].map((n) => (
            <span key={n}>{n}%</span>
          ))}
        </div>
        {["Sat", "Sun", "Mon", "Tue", "Wed"].map((day, i) => {
          const row = days[i],
            v = row?.presentPercentage;
          return (
            <div
              key={day}
              className="ad-bar"
              title={
                row
                  ? dateText(row.date) +
                    " · " +
                    Object.entries(row.counts)
                      .map(([k, v]) => k + " " + v)
                      .join(" · ")
                  : "No records"
              }
            >
              <div style={{ height: (v ?? 0) + "%" }}>
                <b>{pct(v)}</b>
              </div>
              <span>
                <CalendarCheck />
                {day}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Session({
  value,
  change,
  title,
}: {
  value: AttendanceSession;
  change: (v: AttendanceSession) => void;
  title: string;
}) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => change(e.target.value as AttendanceSession)}>
        <option value="BeforeBreak">Before break</option>
        <option value="AfterBreak">After break</option>
      </select>
    </label>
  );
}
export function DashboardPage() {
  const user = getStoredUser();
  const { yearFilter, setYearFilter } = useStudentYear();
  const [today, setToday] = useState(localSchoolDate);
  const [termChoice, setTerm] = useState("");
  const [date, setDate] = useState("");
  const [week, setWeek] = useState("");
  const [session, setSession] = useState<AttendanceSession>("BeforeBreak");
  const [trendSession, setTrendSession] = useState<AttendanceSession>("BeforeBreak");
  const [header, setHeader] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHeader(document.getElementById("academic-period"));
    const timer = setInterval(() => setToday(localSchoolDate()), 60000);
    return () => clearInterval(timer);
  }, []);
  const yearsQuery = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const termsQuery = useQuery({ queryKey: ["terms"], queryFn: getTerms });
  const years = yearsQuery.data?.data ?? [];
  const selectedYear = years.find((y) => String(y.id) === yearFilter);
  const terms = (termsQuery.data?.data ?? []).filter(
    (t) => !selectedYear || entityId(t.academicYearId) === selectedYear.id,
  );
  const term = terms.find((t) => String(t.id) === termChoice);
  const year = selectedYear?.id ?? entityId(term?.academicYearId);
  const yearLabel = years.find((y) => y.id === year)?.name ?? "All years";
  const start = (term ?? selectedYear)?.startDate?.slice(0, 10),
    end = (term ?? selectedYear)?.endDate?.slice(0, 10);
  const selected = date || (end && end < today ? end : start && start > today ? start : today);
  const weekStart = week || attendanceWeek(selected)[0].date;
  const filters = {
    ...(year ? { academicYearId: year } : {}),
    date: selected,
    session,
    trendSession,
    weekStart,
  };
  const dashboard = useQuery({
    queryKey: ["dashboard", filters, user?.id],
    queryFn: ({ signal }) => getDashboard(filters, signal),
    enabled: !!user,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 60000,
  });
  const data = dashboard.data;
  const departments = data?.departments ?? [];
  const individual = user?.role === "SuperAdmin";
  const perf = useQuery({
    queryKey: [
      "dashboard-performance",
      year,
      term?.id,
      user?.id,
      user?.role,
      departments.map((d) => d.id),
    ],
    queryFn: ({ signal }) => dashboardPerformance(year, term?.id, departments, individual, signal),
    enabled: !!data && !dashboard.error,
    staleTime: 60000,
    refetchOnMount: true,
    retry: false,
  });
  const reset = () => {
    setDate("");
    setWeek("");
  };
  const controls = (
    <div className="ad-period">
      <label>
        Academic Year
        <select
          value={yearFilter}
          onChange={(e) => {
            setYearFilter(e.target.value);
            setTerm("");
            reset();
          }}
        >
          <option value="all">All years</option>
          {years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Term
        <select
          value={termChoice}
          onChange={(e) => {
            setTerm(e.target.value);
            reset();
          }}
        >
          <option value="">All terms</option>
          {terms.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
              {!selectedYear
                ? " · " + (years.find((y) => y.id === entityId(t.academicYearId))?.name ?? "")
                : ""}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
  const days = attendanceWeek(weekStart).map(({ date }) =>
    (start && date < start) || (end && date > end)
      ? undefined
      : data?.weeklyAttendance.find((d) => d.date === date),
  );
  const daily = data?.todayAttendance;
  const refresh = () => {
    void dashboard.refetch();
    if (data) void perf.refetch();
  };
  const error = dashboard.error || yearsQuery.error || termsQuery.error;
  return (
    <div className="dashboard-page academic-home">
      {header && createPortal(controls, header)}
      <div className="ad-heading">
        <h1>Academic Dashboard</h1>
        <div className="ad-tools">
          <Popover>
            <PopoverTrigger asChild>
              <button aria-label="Attendance settings" title="Attendance settings">
                <SlidersHorizontal />
              </button>
            </PopoverTrigger>
            <PopoverContent className="ad-settings" align="end">
              <label>
                Attendance date
                <input
                  type="date"
                  min={start}
                  max={end && end < today ? end : today}
                  value={selected}
                  onChange={(e) => {
                    if (e.target.validity.valid) {
                      setDate(e.target.value);
                      setWeek("");
                    }
                  }}
                />
              </label>
              <Session title="Daily session" value={session} change={setSession} />
              <Session title="Weekly session" value={trendSession} change={setTrendSession} />
              <button onClick={reset}>Reset dates</button>
              {daily && (
                <div>
                  {Object.entries(daily.counts).map(([key, n]) => (
                    <p key={key}>
                      {key} · {n} ({pct(daily.percentages[key as keyof typeof daily.percentages])})
                    </p>
                  ))}
                </div>
              )}
            </PopoverContent>
          </Popover>
          <button
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            disabled={dashboard.isFetching || perf.isFetching}
            onClick={refresh}
          >
            <RefreshCw className={dashboard.isFetching ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      <div className="xl:hidden">{controls}</div>
      <section className="ad-hero">
        <div className="ad-greeting">
          <h2>
            Welcome back, <strong>{user?.fullName?.trim().split(/\s+/)[0] || "HTI"}!</strong>
          </h2>
          <p>Here is the academic performance overview for HTI.</p>
        </div>
        <div className="ad-calendar">
          {[
            { Icon: CalendarDays, k: "Academic Year", v: yearLabel },
            { Icon: BookOpen, k: "Term", v: term?.name ?? "All terms" },
            { Icon: CalendarDays, k: "Date", v: dateText(selected) },
          ].map(({ Icon, k, v }) => (
            <div key={k}>
              <Icon />
              <span>
                {k}
                <strong>{v}</strong>
              </span>
            </div>
          ))}
        </div>
      </section>
      {error ? (
        <Empty>
          {error.message}{" "}
          <button
            onClick={() => {
              refresh();
              void yearsQuery.refetch();
              void termsQuery.refetch();
            }}
          >
            Retry
          </button>
        </Empty>
      ) : !data ? (
        <div role="status">
          <span className="sr-only">Loading dashboard</span>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="ad-kpis">
            <Metric
              title="Total Students"
              icon={UsersRound}
              tone="blue"
              value={data.students.total}
            >
              <span className="ad-note">Active enrollment</span>
            </Metric>
            <Metric
              title="Vocational Students"
              icon={Cog}
              tone="green"
              value={data.students.vocational.total}
              gender={data.students.vocational}
            />
            <Metric
              title="Secondary Students"
              icon={GraduationCap}
              tone="purple"
              value={data.students.secondary.total}
              gender={data.students.secondary}
            />
            <Metric
              title={selected === today ? "Today's Attendance" : "Daily Attendance"}
              icon={ClipboardCheck}
              tone="orange"
              value={daily?.hasData ? daily.counts.Present : null}
            >
              <span className="ad-note">
                {daily?.hasData
                  ? session === "BeforeBreak"
                    ? "Before break"
                    : "After break"
                  : "No records"}
              </span>
              <Ring value={daily?.presentPercentage} />
            </Metric>
          </div>
          <div className="ad-pair first">
            <section className="ad-panel ad-class-card">
              <svg
                className="ad-waves"
                aria-hidden="true"
                viewBox="0 0 800 72"
                preserveAspectRatio="none"
              >
                <path fill="#69bcff" opacity=".24" d="M0 55Q130 34 265 62T500 56T800 29V72H0Z" />
                <path fill="#309fff" opacity=".24" d="M330 72Q450 45 560 62T800 39V72Z" />
                <path fill="#83ed94" opacity=".42" d="M0 7Q55 20 165 72H0Z" />
                <path fill="#4adb72" opacity=".28" d="M0 29Q55 42 125 72H0Z" />
              </svg>
              <div className="ad-section">
                <h2>
                  <GraduationCap />
                  Enrollment by Class
                </h2>
                <Dialog>
                  <DialogTrigger asChild>
                    <button>
                      <ChartNoAxesColumnIncreasing aria-hidden="true" />
                      View Report
                      <ChevronRight aria-hidden="true" />
                    </button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[88vh] overflow-auto sm:max-w-5xl">
                    <DialogTitle>Enrollment · {yearLabel}</DialogTitle>
                    <div className="flex flex-wrap gap-4 text-sm font-semibold text-primary">
                      {user && canAccessPath(user, "/students") && (
                        <Link to="/students">Student profiles</Link>
                      )}
                      {user && canAccessPath(user, "/classes") && (
                        <Link to="/classes">Manage classes</Link>
                      )}
                    </div>
                    <ProgramDataTable rows={departments} label="Department" />
                    <EnrollmentReport year={year ? String(year) : "all"} yearLabel={yearLabel} />
                  </DialogContent>
                </Dialog>
              </div>
              <Enrollment departments={departments} total={data.students.total} />
            </section>
            <section className="ad-panel ad-leaders">
              <svg
                className="ad-waves"
                aria-hidden="true"
                viewBox="0 0 800 70"
                preserveAspectRatio="none"
              >
                <path fill="#64d9ad" opacity=".24" d="M0 20 Q62 10 160 46 T400 70 H0Z" />
                <path fill="#53e6a5" opacity=".42" d="M0 40 Q50 30 120 53 T285 70 H0Z" />
                <path
                  fill="#63baff"
                  opacity=".28"
                  d="M50 70 Q140 30 245 54 T410 49 T560 48 T710 25 Q758 5 800 10 V70Z"
                />
                <path
                  fill="#3698fa"
                  opacity=".43"
                  d="M210 70 Q380 39 470 60 T700 46 Q760 18 800 32 V70Z"
                />
              </svg>
              <div className="ad-section">
                <h2>
                  <Trophy aria-hidden="true" />
                  Top 10 Students
                </h2>
                {individual && !perf.error && !!perf.data?.top.length && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <button>
                        <ChartNoAxesColumnIncreasing aria-hidden="true" />
                        View All
                        <ChevronRight aria-hidden="true" />
                      </button>
                    </DialogTrigger>
                    <DialogContent className="ad-rank-dialog sm:max-w-3xl">
                      <DialogTitle>Student Rankings</DialogTitle>
                      <p className="text-sm text-slate-600">
                        {yearLabel} &middot; {term?.name ?? "All terms"} &middot; Average across
                        published exams
                      </p>
                      <div className="max-h-[65dvh] overflow-y-auto" tabIndex={0}>
                        <Ranking students={perf.data.top} />
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
              {!individual ? (
                <Empty>Student rankings require access to class results.</Empty>
              ) : perf.isPending ? (
                <Skeleton className="h-32" />
              ) : perf.error ? (
                <Empty>{perf.error.message}</Empty>
              ) : !perf.data?.top.length ? (
                <Empty>No published student scores for this period.</Empty>
              ) : (
                <TopTen
                  key={JSON.stringify([
                    year,
                    term?.id,
                    perf.data.top.slice(0, 10).map((s) => s.key),
                  ])}
                  students={perf.data.top}
                />
              )}
            </section>
          </div>
          <div className="ad-pair last">
            <section className="ad-panel ad-department-card">
              <svg
                className="ad-waves"
                viewBox="0 0 800 48"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path fill="#80e782" opacity=".35" d="M0 9Q80 -5 175 20T390 48H0Z" />
                <path fill="#43ce69" opacity=".56" d="M0 22Q68 9 144 30T355 48H0Z" />
                <path fill="#75befc" opacity=".47" d="M250 48Q346 15 460 33T665 20T800 4V48Z" />
                <path fill="#258eff" opacity=".52" d="M300 48Q380 32 478 42T687 28T800 18V48Z" />
              </svg>
              <h2>
                <ChartColumn aria-hidden="true" />
                Department Performance Overview
              </h2>
              <Departments rows={departments} performance={perf.data} />
              {perf.error ? (
                <p role="alert">{perf.error.message}</p>
              ) : !perf.isPending && !perf.data?.departments.size && departments.length > 0 ? (
                <p>No published results for this period.</p>
              ) : null}
            </section>
            <section className="ad-panel">
              <div className="ad-section">
                <h2>
                  <CalendarCheck />
                  Attendance Overview
                </h2>
                <div className="ad-tools">
                  <button
                    aria-label="Previous week"
                    disabled={
                      !!start && moveAttendanceWeek(weekStart, -1) < attendanceWeek(start)[0].date
                    }
                    onClick={() => setWeek(moveAttendanceWeek(weekStart, -1))}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label="Next week"
                    disabled={moveAttendanceWeek(weekStart, 1) > (end && end < today ? end : today)}
                    onClick={() => setWeek(moveAttendanceWeek(weekStart, 1))}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
              <p>
                Saturday – Wednesday · {dateText(weekStart)} ·{" "}
                {trendSession === "BeforeBreak" ? "Before break" : "After break"}
              </p>
              {days.some((d) => d?.presentPercentage != null) ? (
                <Week days={days} />
              ) : (
                <AttendancePreview key={weekStart + trendSession} />
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
