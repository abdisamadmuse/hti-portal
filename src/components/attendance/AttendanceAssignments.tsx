import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getStoredUser } from "@/lib/auth";
import { getClasses } from "@/lib/classes-api";
import { getDashboardDepartments } from "@/lib/dashboard-api";
import { getTerms } from "@/lib/terms-api";
import {
  attendanceAdminRoles,
  attendanceClassLabel,
  getAttendanceAssignees,
  getClassAttendanceAssignments,
  assignAttendanceClass,
  revokeAttendanceClass,
} from "@/lib/attendance-v2-api";
import { AttendanceField, attendanceControl } from "./AttendanceEntryV2";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AttendanceAssignments({ year }: { year: string }) {
  const user = getStoredUser();
  if (!user || !attendanceAdminRoles.includes(user.role)) return null;
  return <AssignmentManager key={year} year={year} />;
}
function AssignmentManager({ year }: { year: string }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ userId: "", classId: "", termId: "" });
  const [message, setMessage] = useState("");
  const users = useQuery({
    queryKey: ["attendance-v2", "assignees"],
    queryFn: getAttendanceAssignees,
  });
  const classes = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const departments = useQuery({ queryKey: ["departments"], queryFn: getDashboardDepartments });
  const terms = useQuery({ queryKey: ["terms"], queryFn: getTerms });
  const assignments = useQuery({
    queryKey: ["attendance-v2", "class-assignments", year],
    queryFn: () => getClassAttendanceAssignments(year),
    enabled: !!year,
  });
  const refresh = () => {
    for (const key of ["class-assignments", "entry-scopes", "report-scopes", "monthly"]) {
      void qc.invalidateQueries({ queryKey: ["attendance-v2", key] });
    }
  };
  const assign = useMutation({
    mutationFn: () =>
      assignAttendanceClass({
        userId: Number(form.userId),
        classId: Number(form.classId),
        termId: Number(form.termId),
        academicYearId: Number(year),
      }),
    onSuccess: () => {
      setMessage("Class assigned successfully.");
      refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: revokeAttendanceClass,
    onSuccess: () => {
      setMessage("Assignment revoked.");
      refresh();
    },
  });
  const id = (value: number | { id: number } | null | undefined) =>
    typeof value === "number" ? value : value?.id;
  const eligibleClasses =
    classes.data?.filter((c) => String(id(c.academicYearId)) === year && c.isActive) ?? [];
  const eligibleTerms = terms.data?.data.filter((t) => String(id(t.academicYearId)) === year) ?? [];
  const queries = [users, classes, terms, assignments, departments];
  const classLabel = (classId: number, fallback?: string) => {
    const classroom = classes.data?.find((c) => c.id === classId);
    const departmentId = classroom ? id(classroom.departmentId) : undefined;
    return attendanceClassLabel({
      classId,
      className: classroom?.name ?? fallback,
      departmentId,
      departmentName:
        departments.data?.find((d) => d.id === departmentId)?.name ??
        (typeof classroom?.departmentId === "object" ? classroom.departmentId?.name : undefined),
    });
  };
  const error = queries.find((q) => q.isError)?.error ?? assign.error ?? revoke.error;
  const busy = assign.isPending || revoke.isPending;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance taker class assignments</CardTitle>
        <p className="text-sm text-muted-foreground">
          Assign classes directly for the selected academic year and term. No teacher profile or
          subject assignment is needed.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {queries.some((q) => q.isPending) && <p role="status">Loading assignments…</p>}
        {error && (
          <div role="alert" className="text-destructive">
            {error.message}{" "}
            <Button
              variant="outline"
              onClick={() => {
                queries.forEach((q) => void q.refetch());
              }}
            >
              Retry
            </Button>
          </div>
        )}
        {message && <p role="status">{message}</p>}
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-3">
          <AttendanceField label="Attendance taker">
            <select
              className={attendanceControl}
              value={form.userId}
              onChange={(e) => setForm((f) => ({ ...f, userId: e.target.value }))}
            >
              <option value="">Select attendance taker</option>
              {users.data?.data.map((u) => (
                <option value={u.id} key={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
          </AttendanceField>
          <AttendanceField label="Class">
            <select
              className={attendanceControl}
              value={form.classId}
              onChange={(e) => setForm((f) => ({ ...f, classId: e.target.value }))}
            >
              <option value="">Select class</option>
              {eligibleClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {classLabel(c.id)}
                </option>
              ))}
            </select>
          </AttendanceField>
          <AttendanceField label="Term">
            <select
              className={attendanceControl}
              value={form.termId}
              onChange={(e) => setForm((f) => ({ ...f, termId: e.target.value }))}
            >
              <option value="">Select term</option>
              {eligibleTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </AttendanceField>
        </fieldset>
        <Button
          disabled={
            busy ||
            !form.userId ||
            !form.classId ||
            !form.termId ||
            queries.some((q) => q.isPending || q.isError)
          }
          onClick={() => {
            setMessage("");
            assign.mutate();
          }}
        >
          {assign.isPending ? "Assigning…" : "Assign class"}
        </Button>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] text-left text-sm">
            <caption className="sr-only">Active attendance taker assignments</caption>
            <thead>
              <tr>
                {["Attendance taker", "Class", "Term", "Action"].map((h) => (
                  <th scope="col" key={h} className="border-b p-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assignments.data?.data.map((a) => (
                <tr key={a.id}>
                  <td className="border-b p-2">
                    {users.data?.data.find((u) => u.id === a.userId)?.fullName ??
                      `User ${a.userId}`}
                  </td>
                  <td className="border-b p-2">{classLabel(a.classId, a.className)}</td>
                  <td className="border-b p-2">
                    {eligibleTerms.find((t) => t.id === a.termId)?.name ?? a.termId}
                  </td>
                  <td className="border-b p-2">
                    <Button
                      variant="outline"
                      disabled={busy}
                      aria-label={`Revoke class assignment ${a.id}`}
                      onClick={() => {
                        setMessage("");
                        revoke.mutate(a.id);
                      }}
                    >
                      {revoke.isPending && revoke.variables === a.id ? "Revoking…" : "Revoke"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {assignments.isSuccess && !assignments.data.data.length && (
          <p>No active class assignments for this year.</p>
        )}
      </CardContent>
    </Card>
  );
}
