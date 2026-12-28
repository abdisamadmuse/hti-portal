import { PageHeading } from "@/components/PageHeading";
import { School as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, RefreshCw, School, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment, isDepartmentScoped } from "@/lib/rbac";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getPrograms } from "@/lib/programs-api";
import { createClass, deleteClass, getClasses, updateClass } from "@/lib/classes-api";
import type {
  ApiListResponse,
  ClassInput,
  ClassShift,
  Department,
  Program,
  SchoolClass,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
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
import { ClassSectionsDialog } from "@/components/classes/ClassSectionsDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Form {
  name: string;
  programId: string;
  departmentId: string;
  shift: ClassShift | null;
  isActive: boolean;
}
const empty: Form = {
  name: "",
  programId: "none",
  departmentId: "none",
  shift: null,
  isActive: true,
};
const idOf = <T extends { id: number }>(
  value: number | T | null | undefined,
): number | undefined => (typeof value === "number" ? value : value?.id);
const nameOf = <T extends { name: string }>(
  value: number | T | null | undefined,
  map: Map<number, string>,
) => {
  if (typeof value === "number") return map.get(value) ?? "—";
  if (!value) return "—";
  return value?.name ?? "—";
};
async function getDepartments() {
  const response = await apiRequest<ApiListResponse<Department> | Department[]>("/departments");
  return Array.isArray(response) ? response : response.data;
}

export function ClassesPage() {
  const qc = useQueryClient();
  const authUser = getStoredUser();
  const canManage =
    authUser?.role === "SuperAdmin" ||
    authUser?.role === "Director" ||
    authUser?.role === "DeputyDirector";
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SchoolClass | null>(null);
  const [deleting, setDeleting] = useState<SchoolClass | null>(null);
  const [sectionsClass, setSectionsClass] = useState<SchoolClass | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [nameFilter, setNameFilter] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const classesQuery = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const programsQuery = useQuery({ queryKey: ["programs"], queryFn: getPrograms });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: getDepartments });
  const yearsQuery = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const classes = (classesQuery.data ?? []).filter(
    (item) => !authUser || belongsToUserDepartment(authUser, item.departmentId),
  );
  const programs = programsQuery.data?.data.filter((program) => program.isActive) ?? [];
  const selectedProgram = programs.find((program) => String(program.id) === form.programId);
  const requiresShift = selectedProgram?.name === "Vocational";
  const departments =
    departmentsQuery.data?.filter(
      (item) =>
        item.isActive &&
        (!authUser || !isDepartmentScoped(authUser) || item.id === authUser.departmentId),
    ) ?? [];
  const activeYear = yearsQuery.data?.data.find((year) => year.isActive) ?? null;
  const programNames = new Map(programs.map((item) => [item.id, item.name]));
  const departmentNames = new Map(departments.map((item) => [item.id, item.name]));
  const yearNames = new Map((yearsQuery.data?.data ?? []).map((item) => [item.id, item.name]));

  // Apply filters
  const filteredClasses = classes.filter((item) => {
    const departmentMatch =
      departmentFilter === "all" || String(idOf(item.departmentId)) === departmentFilter;
    const nameMatch =
      nameFilter === "" || item.name.toLowerCase().includes(nameFilter.toLowerCase());
    return departmentMatch && nameMatch;
  });

  const totalPages = Math.ceil(filteredClasses.length / pageSize);
  const paginatedClasses = filteredClasses.slice((page - 1) * pageSize, page * pageSize);

  const refresh = () => qc.invalidateQueries({ queryKey: ["classes"] });
  const save = useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: ClassInput }) =>
      id ? updateClass({ id, data }) : createClass(data),
    onSuccess: async () => {
      await refresh();
      toast.success(`Class ${editing ? "updated" : "created"} successfully`);
      close();
    },
    onError: errorToast,
  });
  const remove = useMutation({
    mutationFn: deleteClass,
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
      setDeleting(null);
    },
    onError: errorToast,
  });
  function close() {
    setOpen(false);
    setEditing(null);
    setForm(empty);
    save.reset();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeYear) return;
    save.mutate({
      id: editing?.id ?? null,
      data: {
        name: form.name.trim(),
        programId: Number(form.programId),
        departmentId: Number(form.departmentId),
        academicYearId: activeYear.id,
        shift: form.shift,
        isActive: form.isActive,
      },
    });
  }
  function edit(item: SchoolClass) {
    setEditing(item);
    setForm({
      name: item.name,
      programId: String(idOf(item.programId)),
      departmentId: String(idOf(item.departmentId)),
      shift: item.shift,
      isActive: item.isActive,
    });
    setOpen(true);
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <PageHeading
          icon={ModuleIcon}
          title={<>Classes</>}
          description={
            <>
              {activeYear
                ? `Manage classes for ${activeYear.name}.`
                : "Activate an academic year before creating classes."}
            </>
          }
        />
        {canManage && (
          <Button
            onClick={() => {
              setEditing(null);
              setForm(empty);
              setOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            New Class
          </Button>
        )}
      </div>
      {!activeYear && !yearsQuery.isPending && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="p-5 text-sm text-amber-800">
            No active academic year exists. Activate one before creating classes.
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total Classes" value={classes.length} />
        <Stat label="Morning" value={classes.filter((item) => item.shift === "Morning").length} />
        <Stat
          label="Afternoon"
          value={classes.filter((item) => item.shift === "Afternoon").length}
        />
      </div>
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="name-search" className="text-xs text-muted-foreground">
                Search by class name
              </Label>
              <Input
                id="name-search"
                placeholder="Enter class name..."
                value={nameFilter}
                onChange={(e) => {
                  setNameFilter(e.target.value);
                  setPage(1);
                }}
                className="mt-1"
              />
            </div>
            <div className="w-full sm:w-48">
              <Label htmlFor="department-filter" className="text-xs text-muted-foreground">
                Filter by department
              </Label>
              <Select
                value={departmentFilter}
                onValueChange={(value) => {
                  setDepartmentFilter(value);
                  setPage(1);
                }}
              >
                <SelectTrigger id="department-filter" className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={String(dept.id)}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-0">
          {classesQuery.isPending ? (
            <State text="Loading classes..." />
          ) : classesQuery.isError ? (
            <div className="flex flex-col items-center gap-3 p-8">
              <p className="text-sm text-destructive">{message(classesQuery.error)}</p>
              <Button variant="outline" onClick={() => classesQuery.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : filteredClasses.length === 0 ? (
            <State
              text={
                nameFilter || departmentFilter !== "all"
                  ? "No classes match your filters."
                  : "No classes found."
              }
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Program</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Academic Year</TableHead>
                    <TableHead>Shift</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedClasses.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{nameOf(item.programId, programNames)}</TableCell>
                      <TableCell>{nameOf(item.departmentId, departmentNames)}</TableCell>
                      <TableCell>{nameOf(item.academicYearId, yearNames)}</TableCell>
                      <TableCell>{item.shift ?? "Not applicable"}</TableCell>
                      <TableCell>
                        <Badge active={item.isActive}>
                          {item.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSectionsClass(item)}
                          >
                            Sections
                          </Button>
                          {canManage && (
                            <Button size="icon" variant="ghost" onClick={() => edit(item)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {canManage && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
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
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t p-4">
                  <p className="text-sm text-muted-foreground">
                    Showing {Math.min((page - 1) * pageSize + 1, filteredClasses.length)} to{" "}
                    {Math.min(page * pageSize, filteredClasses.length)} of {filteredClasses.length}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                    >
                      Previous
                    </Button>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                        <Button
                          key={p}
                          variant={p === page ? "default" : "outline"}
                          size="sm"
                          className="w-9"
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </Button>
                      ))}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page === totalPages}
                      onClick={() => setPage(page + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      <ClassSectionsDialog
        schoolClass={sectionsClass}
        canManage={canManage}
        onClose={() => setSectionsClass(null)}
      />
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value && !save.isPending) close();
        }}
      >
        <DialogContent>
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Class" : "New Class"}</DialogTitle>
              <DialogDescription>
                {activeYear
                  ? `The class will belong to ${activeYear.name}.`
                  : "An active academic year is required."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Field label="Class name" id="class-name">
                <Input
                  id="class-name"
                  required
                  autoFocus
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Class 1"
                />
              </Field>
              <Field label="Program" id="class-program">
                <Select
                  value={form.programId}
                  onValueChange={(programId) => {
                    const program = programs.find((item) => String(item.id) === programId);
                    setForm({
                      ...form,
                      programId,
                      shift: program?.name === "Secondary" ? null : form.shift,
                    });
                  }}
                >
                  <SelectTrigger id="class-program">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      Select a program
                    </SelectItem>
                    {programs.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Department" id="class-department">
                <Select
                  value={form.departmentId}
                  onValueChange={(departmentId) => setForm({ ...form, departmentId })}
                >
                  <SelectTrigger id="class-department">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" disabled>
                      Select a department
                    </SelectItem>
                    {departments.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Academic year" id="class-year">
                <Input
                  id="class-year"
                  disabled
                  value={activeYear?.name ?? "No active academic year"}
                />
              </Field>
              {requiresShift && (
                <Field label="Shift" id="class-shift">
                  <Select
                    value={form.shift ?? undefined}
                    onValueChange={(shift: ClassShift) => setForm({ ...form, shift })}
                  >
                    <SelectTrigger id="class-shift">
                      <SelectValue placeholder="Select a shift" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Morning">Morning</SelectItem>
                      <SelectItem value="Afternoon">Afternoon</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="class-active">Active</Label>
                <Switch
                  id="class-active"
                  checked={form.isActive}
                  onCheckedChange={(isActive) => setForm({ ...form, isActive })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  save.isPending ||
                  !activeYear ||
                  !form.name.trim() ||
                  form.programId === "none" ||
                  form.departmentId === "none" ||
                  (requiresShift && form.shift === null)
                }
              >
                {save.isPending ? "Saving..." : "Save Class"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => {
          if (!value && !remove.isPending) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete class?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {deleting?.name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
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
function message(error: unknown) {
  return error instanceof Error ? error.message : "Unable to complete the request";
}
function errorToast(error: unknown) {
  toast.error(message(error));
}
function State({ text }: { text: string }) {
  return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>;
}
function Badge({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className={
        active
          ? "rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700"
          : "rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600"
      }
    >
      {children}
    </span>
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
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card data-ui="stat">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
        </div>
        <div className="rounded-full bg-primary/10 p-3">
          <School className="h-5 w-5 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}
