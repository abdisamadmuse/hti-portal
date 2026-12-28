import "./StudentProfile.css";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowLeft,
  CalendarCheck,
  Download,
  Pencil,
  Trash2,
  FileText,
  GraduationCap,
  ShieldAlert,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { deleteStudent, getStudent, studentKeys } from "@/lib/students-api";
import { toast } from "sonner";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment, hasPermission } from "@/lib/rbac";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StudentAttendanceTab } from "@/components/students/StudentAttendanceTab";

const nameOf = (value: number | { name: string } | null | undefined) => {
  if (typeof value === "number") return `#${value}`;
  if (!value) return "";
  return value.name ?? "";
};
const dateOf = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date(value))
    : "Not provided";

export function StudentProfilePage({ studentId }: { studentId: number }) {
  const authUser = getStoredUser();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeTab, setActiveTab] = useState("personal");
  const query = useQuery({
    queryKey: studentKeys.detail(studentId),
    queryFn: () => getStudent(studentId),
    enabled: Number.isFinite(studentId),
  });
  const remove = useMutation({
    mutationFn: deleteStudent,
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: studentKeys.all });
      toast.success(result.message);
      navigate({ to: "/students" });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to delete student"),
  });
  if (query.isPending) return <State text="Loading student profile..." />;
  if (query.isError)
    return (
      <div className="space-y-4">
        <Back />
        <State
          text={query.error instanceof Error ? query.error.message : "Unable to load student"}
        />
      </div>
    );
  const student = query.data.data;
  if (authUser && !belongsToUserDepartment(authUser, student.departmentId)) {
    return <State text="You are not authorized to view this student's department." />;
  }
  return (
    <div className="students-page student-profile w-full space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Back />
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Student Profile</h2>
            <p className="text-sm text-muted-foreground">Admission number: {student.admissionNo}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`w-fit rounded-full px-3 py-1 text-sm font-medium ${student.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}
          >
            {student.status}
          </span>
          {authUser && hasPermission(authUser, "students.edit") && (
            <Button asChild>
              <Link to="/students/edit/$studentId" params={{ studentId: String(student.id) }}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit Student
              </Link>
            </Button>
          )}
          {authUser && hasPermission(authUser, "students.delete") && (
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center gap-5 p-5 sm:flex-row">
          <div className="flex h-[90px] w-[90px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.fullName}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound className="h-12 w-12 text-primary" />
            )}
          </div>
          <div>
            <h3 className="text-xl font-semibold">{student.fullName}</h3>
            <p className="mt-1 text-muted-foreground">
              {student.gender} · {nameOf(student.programId)} · {nameOf(student.classId)}
              {student.classSectionId != null
                ? ` - ${typeof student.classSectionId === "number" ? student.classSectionId : student.classSectionId.name}`
                : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <span className="rounded-md bg-muted px-3 py-1">{nameOf(student.departmentId)}</span>
              <span className="rounded-md bg-muted px-3 py-1">
                {nameOf(student.academicYearId)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent p-0">
          <ProfileTab value="personal" icon={UserRound}>
            Personal
          </ProfileTab>
          <ProfileTab value="academic" icon={GraduationCap}>
            Academic
          </ProfileTab>
          <ProfileTab value="attendance" icon={CalendarCheck}>
            Attendance
          </ProfileTab>
          <ProfileTab value="discipline" icon={ShieldAlert}>
            Discipline
          </ProfileTab>
        </TabsList>
        <TabsContent value="personal" className="mt-0">
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Personal Information" icon={UserRound}>
              <Details
                rows={[
                  ["Full name", student.fullName],
                  ["Gender", student.gender],
                  ["Date of birth", dateOf(student.dateOfBirth)],
                  ["Phone", student.phone || "Not provided"],
                  ["Address", student.address || "Not provided"],
                ]}
              />
            </Section>
            <Section title="Parent / Guardian" icon={UsersRound}>
              <Details
                rows={[
                  ["Name", student.parentName],
                  ["Phone", student.parentPhone],
                  ["Relationship", student.parentRelationship],
                ]}
              />
            </Section>
            <Section title="Uploaded Documents" icon={FileText}>
              <div className="space-y-3">
                <DocumentLink label="Notary document" url={student.notaryDocumentUrl} />
                <DocumentLink label="Certificate document" url={student.certificateDocumentUrl} />
              </div>
            </Section>
          </div>
        </TabsContent>
        <TabsContent value="academic" className="mt-0">
          <div className="grid gap-6">
            <Section title="Current Enrollment" icon={GraduationCap}>
              <Details
                rows={[
                  ["Academic year", nameOf(student.academicYearId)],
                  ["Program", nameOf(student.programId)],
                  ["Department", nameOf(student.departmentId)],
                  [
                    "Class",
                    `${nameOf(student.classId)}${student.classSectionId != null ? ` - ${typeof student.classSectionId === "number" ? student.classSectionId : student.classSectionId.name}` : ""}`,
                  ],
                  ["Student status", student.status],
                ]}
              />
            </Section>
          </div>
        </TabsContent>
        <TabsContent value="attendance" className="mt-0">
          <StudentAttendanceTab key={studentId} student={student} />
        </TabsContent>
        <TabsContent value="discipline" className="mt-0">
          <EmptyPanel
            icon={ShieldAlert}
            title="No discipline records"
            text="Discipline incidents and actions recorded for this student will appear here."
          />
        </TabsContent>
      </Tabs>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete student?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes {student.fullName} and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                remove.mutate(student.id);
              }}
            >
              {remove.isPending ? "Deleting..." : "Delete Student"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
function Back() {
  return (
    <Button asChild variant="ghost" size="icon">
      <Link to="/students">
        <ArrowLeft className="h-5 w-5" />
      </Link>
    </Button>
  );
}
function ProfileTab({
  value,
  icon: Icon,
  children,
}: {
  value: string;
  icon: typeof UserRound;
  children: React.ReactNode;
}) {
  return (
    <TabsTrigger
      value={value}
      className="gap-2 rounded-none border-b-2 border-transparent px-4 py-3 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
    >
      <Icon className="h-4 w-4" />
      {children}
    </TabsTrigger>
  );
}
function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="py-8 text-center">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
function EmptyPanel({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof UserRound;
  title: string;
  text: string;
}) {
  return (
    <Card>
      <CardContent className="flex min-h-64 flex-col items-center justify-center p-10 text-center">
        <div className="mb-4 rounded-full bg-primary/10 p-4">
          <Icon className="h-7 w-7 text-primary" />
        </div>
        <Empty title={title} text={text} />
      </CardContent>
    </Card>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-2 text-3xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}
function State({ text }: { text: string }) {
  return (
    <Card>
      <CardContent className="p-10 text-center text-sm text-muted-foreground">{text}</CardContent>
    </Card>
  );
}
function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof UserRound;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Icon className="h-5 w-5 text-primary" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
function Details({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl className="divide-y">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="text-right text-sm font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
function DocumentLink({ label, url }: { label: string; url?: string | null }) {
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted"
    >
      <span className="flex items-center gap-2 text-sm font-medium">
        <FileText className="h-4 w-4 text-primary" />
        {label}
      </span>
      <Download className="h-4 w-4 text-muted-foreground" />
    </a>
  ) : (
    <div className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
      <FileText className="h-4 w-4" />
      {label} not uploaded
    </div>
  );
}
