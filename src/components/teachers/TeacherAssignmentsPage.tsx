import { PageHeading } from "@/components/PageHeading";
import { UserRoundCheck as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment, isDepartmentScoped } from "@/lib/rbac";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getClasses } from "@/lib/classes-api";
import { getTerms } from "@/lib/terms-api";
import { getSubjects } from "@/lib/subjects-api";
import { getTeachers } from "@/lib/teachers-api";
import {
  createTeacherAssignment,
  deleteTeacherAssignment,
  getTeacherAssignments,
  updateTeacherAssignment,
} from "@/lib/teacher-assignments-api";
import type {
  ApiListResponse,
  Department,
  Subject,
  Teacher,
  TeacherAssignment,
  TeacherAssignmentInput,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { DataTablePagination, DataTableToolbar } from "@/components/DataTableControls";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Form {
  teacherId: string;
  subjectId: string;
  classId: string;
  departmentId: string;
  academicYearId: string;
  termId: string;
  isActive: boolean;
}
const empty: Form = {
  teacherId: "none",
  subjectId: "none",
  classId: "none",
  departmentId: "none",
  academicYearId: "none",
  termId: "none",
  isActive: true,
};
const list = <T,>(value: ApiListResponse<T> | T[] | undefined) =>
  Array.isArray(value) ? value : (value?.data ?? []);
const idOf = (value: number | { id: number } | null | undefined) =>
  typeof value === "number" ? value : (value?.id ?? null);
const nameOf = (value: number | { name?: string; fullName?: string } | null | undefined) =>
  !value
    ? "Not applicable"
    : typeof value === "number"
      ? `#${value}`
      : (value?.fullName ?? value?.name ?? "—");

export function TeacherAssignmentsPage() {
  const qc = useQueryClient();
  const authUser = getStoredUser();
  const canManage =
    authUser?.role === "SuperAdmin" ||
    authUser?.role === "Director" ||
    authUser?.role === "DeputyDirector";
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<TeacherAssignment | null>(null),
    [deleting, setDeleting] = useState<TeacherAssignment | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const assignmentsQ = useQuery({
    queryKey: ["teacher-assignments"],
    queryFn: () => getTeacherAssignments(),
  });
  const teachersQ = useQuery({ queryKey: ["teachers"], queryFn: getTeachers });
  const subjectsQ = useQuery({ queryKey: ["subjects"], queryFn: getSubjects });
  const classesQ = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const yearsQ = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const termsQ = useQuery({ queryKey: ["terms"], queryFn: getTerms });
  const departmentsQ = useQuery({
    queryKey: ["departments"],
    queryFn: () => apiRequest<ApiListResponse<Department> | Department[]>("/departments"),
  });
  const assignments = (assignmentsQ.data?.data ?? []).filter(
      (item) => !authUser || belongsToUserDepartment(authUser, item.departmentId),
    ),
    teachers = list(teachersQ.data),
    subjects = list(subjectsQ.data),
    classes = (classesQ.data ?? []).filter(
      (item) => !authUser || belongsToUserDepartment(authUser, item.departmentId),
    ),
    years = yearsQ.data?.data ?? [],
    terms = termsQ.data?.data ?? [],
    departments = list(departmentsQ.data).filter(
      (item) => !authUser || !isDepartmentScoped(authUser) || item.id === authUser.departmentId,
    );
  const selectedDepartment = Number(form.departmentId),
    selectedYear = Number(form.academicYearId);
  const availableClasses = classes.filter(
    (x) =>
      (!selectedDepartment || idOf(x.departmentId) === selectedDepartment) &&
      (!selectedYear || idOf(x.academicYearId) === selectedYear),
  );
  const availableTeachers = teachers.filter(
    (x) =>
      x.isActive && (x.teacherType === "General" || idOf(x.departmentId) === selectedDepartment),
  );
  const availableSubjects = subjects.filter(
    (x) =>
      x.isActive && (x.subjectType === "General" || idOf(x.departmentId) === selectedDepartment),
  );
  const availableTerms = terms
    .filter((x) => idOf(x.academicYearId) === selectedYear)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const close = () => {
    setOpen(false);
    setEditing(null);
    setForm(empty);
  };
  const openNew = () => {
    const year = years.find((x) => x.isActive);
    setEditing(null);
    setForm({ ...empty, academicYearId: year ? String(year.id) : "none" });
    setOpen(true);
  };
  const save = useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: TeacherAssignmentInput }) =>
      id ? updateTeacherAssignment({ id, data }) : createTeacherAssignment(data),
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
      toast.success(result.message ?? `Assignment ${editing ? "updated" : "created"} successfully`);
      close();
    },
    onError: showError,
  });
  const remove = useMutation({
    mutationFn: deleteTeacherAssignment,
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
      toast.success(result.message);
      setDeleting(null);
    },
    onError: showError,
  });
  const edit = (item: TeacherAssignment) => {
    setEditing(item);
    setForm({
      teacherId: String(idOf(item.teacherId)),
      subjectId: String(idOf(item.subjectId)),
      classId: String(idOf(item.classId)),
      departmentId: String(idOf(item.departmentId)),
      academicYearId: String(idOf(item.academicYearId)),
      termId: item.termId === null ? "none" : String(idOf(item.termId)),
      isActive: item.isActive,
    });
    setOpen(true);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      id: editing?.id ?? null,
      data: {
        teacherId: Number(form.teacherId),
        subjectId: Number(form.subjectId),
        classId: Number(form.classId),
        departmentId: Number(form.departmentId),
        academicYearId: Number(form.academicYearId),
        termId: form.termId === "none" ? null : Number(form.termId),
        isActive: form.isActive,
      },
    });
  };
  const invalid = [
    form.teacherId,
    form.subjectId,
    form.classId,
    form.departmentId,
    form.academicYearId,
  ].includes("none");
  const loading =
    assignmentsQ.isPending || teachersQ.isPending || subjectsQ.isPending || classesQ.isPending;
  const filteredAssignments = assignments.filter((item) => {
    const matchesSearch =
      `${nameOf(item.teacherId)} ${nameOf(item.subjectId)} ${nameOf(item.classId)} ${nameOf(item.departmentId)}`
        .toLowerCase()
        .includes(search.toLowerCase());
    return (
      matchesSearch &&
      (yearFilter === "all" || String(idOf(item.academicYearId)) === yearFilter) &&
      (departmentFilter === "all" || String(idOf(item.departmentId)) === departmentFilter) &&
      (statusFilter === "all" || String(item.isActive) === statusFilter)
    );
  });
  const pagedAssignments = filteredAssignments.slice((page - 1) * pageSize, page * pageSize);
  const resetPage = () => setPage(1);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeading
          icon={ModuleIcon}
          title={<>Teacher Assignments</>}
          description={<>Assign teachers and subjects to classes for an academic period.</>}
        />
        {canManage && (
          <Button onClick={openNew}>
            <Plus className="mr-2 h-4 w-4" />
            New Assignment
          </Button>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total Assignments" value={assignments.length} />
        <Stat label="Active" value={assignments.filter((x) => x.isActive).length} />
        <Stat
          label="Teachers Assigned"
          value={new Set(assignments.map((x) => idOf(x.teacherId))).size}
        />
      </div>
      <Card>
        <DataTableToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            resetPage();
          }}
          placeholder="Search teacher, subject, class or department..."
        >
          <Select
            value={yearFilter}
            onValueChange={(value) => {
              setYearFilter(value);
              resetPage();
            }}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All years</SelectItem>
              {years.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={departmentFilter}
            onValueChange={(value) => {
              setDepartmentFilter(value);
              resetPage();
            }}
          >
            <SelectTrigger className="w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {departments.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value);
              resetPage();
            }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="true">Active</SelectItem>
              <SelectItem value="false">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </DataTableToolbar>
        <CardContent className="p-0">
          {loading ? (
            <Empty text="Loading assignments..." />
          ) : filteredAssignments.length === 0 ? (
            <Empty
              text={
                assignments.length
                  ? "No assignments match the selected filters."
                  : "No teacher assignments found."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Academic Period</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedAssignments.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{nameOf(item.teacherId)}</TableCell>
                    <TableCell>{nameOf(item.subjectId)}</TableCell>
                    <TableCell>{nameOf(item.classId)}</TableCell>
                    <TableCell>{nameOf(item.departmentId)}</TableCell>
                    <TableCell>
                      <p>{nameOf(item.academicYearId)}</p>
                      <p className="text-xs text-muted-foreground">{nameOf(item.termId)}</p>
                    </TableCell>
                    <TableCell>
                      <Status active={item.isActive} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {canManage && (
                          <Button size="icon" variant="ghost" onClick={() => edit(item)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {canManage && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => setDeleting(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!loading && filteredAssignments.length > 0 && (
            <DataTablePagination
              page={page}
              pageSize={pageSize}
              total={filteredAssignments.length}
              onPageChange={setPage}
              onPageSizeChange={(value) => {
                setPageSize(value);
                setPage(1);
              }}
            />
          )}
        </CardContent>
      </Card>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value && !save.isPending) close();
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Assignment" : "New Teacher Assignment"}</DialogTitle>
              <DialogDescription>
                Select the academic context first; class, teacher, subject, and term choices update
                automatically.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Academic year">
                <Select
                  value={form.academicYearId}
                  onValueChange={(academicYearId) =>
                    setForm({ ...form, academicYearId, classId: "none", termId: "none" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      Select year
                    </SelectItem>
                    {years.map((x) => (
                      <SelectItem key={x.id} value={String(x.id)}>
                        {x.name}
                        {x.isActive ? " (Active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Department">
                <Select
                  value={form.departmentId}
                  onValueChange={(departmentId) =>
                    setForm({
                      ...form,
                      departmentId,
                      classId: "none",
                      teacherId: "none",
                      subjectId: "none",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      Select department
                    </SelectItem>
                    {departments
                      .filter((x) => x.isActive)
                      .map((x) => (
                        <SelectItem key={x.id} value={String(x.id)}>
                          {x.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Class">
                <Select
                  value={form.classId}
                  onValueChange={(classId) => setForm({ ...form, classId })}
                  disabled={form.departmentId === "none" || form.academicYearId === "none"}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      Select class
                    </SelectItem>
                    {availableClasses
                      .filter((x) => x.isActive)
                      .map((x) => (
                        <SelectItem key={x.id} value={String(x.id)}>
                          {x.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Term (optional)">
                <Select
                  value={form.termId}
                  onValueChange={(termId) => setForm({ ...form, termId })}
                  disabled={form.academicYearId === "none"}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No term</SelectItem>
                    {availableTerms.map((x) => (
                      <SelectItem key={x.id} value={String(x.id)}>
                        {x.name}
                        {x.isActive ? " (Active)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Teacher">
                <Select
                  value={form.teacherId}
                  onValueChange={(teacherId) => setForm({ ...form, teacherId })}
                  disabled={form.departmentId === "none"}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      Select teacher
                    </SelectItem>
                    {availableTeachers.map((x: Teacher) => (
                      <SelectItem key={x.id} value={String(x.id)}>
                        {x.fullName} ({x.teacherType})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Subject">
                <Select
                  value={form.subjectId}
                  onValueChange={(subjectId) => setForm({ ...form, subjectId })}
                  disabled={form.departmentId === "none"}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      Select subject
                    </SelectItem>
                    {availableSubjects.map((x: Subject) => (
                      <SelectItem key={x.id} value={String(x.id)}>
                        {x.name} ({x.subjectType})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <Label>Active</Label>
              <Switch
                checked={form.isActive}
                onCheckedChange={(isActive) => setForm({ ...form, isActive })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button disabled={save.isPending || invalid}>
                {save.isPending ? "Saving..." : "Save Assignment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => !value && !remove.isPending && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete assignment?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the selected teaching assignment.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={(e) => {
                e.preventDefault();
                if (deleting) remove.mutate(deleting.id);
              }}
            >
              {remove.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function showError(error: unknown) {
  toast.error(error instanceof Error ? error.message : "Unable to complete the request");
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card data-ui="stat">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold">{value}</p>
        </div>
        <ClipboardCheck className="h-5 w-5 text-primary" />
      </CardContent>
    </Card>
  );
}
function Status({ active }: { active: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-1 text-xs font-medium ${active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}
function Empty({ text }: { text: string }) {
  return <div className="p-10 text-center text-sm text-muted-foreground">{text}</div>;
}
