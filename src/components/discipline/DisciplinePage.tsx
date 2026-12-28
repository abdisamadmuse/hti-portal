import { PageHeading } from "@/components/PageHeading";
import { ShieldCheck as ModuleIcon } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment } from "@/lib/rbac";
import { getStudents } from "@/lib/students-api";
import { getClasses } from "@/lib/classes-api";
import { apiRequest } from "@/lib/api";
import {
  createDisciplineRecord,
  deleteDisciplineRecord,
  disciplineKeys,
  getDisciplineRecords,
  updateDisciplineRecord,
} from "@/lib/discipline-api";
import type {
  ApiListResponse,
  Department,
  DisciplineInput,
  DisciplineRecord,
  DisciplineSeverity,
  Student,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/exam-results/ConfirmDialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

const today = () => new Date().toISOString().slice(0, 10);
const idOf = (value: number | { id: number } | null | undefined): number | undefined =>
  typeof value === "number" ? value : value?.id;
const empty: DisciplineInput = {
  studentId: 0,
  incidentDate: today(),
  category: "",
  description: "",
  severity: "Medium",
  actionTaken: "",
  notes: "",
};

export function DisciplinePage() {
  const client = useQueryClient();
  const user = getStoredUser();
  const [editing, setEditing] = useState<DisciplineRecord | null>(null);
  const [deleting, setDeleting] = useState<DisciplineRecord | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<DisciplineInput>(empty);
  const [formDepartment, setFormDepartment] = useState("");
  const [formClass, setFormClass] = useState("");
  const [studentPickerOpen, setStudentPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [severity, setSeverity] = useState("All");
  const recordsQ = useQuery({ queryKey: disciplineKeys.all, queryFn: getDisciplineRecords });
  const studentsQ = useQuery({
    queryKey: ["students", "discipline"],
    queryFn: () => getStudents(),
  });
  const classesQ = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const departmentsQ = useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const response = await apiRequest<ApiListResponse<Department> | Department[]>("/departments");
      return Array.isArray(response) ? response : response.data;
    },
  });
  const records = Array.isArray(recordsQ.data) ? recordsQ.data : (recordsQ.data?.data ?? []);
  const students = (studentsQ.data?.data ?? []).filter(
    (student) => !user || belongsToUserDepartment(user, student.departmentId),
  );
  const departments = (departmentsQ.data ?? []).filter(
    (department) => !user || belongsToUserDepartment(user, department.id),
  );
  const availableClasses = (classesQ.data ?? []).filter(
    (item) => !formDepartment || idOf(item.departmentId) === Number(formDepartment),
  );
  const selectableStudents = students.filter(
    (student) =>
      student.isActive &&
      (!formDepartment || idOf(student.departmentId) === Number(formDepartment)) &&
      (!formClass || idOf(student.classId) === Number(formClass)),
  );
  const studentMap = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students],
  );
  const studentOf = (record: DisciplineRecord) =>
    typeof record.studentId === "number" ? studentMap.get(record.studentId) : record.studentId;
  const visible = records.filter((record) => {
    const student = studentOf(record);
    const text =
      `${student?.fullName ?? ""} ${student?.admissionNo ?? ""} ${record.category} ${record.description}`.toLowerCase();
    return (
      (!search || text.includes(search.toLowerCase())) &&
      (status === "All" || record.status === status) &&
      (severity === "All" || record.severity === severity)
    );
  });
  const refresh = () => client.invalidateQueries({ queryKey: disciplineKeys.all });
  const save = useMutation({
    mutationFn: () =>
      editing
        ? updateDisciplineRecord({ id: editing.id, input: form })
        : createDisciplineRecord(form),
    onSuccess: async (result) => {
      await refresh();
      toast.success(
        result.message || (editing ? "Discipline record updated" : "Incident recorded"),
      );
      close();
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to save discipline record"),
  });
  const resolve = useMutation({
    mutationFn: (record: DisciplineRecord) =>
      updateDisciplineRecord({
        id: record.id,
        input: { status: "Resolved", actionTaken: record.actionTaken || "Issue addressed" },
      }),
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message || "Record resolved");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to resolve record"),
  });
  const remove = useMutation({
    mutationFn: deleteDisciplineRecord,
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message || "Discipline record deleted");
      setDeleting(null);
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to delete record"),
  });
  function close() {
    setOpen(false);
    setEditing(null);
    setForm({ ...empty, incidentDate: today() });
    setFormDepartment("");
    setFormClass("");
    setStudentPickerOpen(false);
  }
  function beginEdit(record: DisciplineRecord) {
    const selectedStudent = studentOf(record);
    setEditing(record);
    setForm({
      studentId: typeof record.studentId === "number" ? record.studentId : record.studentId.id,
      incidentDate: record.incidentDate.slice(0, 10),
      category: record.category,
      description: record.description,
      severity: record.severity,
      actionTaken: record.actionTaken || "",
      notes: record.notes || "",
    });
    setFormDepartment(selectedStudent ? String(idOf(selectedStudent.departmentId)) : "");
    setFormClass(selectedStudent ? String(idOf(selectedStudent.classId)) : "");
    setStudentPickerOpen(false);
    setOpen(true);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (value) setOpen(true);
          else if (!save.isPending) close();
        }}
      >
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <PageHeading
              icon={ModuleIcon}
              title={<>Discipline</>}
              description={<>Record incidents, interventions, and resolutions.</>}
            />
            <DialogTrigger asChild>
              <Button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm({ ...empty, incidentDate: today() });
                  setFormDepartment("");
                  setFormClass("");
                  setStudentPickerOpen(false);
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Record incident
              </Button>
            </DialogTrigger>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat title="Total records" value={records.length} />
            <Stat
              title="Open cases"
              value={records.filter((r) => r.status !== "Resolved").length}
              alert
            />
            <Stat title="Resolved" value={records.filter((r) => r.status === "Resolved").length} />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Discipline records</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="grid gap-3 border-y p-4 sm:grid-cols-3">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student or incident"
                  />
                </div>
                <Filter value={status} set={setStatus} options={["All", "Open", "Resolved"]} />
                <Filter
                  value={severity}
                  set={setSeverity}
                  options={["All", "Low", "Medium", "High", "Critical"]}
                />
              </div>
              {recordsQ.isPending ? (
                <p className="p-8 text-center text-muted-foreground">
                  Loading discipline records...
                </p>
              ) : visible.length === 0 ? (
                <p className="p-8 text-center text-muted-foreground">
                  No discipline records match the filters.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40">
                      <tr>
                        <th className="p-4 text-left">Date</th>
                        <th className="p-4 text-left">Student</th>
                        <th className="p-4 text-left">Incident</th>
                        <th className="p-4 text-left">Severity</th>
                        <th className="p-4 text-left">Status</th>
                        <th className="p-4 text-left">Action taken</th>
                        <th className="p-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((record) => {
                        const student = studentOf(record);
                        return (
                          <tr key={record.id} className="border-t">
                            <td className="p-4 whitespace-nowrap">
                              {record.incidentDate.slice(0, 10)}
                            </td>
                            <td className="p-4">
                              <div className="font-medium">
                                {student?.fullName ??
                                  `Student #${typeof record.studentId === "number" ? record.studentId : record.studentId.id}`}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {student?.admissionNo}
                              </div>
                            </td>
                            <td className="max-w-sm p-4">
                              <div className="font-medium">{record.category}</div>
                              <div className="line-clamp-2 text-muted-foreground">
                                {record.description}
                              </div>
                              {record.notes && (
                                <div className="mt-1 text-xs text-muted-foreground">
                                  Note: {record.notes}
                                </div>
                              )}
                            </td>
                            <td className="p-4">
                              <Severity value={record.severity} />
                            </td>
                            <td className="p-4">
                              <Badge
                                variant={record.status === "Resolved" ? "secondary" : "default"}
                              >
                                {record.status || "Open"}
                              </Badge>
                            </td>
                            <td className="p-4">{record.actionTaken || "—"}</td>
                            <td className="p-4">
                              <div className="flex justify-end gap-2">
                                {record.status !== "Resolved" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={resolve.isPending}
                                    onClick={() => resolve.mutate(record)}
                                  >
                                    <CheckCircle2 className="mr-1 h-4 w-4" />
                                    Resolve
                                  </Button>
                                )}
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => beginEdit(record)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="text-destructive"
                                  onClick={() => setDeleting(record)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        <DialogContent className="max-w-2xl">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editing ? "Edit discipline record" : "Record discipline incident"}
              </DialogTitle>
              <DialogDescription>
                Document the incident and any intervention taken.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Department">
                <select
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={formDepartment}
                  onChange={(e) => {
                    setFormDepartment(e.target.value);
                    setFormClass("");
                    setForm({ ...form, studentId: 0 });
                  }}
                >
                  <option value="">Select department</option>
                  {departments
                    .filter((item) => item.isActive)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Class">
                <select
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={formClass}
                  disabled={!formDepartment}
                  onChange={(e) => {
                    setFormClass(e.target.value);
                    setForm({ ...form, studentId: 0 });
                  }}
                >
                  <option value="">Select class</option>
                  {availableClasses
                    .filter((item) => item.isActive)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Student">
                <Popover open={studentPickerOpen} onOpenChange={setStudentPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      disabled={!formClass}
                      className="w-full justify-between font-normal"
                    >
                      {form.studentId
                        ? (() => {
                            const student = studentMap.get(form.studentId);
                            return student
                              ? `${student.admissionNo} — ${student.fullName}`
                              : "Select student";
                          })()
                        : formClass
                          ? "Search and select student"
                          : "Select department and class first"}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search student name or ID..." />
                      <CommandList>
                        <CommandEmpty>No student found in this class.</CommandEmpty>
                        <CommandGroup>
                          {selectableStudents.map((student) => (
                            <CommandItem
                              key={student.id}
                              value={`${student.fullName} ${student.admissionNo}`}
                              onSelect={() => {
                                setForm({ ...form, studentId: student.id });
                                setStudentPickerOpen(false);
                              }}
                            >
                              <Check
                                className={`mr-2 h-4 w-4 ${form.studentId === student.id ? "opacity-100" : "opacity-0"}`}
                              />
                              <span>
                                {student.admissionNo} — {student.fullName}
                              </span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {formClass && selectableStudents.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No active students are registered in this class.
                  </p>
                )}
              </Field>
              <Field label="Incident date">
                <Input
                  type="date"
                  value={form.incidentDate}
                  onChange={(e) => setForm({ ...form, incidentDate: e.target.value })}
                  required
                />
              </Field>
              <Field label="Category">
                <Input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="e.g. Misconduct"
                  required
                />
              </Field>
              <Field label="Severity">
                <select
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={form.severity}
                  onChange={(e) =>
                    setForm({ ...form, severity: e.target.value as DisciplineSeverity })
                  }
                >
                  {["Low", "Medium", "High", "Critical"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Description">
              <Textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </Field>
            <Field label="Action taken">
              <Input
                value={form.actionTaken}
                onChange={(e) => setForm({ ...form, actionTaken: e.target.value })}
                placeholder="e.g. Verbal warning"
              />
            </Field>
            <Field label="Notes">
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="e.g. Parent was notified"
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={save.isPending} onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  save.isPending ||
                  !form.studentId ||
                  !form.category.trim() ||
                  !form.description.trim()
                }
              >
                {save.isPending ? "Saving..." : editing ? "Save changes" : "Record incident"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => {
          if (!value && !remove.isPending) setDeleting(null);
        }}
        title="Delete discipline record?"
        description="This permanently removes the incident and its intervention history. This action cannot be undone."
        confirmLabel={remove.isPending ? "Deleting..." : "Delete record"}
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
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
function Filter({
  value,
  set,
  options,
}: {
  value: string;
  set: (value: string) => void;
  options: string[];
}) {
  return (
    <select
      className="h-10 rounded-md border bg-background px-3 text-sm"
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}
function Stat({ title, value, alert }: { title: string; value: number; alert?: boolean }) {
  return (
    <Card data-ui="stat">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className={`mt-1 text-2xl font-bold ${alert && value ? "text-red-600" : ""}`}>
            {value}
          </p>
        </div>
        <ShieldAlert
          className={`h-6 w-6 ${alert && value ? "text-red-600" : "text-muted-foreground"}`}
        />
      </CardContent>
    </Card>
  );
}
function Severity({ value }: { value: DisciplineSeverity }) {
  const color =
    value === "Critical"
      ? "bg-red-100 text-red-700"
      : value === "High"
        ? "bg-orange-100 text-orange-700"
        : value === "Medium"
          ? "bg-amber-100 text-amber-700"
          : "bg-blue-100 text-blue-700";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{value}</span>;
}
