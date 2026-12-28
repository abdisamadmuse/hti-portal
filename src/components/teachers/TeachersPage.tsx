import { Link } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import { PageHeading } from "@/components/PageHeading";
import { UsersRound as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment, isDepartmentScoped } from "@/lib/rbac";
import { getAcademicYears } from "@/lib/academic-years-api";
import {
  createTeacher,
  createTeacherAttendanceAccount,
  deleteTeacher,
  getTeachers,
  updateTeacher,
  type TeacherAttendanceAccountResult,
} from "@/lib/teachers-api";
import type {
  AcademicYear,
  ApiListResponse,
  Department,
  Teacher,
  TeacherGender,
  TeacherInput,
  TeacherType,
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
import { Input } from "@/components/ui/input";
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

type Form = Omit<TeacherInput, "departmentId" | "academicYearId"> & {
  departmentId: string;
  academicYearId: string;
};
const empty: Form = {
  fullName: "",
  gender: "Male",
  phone: "",
  email: "",
  address: "",
  qualification: "",
  teacherType: "General",
  departmentId: "none",
  academicYearId: "none",
  hireDate: "",
  photoUrl: "",
  isActive: true,
};
const list = <T,>(value: ApiListResponse<T> | T[] | undefined) =>
  Array.isArray(value) ? value : (value?.data ?? []);
const idOf = (value: number | { id: number } | null | undefined) =>
  typeof value === "number" ? value : (value?.id ?? null);
const nameOf = (value: number | Department | AcademicYear | null | undefined) =>
  !value
    ? "Not applicable"
    : typeof value === "number"
      ? `#${value}`
      : (value?.name ?? "Not applicable");

export function TeachersPage() {
  const qc = useQueryClient();
  const authUser = getStoredUser();
  const canManage =
    authUser?.role === "SuperAdmin" ||
    authUser?.role === "Director" ||
    authUser?.role === "DeputyDirector";
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<Teacher | null>(null),
    [deleting, setDeleting] = useState<Teacher | null>(null);
  const [attendanceLogin, setAttendanceLogin] = useState<{
    teacherName: string;
    data: TeacherAttendanceAccountResult["data"];
  } | null>(null);
  const [credentialsCopied, setCredentialsCopied] = useState(false);
  const [creatingLoginFor, setCreatingLoginFor] = useState<number | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [search, setSearch] = useState(""),
    [typeFilter, setTypeFilter] = useState("all"),
    [statusFilter, setStatusFilter] = useState("all"),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10);
  const teachersQ = useQuery({ queryKey: ["teachers"], queryFn: getTeachers });
  const departmentsQ = useQuery({
    queryKey: ["departments"],
    queryFn: () => apiRequest<ApiListResponse<Department> | Department[]>("/departments"),
  });
  const yearsQ = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const teachers = list(teachersQ.data).filter(
      (item) => !authUser || belongsToUserDepartment(authUser, item.departmentId),
    ),
    departments = list(departmentsQ.data).filter(
      (item) =>
        item.isActive &&
        (!authUser || !isDepartmentScoped(authUser) || item.id === authUser.departmentId),
    ),
    years = yearsQ.data?.data ?? [];
  const close = () => {
    setOpen(false);
    setEditing(null);
    setForm(empty);
  };
  const openNew = () => {
    const activeYear = years.find((x) => x.isActive);
    setEditing(null);
    setForm({ ...empty, academicYearId: activeYear ? String(activeYear.id) : "none" });
    setOpen(true);
  };
  const save = useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: TeacherInput }) =>
      id ? updateTeacher({ id, data }) : createTeacher(data),
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["teachers"] });
      toast.success(result.message ?? `Teacher ${editing ? "updated" : "created"} successfully`);
      close();
    },
    onError: showError,
  });
  const remove = useMutation({
    mutationFn: deleteTeacher,
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["teachers"] });
      toast.success(result.message ?? "Teacher deleted successfully");
      setDeleting(null);
    },
    onError: showError,
  });
  const createAttendanceLogin = async (teacherId: number) => {
    setAttendanceLogin(null);
    setCredentialsCopied(false);
    setCreatingLoginFor(teacherId);
    try {
      const result = await createTeacherAttendanceAccount(teacherId);
      const teacher = teachers.find((item) => item.id === teacherId);
      setAttendanceLogin({
        teacherName: teacher?.fullName ?? result.data.user.fullName,
        data: result.data,
      });
      toast.success(result.message);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast.error("This teacher or phone already has an account.");
      } else if (error instanceof ApiError && error.status === 404) {
        toast.error("Teacher profile not found.");
      } else {
        showError(error);
      }
    } finally {
      setCreatingLoginFor(null);
    }
  };
  const copyAttendanceCredentials = async () => {
    if (!attendanceLogin) return;
    try {
      await navigator.clipboard.writeText(
        `Username: ${attendanceLogin.data.user.username}\nTemporary password: ${attendanceLogin.data.temporaryPassword}`,
      );
      setCredentialsCopied(true);
      toast.success("Credentials copied. Share them securely.");
    } catch {
      toast.error("Could not copy credentials. Select and copy them manually.");
    }
  };
  const edit = (item: Teacher) => {
    setEditing(item);
    setForm({
      fullName: item.fullName,
      gender: item.gender,
      phone: item.phone,
      email: item.email,
      address: item.address ?? "",
      qualification: item.qualification,
      teacherType: item.teacherType,
      departmentId: String(idOf(item.departmentId) ?? "none"),
      academicYearId: String(idOf(item.academicYearId) ?? "none"),
      hireDate: item.hireDate.slice(0, 10),
      photoUrl: item.photoUrl ?? "",
      isActive: item.isActive,
    });
    setOpen(true);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      id: editing?.id ?? null,
      data: {
        fullName: form.fullName.trim(),
        gender: form.gender,
        phone: form.phone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        qualification: form.qualification.trim(),
        teacherType: form.teacherType,
        departmentId: form.teacherType === "Core" ? Number(form.departmentId) : null,
        academicYearId: Number(form.academicYearId),
        hireDate: form.hireDate,
        photoUrl: form.photoUrl.trim(),
        isActive: form.isActive,
      },
    });
  };
  const invalid =
    !form.fullName.trim() ||
    !form.phone.trim() ||
    !form.email.trim() ||
    !form.qualification.trim() ||
    !form.hireDate ||
    form.academicYearId === "none" ||
    (form.teacherType === "Core" && form.departmentId === "none");
  const filteredTeachers = teachers.filter((item) => {
    const matchesSearch =
      `${item.fullName} ${item.phone} ${item.email} ${item.qualification} ${nameOf(item.departmentId)}`
        .toLowerCase()
        .includes(search.toLowerCase());
    return (
      matchesSearch &&
      (typeFilter === "all" || item.teacherType === typeFilter) &&
      (statusFilter === "all" || String(item.isActive) === statusFilter)
    );
  });
  const pagedTeachers = filteredTeachers.slice((page - 1) * pageSize, page * pageSize);
  const resetPage = () => setPage(1);

  return (
    <div className="teachers-page students-page space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl font-semibold tracking-tight">Teachers</h2><p className="text-sm text-muted-foreground">Manage general and department teaching staff.</p></div>
        {canManage && (
          <Button className="h-[34px] rounded-lg px-3 text-xs" onClick={openNew}>
            <Plus className="mr-2 h-4 w-4" />
            New Teacher
          </Button>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Stat label="Total Teachers" value={teachers.length} />
        <Stat label="General" value={teachers.filter((x) => x.teacherType === "General").length} />
        <Stat label="Core" value={teachers.filter((x) => x.teacherType === "Core").length} />
      </div>
      <Card>
        <DataTableToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            resetPage();
          }}
          placeholder="Search teacher, phone, email or qualification..."
        >
          <Select
            value={typeFilter}
            onValueChange={(value) => {
              setTypeFilter(value);
              resetPage();
            }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="General">General</SelectItem>
              <SelectItem value="Core">Core</SelectItem>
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
      </Card>
      <Card className="student-table-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"><h3 className="font-semibold">Teachers <span className="text-muted-foreground">({filteredTeachers.length.toLocaleString()})</span></h3><p className="text-xs text-muted-foreground" aria-live="polite">{teachersQ.isFetching ? "Updating teachers…" : "Teacher directory"}</p></div>
        <CardContent className="p-0">
          {teachersQ.isPending ? (
            <Empty text="Loading teachers..." />
          ) : filteredTeachers.length === 0 ? (
            <Empty
              text={
                teachers.length ? "No teachers match the selected filters." : "No teachers found."
              }
            />
          ) : (
            <Table className="student-directory">
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Academic Year</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedTeachers.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Link
                        className="font-medium hover:text-emerald-700 hover:underline"
                        to="/teachers/$teacherId"
                        params={{ teacherId: String(item.id) }}
                      >
                        {item.fullName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{item.qualification}</p>
                    </TableCell>
                    <TableCell>
                      <p>{item.phone}</p>
                      <p className="text-xs text-muted-foreground">{item.email}</p>
                    </TableCell>
                    <TableCell>{item.teacherType}</TableCell>
                    <TableCell>{nameOf(item.departmentId)}</TableCell>
                    <TableCell>{nameOf(item.academicYearId)}</TableCell>
                    <TableCell>
                      <Status active={item.isActive} />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-1">
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="border-blue-100 bg-blue-50 text-blue-700 hover:bg-blue-100"
                        >
                          <Link
                            aria-label={"View profile for " + item.fullName}
                            to="/teachers/$teacherId"
                            params={{ teacherId: String(item.id) }}
                          >
                            <Eye className="h-4 w-4" />
                            View Profile
                          </Link>
                        </Button>
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            title={
                              item.phone
                                ? "Create an AttendanceTaker login for this teacher"
                                : "Add a phone number to the teacher profile first"
                            }
                            disabled={!item.phone || creatingLoginFor !== null}
                            onClick={() => void createAttendanceLogin(item.id)}
                          >
                            <KeyRound className="mr-1.5 h-4 w-4" />
                            {creatingLoginFor === item.id
                              ? "Creating..."
                              : "Create attendance login"}
                          </Button>
                        )}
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
          {!teachersQ.isPending && filteredTeachers.length > 0 && (
            <DataTablePagination
              page={page}
              pageSize={pageSize}
              total={filteredTeachers.length}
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
              <DialogTitle>{editing ? "Edit Teacher" : "New Teacher"}</DialogTitle>
              <DialogDescription>
                Core teachers require a department; General teachers do not.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name">
                <Input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </Field>
              <Field label="Gender">
                <Select
                  value={form.gender}
                  onValueChange={(gender: TeacherGender) => setForm({ ...form, gender })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Phone">
                <Input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </Field>
              <Field label="Email">
                <Input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </Field>
              <Field label="Qualification">
                <Input
                  required
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                />
              </Field>
              <Field label="Teacher type">
                <Select
                  value={form.teacherType}
                  onValueChange={(teacherType: TeacherType) =>
                    setForm({
                      ...form,
                      teacherType,
                      departmentId: teacherType === "General" ? "none" : form.departmentId,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="General">General</SelectItem>
                    <SelectItem value="Core">Core</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              {form.teacherType === "Core" && (
                <Field label="Department">
                  <Select
                    value={form.departmentId}
                    onValueChange={(departmentId) => setForm({ ...form, departmentId })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" disabled>
                        Select department
                      </SelectItem>
                      {departments.map((x) => (
                        <SelectItem key={x.id} value={String(x.id)}>
                          {x.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <Field label="Academic year">
                <Select
                  value={form.academicYearId}
                  onValueChange={(academicYearId) => setForm({ ...form, academicYearId })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select year" />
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
              <Field label="Hire date">
                <Input
                  type="date"
                  required
                  value={form.hireDate}
                  onChange={(e) => setForm({ ...form, hireDate: e.target.value })}
                />
              </Field>
              <Field label="Photo URL">
                <Input
                  value={form.photoUrl}
                  onChange={(e) => setForm({ ...form, photoUrl: e.target.value })}
                />
              </Field>
              <Field label="Address">
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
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
              <Button type="button" variant="outline" disabled={save.isPending} onClick={close}>
                Cancel
              </Button>
              <Button disabled={save.isPending || invalid}>
                {save.isPending ? "Saving..." : "Save Teacher"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(attendanceLogin)}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setAttendanceLogin(null);
            setCredentialsCopied(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Attendance login created</DialogTitle>
            <DialogDescription>
              {attendanceLogin?.teacherName} can sign in with the phone number on their teacher
              profile.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field label="Username">
              <Input
                readOnly
                autoComplete="off"
                value={attendanceLogin?.data.user.username ?? ""}
              />
            </Field>
            <Field label="Temporary password">
              <Input
                readOnly
                autoComplete="off"
                value={attendanceLogin?.data.temporaryPassword ?? ""}
                className="font-mono"
              />
            </Field>
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Copy these credentials now and share the password securely. It will not be shown again
              after closing this screen.
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => void copyAttendanceCredentials()}
            >
              {credentialsCopied ? (
                <Check className="mr-2 h-4 w-4" />
              ) : (
                <Copy className="mr-2 h-4 w-4" />
              )}
              {credentialsCopied ? "Copied" : "Copy credentials"}
            </Button>
            <Button
              type="button"
              onClick={() => {
                setAttendanceLogin(null);
                setCredentialsCopied(false);
              }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => !value && !remove.isPending && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete teacher?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {deleting?.fullName}.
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
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className={"student-stat stat-" + (label === "General" ? "blue" : label === "Core" ? "violet" : "emerald")}>
      <CardContent className="relative flex items-center gap-3 overflow-hidden px-4 py-3">
        <div className="stat-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"><Users className="h-5 w-5" /></div>
        <div className="relative z-10 min-w-0">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-xl font-semibold tracking-tight tabular-nums">{value.toLocaleString()}</p>
        </div>
        <div className="stat-decoration" aria-hidden="true"><Users /></div>
      </CardContent>
    </Card>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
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
