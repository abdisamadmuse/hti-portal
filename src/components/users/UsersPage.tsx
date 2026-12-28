import { PageHeading } from "@/components/PageHeading";
import { ShieldCheck as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, RefreshCw, ShieldCheck, Trash2, UserCheck, UserCog } from "lucide-react";
import { toast } from "sonner";

import { getStoredUser } from "@/lib/auth";
import { getTeachers } from "@/lib/teachers-api";
import {
  assignedTeachers,
  linkedTeacherId,
  assignedDepartmentIds,
  getUsers,
  getUserDepartments,
  saveUser,
  setUserStatus,
  removeUser,
  roleNeedsDepartment,
  roleNeedsShift,
  userFormError,
  type UserForm,
} from "@/lib/users-api";
import { Checkbox } from "@/components/ui/checkbox";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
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
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

const roles = [
  "SuperAdmin",
  "Director",
  "DeputyDirector",
  "HeadDepartment",
  "StudentAffairs",
  "AttendanceTaker",
  "Teacher",
  "ExamManager",
];
const shifts = ["Morning", "Afternoon", "All"] as const;

const initialUser: UserForm = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  role: "AttendanceTaker",
  teacherId: null,
  departmentIds: [],
  attendanceShift: "All",
  isActive: true,
};
export function UsersPage() {
  const user = getStoredUser();
  if (user?.role !== "SuperAdmin") return null;
  return <UsersManager />;
}

function UsersManager() {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(initialUser);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [validationError, setValidationError] = useState("");
  const [changePassword, setChangePassword] = useState(false);
  const isTeacher = form.role === "Teacher";
  const profiles = useQuery({
    queryKey: ["teachers"],
    queryFn: getTeachers,
    enabled: isOpen && isTeacher,
  });
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: getUsers });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: getUserDepartments });
  const saveMutation = useMutation({
    mutationFn: async (variables: Parameters<typeof saveUser>[0]) => {
      if (variables.user.role === "Teacher") {
        const latest = await usersQuery.refetch({ throwOnError: true });
        if (
          !latest.data ||
          assignedTeachers(latest.data.data, variables.id).has(variables.user.teacherId)
        )
          throw new Error("This teacher profile is already assigned to another account.");
      }
      return saveUser(variables);
    },
    onSuccess: async (result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success(result.message || `User ${variables.id ? "updated" : "created"} successfully`);
      setForm(initialUser);
      setEditingId(null);
      setIsOpen(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Unable to save user"),
  });
  const statusMutation = useMutation({
    mutationFn: setUserStatus,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success(result.message || "User status updated successfully");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to change user status"),
  });
  const deleteMutation = useMutation({
    mutationFn: removeUser,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success(result.message || "User deleted successfully");
      setDeletingUser(null);
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to delete user"),
  });

  const users = usersQuery.data?.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const departmentNames = new Map(
    departments.map((department) => [department.id, department.name]),
  );
  const activeCount = users.filter((user) => user.isActive).length;
  const roleCount = new Set(users.map((user) => user.role)).size;
  const needsDepartment = roleNeedsDepartment(form.role);
  const needsShift = roleNeedsShift(form.role);
  const teachers = Array.isArray(profiles.data) ? profiles.data : (profiles.data?.data ?? []);
  const taken = assignedTeachers(users, editingId);
  const options = teachers.map((t) => {
    const department = t.department ?? (typeof t.departmentId === "object" ? t.departmentId : null);
    const name = department?.name ?? departmentNames.get(Number(t.departmentId)) ?? "No department";
    const id = Number(t.id);
    return {
      id,
      label: t.fullName + " · " + name,
      disabled: taken.has(id) || (t.userId != null && Number(t.userId) !== editingId),
    };
  });
  const teacherId =
    form.teacherId ??
    (editingId == null ? null : (teachers.find((t) => Number(t.userId) === editingId)?.id ?? null));
  const selected = options.find((t) => t.id === teacherId);
  const account = { ...form, teacherId };
  const formError =
    userFormError(account, editingId != null) ||
    (isTeacher && !selected
      ? "Select a registered teacher profile."
      : isTeacher && selected?.disabled
        ? "This teacher profile is already assigned to another account."
        : "");
  const teacherUnavailable =
    isTeacher && (profiles.isPending || profiles.isError || usersQuery.isError);
  const departmentsUnavailable = departmentsQuery.isPending || departmentsQuery.isError;
  function departmentLabels(user: User) {
    return assignedDepartmentIds(user).map((id) => {
      const populated = user.departmentIds?.find((d) => typeof d === "object" && d.id === id);
      return (
        departmentNames.get(id) ??
        (typeof populated === "object" ? populated.name : undefined) ??
        (typeof user.departmentId === "object" && user.departmentId?.id === id
          ? user.departmentId.name
          : undefined) ??
        `Department #${id}`
      );
    });
  }

  function closeModal(open: boolean) {
    if (saveMutation.isPending) return;
    setIsOpen(open);
    if (!open) {
      setForm(initialUser);
      setEditingId(null);
      saveMutation.reset();
      setValidationError("");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(formError);
    if (
      formError ||
      teacherUnavailable ||
      saveMutation.isPending ||
      (needsDepartment && departmentsUnavailable)
    )
      return;
    saveMutation.mutate({ id: editingId, user: account });
  }

  function editUser(user: User) {
    setChangePassword(false);
    setEditingId(user.id);
    setForm({
      fullName: String(user.fullName ?? ""),
      email: String(user.email ?? ""),
      phone: String(user.phone ?? ""),
      password: "",
      role: user.role ?? "",
      teacherId: linkedTeacherId(user),
      departmentIds: assignedDepartmentIds(user).map(String),
      attendanceShift: user.attendanceShift || "All",
      isActive: user.isActive,
    });
    saveMutation.reset();
    setValidationError("");
    setIsOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <PageHeading
          icon={ModuleIcon}
          title={<>Users & Roles</>}
          description={<>Manage system users, roles, and department access.</>}
        />
        <Button
          onClick={() => {
            setEditingId(null);
            setForm(initialUser);
            setValidationError("");
            saveMutation.reset();
            setIsOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          New User
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat title="Total Users" value={users.length} icon={UserCog} />
        <Stat title="Active Users" value={activeCount} icon={UserCheck} />
        <Stat title="Roles in Use" value={roleCount} icon={ShieldCheck} />
      </div>

      {departmentsQuery.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          Unable to load departments: {departmentsQuery.error.message}
          <Button variant="outline" onClick={() => void departmentsQuery.refetch()}>
            Retry departments
          </Button>
        </div>
      )}
      <Card>
        <CardContent className="p-0">
          {usersQuery.isPending ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading users...</div>
          ) : usersQuery.isError ? (
            <div className="flex flex-col items-center gap-3 p-8 text-center">
              <p className="text-sm text-destructive">
                {usersQuery.error instanceof Error
                  ? usersQuery.error.message
                  : "Unable to load users"}
              </p>
              <Button variant="outline" onClick={() => usersQuery.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center">
              <UserCog className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <p className="font-medium">No users found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create the first system user to get started.
              </p>
            </div>
          ) : (
            <Table className="min-w-[850px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Full name</TableHead>
                  <TableHead>Email / Phone</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Assigned departments</TableHead>
                  <TableHead>Shift</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.fullName}</TableCell>
                    <TableCell>
                      <div>{user.email}</div>
                      <div className="text-xs text-muted-foreground">{user.phone || "—"}</div>
                    </TableCell>
                    <TableCell>
                      <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                        {user.role === "AttendanceTaker" ? "Attendance taker" : user.role}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex min-w-40 max-w-72 flex-wrap gap-1">
                        {departmentLabels(user).map((name) => (
                          <span
                            key={name}
                            className="rounded-md border bg-slate-50 px-2 py-1 text-xs"
                          >
                            {name}
                          </span>
                        ))}
                        {!assignedDepartmentIds(user).length && "—"}
                      </div>
                    </TableCell>
                    <TableCell>{user.attendanceShift || "—"}</TableCell>
                    <TableCell>
                      <span
                        className={
                          user.isActive
                            ? "rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700"
                            : "rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-700"
                        }
                      >
                        {user.isActive ? "Active" : "Inactive"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={statusMutation.isPending || deleteMutation.isPending}
                          onClick={() => editUser(user)}
                          aria-label={`Edit ${user.fullName}`}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({ id: user.id, enable: !user.isActive })
                          }
                          aria-label={`${user.isActive ? "Disable" : "Enable"} ${user.fullName}`}
                        >
                          {statusMutation.isPending && statusMutation.variables?.id === user.id
                            ? "Updating…"
                            : user.isActive
                              ? "Disable"
                              : "Enable"}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeletingUser(user)}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Delete {user.fullName}</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isOpen} onOpenChange={closeModal}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <form onSubmit={submit} autoComplete="off" className="space-y-5">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit User" : "New User"}</DialogTitle>
              <DialogDescription>
                {editingId
                  ? "Update the user's account, role, and access."
                  : "Create a user and assign their role and department access."}
              </DialogDescription>
            </DialogHeader>
            <fieldset
              disabled={saveMutation.isPending}
              className="grid min-w-0 gap-4 sm:grid-cols-2"
            >
              <Field label="Full name" id="user-name">
                <Input
                  id="user-name"
                  required
                  autoFocus
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </Field>
              <Field label="Email (optional)" id="user-email">
                <Input
                  id="user-email"
                  type="email"
                  autoComplete="off"
                  name="account-contact-email"
                  readOnly
                  onFocus={(e) => {
                    e.currentTarget.readOnly = false;
                  }}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </Field>
              <Field label="Phone" id="user-phone">
                <Input
                  id="user-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </Field>
              {editingId && !changePassword ? (
                <Button
                  type="button"
                  variant="outline"
                  className="self-end"
                  onClick={() => setChangePassword(true)}
                >
                  Change password (optional)
                </Button>
              ) : (
                <Field
                  label={editingId ? "New password (optional)" : "Password"}
                  id="user-password"
                >
                  <Input
                    id="user-password"
                    type="password"
                    autoComplete="new-password"
                    required={!editingId}
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </Field>
              )}
              <Field label="Role" id="user-role">
                <Select
                  value={form.role}
                  onValueChange={(role) =>
                    setForm((current) => ({
                      ...current,
                      role,
                      attendanceShift: roleNeedsShift(role) ? current.attendanceShift : "All",
                    }))
                  }
                >
                  <SelectTrigger id="user-role">
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {form.role && !roles.includes(form.role) && (
                      <SelectItem value={form.role}>{form.role}</SelectItem>
                    )}
                    {roles.map((role) => (
                      <SelectItem key={role} value={role}>
                        {role === "AttendanceTaker" ? "Attendance taker" : role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {isTeacher ? (
                <Field label="Teacher Profile *" id="user-teacher">
                  <Select
                    required
                    value={teacherId ? String(teacherId) : ""}
                    disabled={teacherUnavailable}
                    onValueChange={(v) =>
                      setForm((current) => ({ ...current, teacherId: Number(v) || null }))
                    }
                  >
                    <SelectTrigger id="user-teacher" className="w-full min-w-0">
                      <SelectValue
                        placeholder={
                          profiles.isPending ? "Loading teachers…" : "Select teacher profile"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {options.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)} disabled={t.disabled}>
                          {t.label}
                          {t.disabled ? " (assigned)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {profiles.isError || usersQuery.isError ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        void profiles.refetch();
                        void usersQuery.refetch();
                      }}
                    >
                      Retry loading profiles and users
                    </Button>
                  ) : profiles.isSuccess && !options.some((t) => !t.disabled) ? (
                    <p className="text-sm text-muted-foreground">
                      No unassigned teacher profiles available.
                    </p>
                  ) : null}
                </Field>
              ) : (
                <fieldset
                  className="min-w-0 space-y-2 sm:col-span-2"
                  aria-describedby="user-departments-help"
                >
                  <legend className="text-sm font-medium">
                    Assigned departments {needsDepartment ? "(required)" : "(optional)"}
                  </legend>
                  {departmentsQuery.isPending && (
                    <p role="status" className="text-sm text-muted-foreground">
                      Loading departments…
                    </p>
                  )}
                  {departmentsQuery.isError && (
                    <div role="alert" className="text-sm text-destructive">
                      {departmentsQuery.error.message}{" "}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void departmentsQuery.refetch()}
                      >
                        Retry
                      </Button>
                    </div>
                  )}
                  {departmentsQuery.isSuccess && (
                    <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2">
                      {[
                        ...departments.map((d) => ({ id: String(d.id), name: d.name })),
                        ...form.departmentIds
                          .filter((id) => !departments.some((d) => String(d.id) === id))
                          .map((id) => ({ id, name: `Department #${id}` })),
                      ].map((department) => (
                        <label
                          key={department.id}
                          htmlFor={`user-department-${department.id}`}
                          className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-slate-50"
                        >
                          <Checkbox
                            id={`user-department-${department.id}`}
                            checked={form.departmentIds.includes(department.id)}
                            onCheckedChange={(checked) =>
                              setForm((current) => ({
                                ...current,
                                departmentIds:
                                  checked === true
                                    ? [
                                        ...current.departmentIds.filter(
                                          (id) => id !== department.id,
                                        ),
                                        department.id,
                                      ]
                                    : current.departmentIds.filter((id) => id !== department.id),
                              }))
                            }
                          />
                          <span>{department.name}</span>
                        </label>
                      ))}
                      {!departments.length && !form.departmentIds.length && (
                        <p className="p-2 text-sm text-muted-foreground">
                          No departments available. Create a department before assigning an
                          attendance taker.
                        </p>
                      )}
                    </div>
                  )}
                  <p
                    id="user-departments-help"
                    className={`text-xs ${needsDepartment && !form.departmentIds.length ? "text-amber-700" : "text-muted-foreground"}`}
                  >
                    {needsDepartment && !form.departmentIds.length
                      ? "Select at least one department."
                      : `${form.departmentIds.length} selected. The first selection is the primary department.`}
                    {form.role === "AttendanceTaker" ? " A teacher profile is not required." : ""}
                  </p>
                </fieldset>
              )}
              {needsShift && (
                <Field label="Attendance shift" id="user-shift">
                  <Select
                    value={form.attendanceShift}
                    onValueChange={(attendanceShift) =>
                      setForm({
                        ...form,
                        attendanceShift: attendanceShift as UserForm["attendanceShift"],
                      })
                    }
                  >
                    <SelectTrigger id="user-shift">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {shifts.map((shift) => (
                        <SelectItem key={shift} value={shift}>
                          {shift}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <div className="flex items-center justify-between rounded-lg border p-3 sm:self-end">
                <div>
                  <Label htmlFor="user-active">Active</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow this user to access the system.
                  </p>
                </div>
                <Switch
                  id="user-active"
                  checked={form.isActive}
                  onCheckedChange={(isActive) => setForm({ ...form, isActive })}
                />
              </div>
            </fieldset>
            {(editingId != null ? formError : validationError) && (
              <p role="alert" className="text-sm text-destructive">
                {editingId != null ? formError : validationError}
              </p>
            )}
            {saveMutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {saveMutation.error instanceof Error
                  ? saveMutation.error.message
                  : `Unable to ${editingId ? "update" : "create"} user`}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={() => closeModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  saveMutation.isPending ||
                  Boolean(formError) ||
                  teacherUnavailable ||
                  (needsDepartment && departmentsUnavailable)
                }
              >
                {saveMutation.isPending ? "Saving..." : editingId ? "Save Changes" : "Create User"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingUser)}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setDeletingUser(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {deletingUser?.fullName}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteMutation.isError && (
            <p className="text-sm text-destructive">
              {deleteMutation.error instanceof Error
                ? deleteMutation.error.message
                : "Unable to delete user"}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deletingUser) deleteMutation.mutate(deletingUser.id);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function Stat({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: number;
  icon: typeof UserCog;
}) {
  return (
    <Card data-ui="stat">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
        </div>
        <div className="rounded-full bg-primary/10 p-3">
          <Icon className="h-5 w-5 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}
