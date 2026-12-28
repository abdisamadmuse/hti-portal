import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, Phone, RefreshCw, Users } from "lucide-react";
import { PageHeading } from "@/components/PageHeading";
import { DataTableToolbar } from "@/components/DataTableControls";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getStoredUser } from "@/lib/auth";
import { canAccessPath } from "@/lib/rbac";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getClasses } from "@/lib/classes-api";
import { getDashboardStudents, getDashboardAttendance } from "@/lib/dashboard-api";
import { absenceFollowUps } from "@/lib/absence-follow-up";
import type { Student } from "@/lib/types";

export function AbsenceFollowUpPage() {
  const user = getStoredUser();
  const allowed = !!user && canAccessPath(user, "/attendance/follow-up");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const yearsQuery = useQuery({
    queryKey: ["academic-years"],
    queryFn: getAcademicYears,
    enabled: allowed,
  });
  const activeYear = yearsQuery.data?.data.find((year) => year.isActive);
  const studentsQuery = useQuery({
    queryKey: ["students", "absence-follow-up"],
    queryFn: () => getDashboardStudents({ isActive: true }),
    enabled: allowed && !!activeYear,
    staleTime: 60_000,
  });
  const recordsQuery = useQuery({
    queryKey: ["attendance", "absence-follow-up", activeYear?.id],
    queryFn: () => getDashboardAttendance({ academicYearId: activeYear!.id }),
    enabled: allowed && !!activeYear,
    staleTime: 60_000,
  });
  const classesQuery = useQuery({
    queryKey: ["classes"],
    queryFn: getClasses,
    enabled: allowed && !!activeYear,
  });
  const className = (student: Student) =>
    typeof student.classId === "number"
      ? (classesQuery.data?.find((item) => item.id === student.classId)?.name ??
        `Class #${student.classId}`)
      : student.classId.name;
  const alerts = activeYear
    ? absenceFollowUps(recordsQuery.data ?? [], studentsQuery.data ?? [], activeYear.id)
    : [];
  const query = search.trim().toLocaleLowerCase();
  const filtered = alerts.filter(({ student }) =>
    [student.fullName, student.admissionNo, student.parentName ?? "", className(student)].some(
      (value) => value.toLocaleLowerCase().includes(query),
    ),
  );
  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const queries = [yearsQuery, studentsQuery, recordsQuery, classesQuery];
  const error = queries.find((item) => item.isError)?.error;
  const loading = yearsQuery.isPending || (!!activeYear && queries.some((item) => item.isPending));
  const refreshing = queries.some((item) => item.isFetching);
  const refresh = () => {
    void yearsQuery.refetch();
    if (activeYear) {
      void studentsQuery.refetch();
      void recordsQuery.refetch();
      void classesQuery.refetch();
    }
  };
  if (!allowed) return null;
  return (
    <div className="attendance-workspace space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeading
          title="Absence Follow-up"
          description="Daily class attendance only: students with three or more unique absent dates."
          icon={AlertTriangle}
        />
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link to="/attendance">
              <ArrowLeft className="h-4 w-4" />
              Attendance
            </Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh absence follow-up"
            onClick={refresh}
            disabled={refreshing}
          >
            <RefreshCw
              className={"h-4 w-4 " + (refreshing ? "animate-spin motion-reduce:animate-none" : "")}
            />
          </Button>
        </div>
      </div>
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>{activeYear?.name ?? "Current academic year"}</strong> · Three or more unique
          absent days. Two daily sessions on the same date count as one day. Subject lesson absences are excluded.
        </p>
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <h3 className="flex items-center gap-2 font-semibold">
            <Users className="h-4 w-4 text-emerald-600" />
            Students requiring follow-up
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs text-amber-900">
              {loading || error ? "--" : alerts.length}
            </span>
          </h3>
          <span className="text-xs text-muted-foreground">15 students per page</span>
        </div>
        <DataTableToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search student, admission no., guardian, or class..."
        />
        <CardContent className="p-0">
          {error ? (
            <div className="space-y-3 p-8 text-center">
              <p className="font-semibold">Unable to load absence follow-up</p>
              <p className="text-sm text-muted-foreground">{error.message}</p>
              <Button variant="outline" onClick={refresh}>
                Try again
              </Button>
            </div>
          ) : loading ? (
            <div className="space-y-3 p-5" role="status" aria-label="Loading absence follow-up">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-12" />
              ))}
            </div>
          ) : !activeYear ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No active academic year is configured.
            </p>
          ) : !filtered.length ? (
            <div className="p-8 text-center">
              <p className="font-medium">
                {query
                  ? "No students match your search."
                  : "No students have reached the three-day absence threshold."}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Only recorded absences are counted.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Absent days</TableHead>
                    <TableHead>Parent / Guardian</TableHead>
                    <TableHead className="text-right">Contact</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map(({ student, days }, index) => (
                    <TableRow key={student.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {(currentPage - 1) * pageSize + index + 1}
                      </TableCell>
                      <TableCell>
                        <Link
                          className="font-semibold hover:text-emerald-700 hover:underline"
                          to="/students/$studentId"
                          params={{ studentId: String(student.id) }}
                        >
                          {student.fullName}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {student.admissionNo}
                        </p>
                      </TableCell>
                      <TableCell>{className(student)}</TableCell>
                      <TableCell>
                        <span
                          className={
                            "rounded-md px-2.5 py-1 text-xs font-semibold " +
                            (days >= 5
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-800")
                          }
                        >
                          {days} days
                        </span>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{student.parentName || "Not provided"}</p>
                        <p className="text-xs text-muted-foreground">
                          {student.parentRelationship || "Guardian"}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
                        {student.parentPhone && student.parentPhone !== "Not provided" ? (
                          <Button asChild size="sm" variant="outline">
                            <a href={`tel:${student.parentPhone}`}>
                              <Phone className="h-3.5 w-3.5" />
                              {student.parentPhone}
                            </a>
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">No phone provided</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50/50 px-4 py-3 text-xs text-muted-foreground">
                <p aria-live="polite">
                  Showing {(currentPage - 1) * pageSize + 1}-
                  {Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} students
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Previous
                  </Button>
                  <span>
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
