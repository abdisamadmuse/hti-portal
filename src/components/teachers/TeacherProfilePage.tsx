import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { getTeacher } from "@/lib/teachers-api";
import { getTeacherAssignments } from "@/lib/teacher-assignments-api";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getSubjects } from "@/lib/subjects-api";
import { getClasses } from "@/lib/classes-api";
import { getTerms } from "@/lib/terms-api";
import { apiRequest } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment, canAccessPath } from "@/lib/rbac";
import type { ApiListResponse, Department, Teacher } from "@/lib/types";
import { PageHeading } from "@/components/PageHeading";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const list = <T,>(value: ApiListResponse<T> | T[] | undefined): T[] =>
  Array.isArray(value) ? value : (value?.data ?? []);
const idOf = (value: number | { id: number } | null | undefined) =>
  typeof value === "number" ? value : value?.id;
function entityName(
  value: number | { id: number; name: string } | null | undefined,
  names: Map<number, string>,
) {
  if (value == null) return "Not assigned";
  return typeof value === "number" ? (names.get(value) ?? `#${value}`) : value.name;
}
function dateLabel(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "Not provided";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "long" }).format(
    new Date(value),
  );
}

export function TeacherProfilePage({ teacherId }: { teacherId: number }) {
  const user = getStoredUser();
  const [tab, setTab] = useState("personal");
  const validId = Number.isInteger(teacherId) && teacherId > 0;
  const teacherQuery = useQuery({
    queryKey: ["teachers", teacherId],
    queryFn: () => getTeacher(teacherId),
    enabled: validId && !!user,
  });
  const response = teacherQuery.data;
  const teacher: Teacher | undefined = response
    ? "data" in response
      ? response.data
      : response
    : undefined;
  const permitted = !!user && !!teacher && belongsToUserDepartment(user, teacher.departmentId);
  const showAssignments = permitted && canAccessPath(user, "/teacher-assignments");
  const yearsQuery = useQuery({
    queryKey: ["academic-years"],
    queryFn: getAcademicYears,
    enabled: permitted,
  });
  const departmentsQuery = useQuery({
    queryKey: ["departments"],
    queryFn: () => apiRequest<ApiListResponse<Department> | Department[]>("/departments"),
    enabled: permitted,
  });
  const assignmentsQuery = useQuery({
    queryKey: ["teacher-assignments", "teacher-profile", teacherId],
    queryFn: () => getTeacherAssignments({ teacherId }),
    enabled: showAssignments && tab === "assignments",
  });
  const subjectsQuery = useQuery({
    queryKey: ["subjects"],
    queryFn: getSubjects,
    enabled: showAssignments && tab === "assignments",
  });
  const classesQuery = useQuery({
    queryKey: ["classes"],
    queryFn: getClasses,
    enabled: showAssignments && tab === "assignments",
  });
  const termsQuery = useQuery({
    queryKey: ["terms"],
    queryFn: getTerms,
    enabled: showAssignments && tab === "assignments",
  });
  const names = {
    departments: new Map(list(departmentsQuery.data).map((item) => [item.id, item.name])),
    years: new Map(list(yearsQuery.data).map((item) => [item.id, item.name])),
    subjects: new Map(list(subjectsQuery.data).map((item) => [item.id, item.name])),
    classes: new Map((classesQuery.data ?? []).map((item) => [item.id, item.name])),
    terms: new Map(list(termsQuery.data).map((item) => [item.id, item.name])),
  };
  const assignments = (assignmentsQuery.data?.data ?? []).filter(
    (item) =>
      idOf(item.teacherId) === teacherId &&
      !!user &&
      belongsToUserDepartment(user, item.departmentId),
  );
  const back = (
    <Button asChild variant="outline" size="sm">
      <Link to="/teachers">
        <ArrowLeft className="h-4 w-4" />
        Back to Teachers
      </Link>
    </Button>
  );
  if (!validId)
    return (
      <div className="space-y-4">
        {back}
        <ProfileState
          title="Invalid teacher profile"
          message="Choose a teacher from the Teachers page."
        />
      </div>
    );
  if (teacherQuery.isPending)
    return (
      <div className="space-y-4" role="status" aria-label="Loading teacher profile">
        {back}
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  if (teacherQuery.isError)
    return (
      <div className="space-y-4">
        {back}
        <ProfileState
          title="Could not load teacher profile"
          message={teacherQuery.error.message}
          onRetry={() => void teacherQuery.refetch()}
        />
      </div>
    );
  if (!teacher)
    return (
      <div className="space-y-4">
        {back}
        <ProfileState
          title="Teacher not found"
          message="This teacher profile is no longer available."
        />
      </div>
    );
  if (!permitted)
    return (
      <div className="space-y-4">
        {back}
        <ProfileState
          title="Access restricted"
          message="You do not have access to this teacher's department."
        />
      </div>
    );
  const initials = teacher.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const lookupError = yearsQuery.isError || departmentsQuery.isError;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeading
          icon={GraduationCap}
          title="Teacher Profile"
          description="Contact information, employment details, and teaching assignments."
        />
        {back}
      </div>
      <Card className="overflow-hidden">
        <div className="h-1.5 bg-emerald-500" />
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
          <Avatar className="h-20 w-20 shrink-0 ring-4 ring-emerald-50">
            <AvatarImage src={teacher.photoUrl ?? undefined} alt={teacher.fullName} />
            <AvatarFallback className="bg-emerald-100 text-2xl font-semibold text-emerald-800">
              {initials || <UserRound />}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h3 className="text-2xl font-semibold tracking-tight">{teacher.fullName}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {teacher.qualification || "Qualification not provided"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="secondary">{teacher.teacherType} Teacher</Badge>
              <Badge variant="outline">{entityName(teacher.departmentId, names.departments)}</Badge>
            </div>
          </div>
          <Badge
            className={
              teacher.isActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-100 text-slate-600"
            }
            variant="outline"
          >
            {teacher.isActive ? "Active" : "Inactive"}
          </Badge>
        </CardContent>
      </Card>
      {lookupError && (
        <p role="status" className="text-xs text-muted-foreground">
          Some department or academic-year labels are unavailable. Reference numbers are shown where
          needed.
        </p>
      )}
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <TabsList className="h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="personal" className="gap-2">
            <UserRound className="h-4 w-4" />
            Personal & Employment
          </TabsTrigger>
          {showAssignments && (
            <TabsTrigger value="assignments" className="gap-2">
              <BookOpen className="h-4 w-4" />
              Teaching Assignments
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="personal">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserRound className="h-4 w-4 text-emerald-600" />
                  Personal Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y divide-slate-100">
                  <Detail label="Full name">{teacher.fullName}</Detail>
                  <Detail label="Gender">{teacher.gender}</Detail>
                  <Detail label="Phone" icon={Phone}>
                    {teacher.phone ? (
                      <a
                        className="break-all text-emerald-700 hover:underline"
                        href={`tel:${teacher.phone}`}
                      >
                        {teacher.phone}
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </Detail>
                  <Detail label="Email" icon={Mail}>
                    {teacher.email ? (
                      <a
                        className="break-all text-emerald-700 hover:underline"
                        href={`mailto:${teacher.email}`}
                      >
                        {teacher.email}
                      </a>
                    ) : (
                      "Not provided"
                    )}
                  </Detail>
                  <Detail label="Address" icon={MapPin}>
                    {teacher.address || "Not provided"}
                  </Detail>
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BriefcaseBusiness className="h-4 w-4 text-emerald-600" />
                  Employment Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y divide-slate-100">
                  <Detail label="Qualification">{teacher.qualification || "Not provided"}</Detail>
                  <Detail label="Teacher type">{teacher.teacherType}</Detail>
                  <Detail label="Department">
                    {entityName(teacher.departmentId, names.departments)}
                  </Detail>
                  <Detail label="Academic year">
                    {entityName(teacher.academicYearId, names.years)}
                  </Detail>
                  <Detail label="Hire date" icon={CalendarDays}>
                    {dateLabel(teacher.hireDate)}
                  </Detail>
                  <Detail label="Status">{teacher.isActive ? "Active" : "Inactive"}</Detail>
                </dl>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        {showAssignments && (
          <TabsContent value="assignments">
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-base">Teaching Assignments</CardTitle>
                <Button asChild variant="outline" size="sm">
                  <Link to="/teacher-assignments">Open Assignments</Link>
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                {assignmentsQuery.isPending ? (
                  <div
                    className="space-y-3 p-5"
                    role="status"
                    aria-label="Loading teaching assignments"
                  >
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : assignmentsQuery.isError ? (
                  <ProfileState
                    title="Assignments unavailable"
                    message={assignmentsQuery.error.message}
                    onRetry={() => void assignmentsQuery.refetch()}
                  />
                ) : !assignments.length ? (
                  <ProfileState
                    title="No teaching assignments"
                    message="No assignments have been added for this teacher."
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Subject</TableHead>
                        <TableHead>Class</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Academic year</TableHead>
                        <TableHead>Term</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assignments.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>{entityName(item.subjectId, names.subjects)}</TableCell>
                          <TableCell>{entityName(item.classId, names.classes)}</TableCell>
                          <TableCell>{entityName(item.departmentId, names.departments)}</TableCell>
                          <TableCell>{entityName(item.academicYearId, names.years)}</TableCell>
                          <TableCell>{entityName(item.termId, names.terms)}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                item.isActive
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }
                            >
                              {item.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
function Detail({
  label,
  children,
  icon: Icon,
}: {
  label: string;
  children: ReactNode;
  icon?: typeof Phone;
}) {
  return (
    <div className="grid gap-1 py-3 text-sm sm:grid-cols-[140px_1fr] sm:gap-4">
      <dt className="flex items-center gap-2 text-muted-foreground">
        {Icon && <Icon className="h-3.5 w-3.5" />}
        {label}
      </dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  );
}
function ProfileState({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-100 bg-white p-8 text-center">
      <GraduationCap className="mb-2 h-8 w-8 text-emerald-600" />
      <p className="font-semibold">{title}</p>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" />
          Try again
        </Button>
      )}
    </div>
  );
}
