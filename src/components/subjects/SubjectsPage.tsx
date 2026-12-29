import { getClassExamSubjects } from "@/services/examSubjectService";
import { AssessmentFields, CombinePrompt } from "@/components/AssessmentFields";
import { marksColumns } from "@/lib/exam-assessment";
import {
  combinedMaximum,
  combinedSettings,
  classSubjectIds,
  subjectPayload,
  display,
  validate,
  differentMode,
  modeMismatch,
  type SubjectForm as Form,
} from "@/lib/exam-configuration";
import { ErrorAlert } from "@/components/exam-results/ErrorAlert";
import { getClasses } from "@/lib/classes-api";
import { PageHeading } from "@/components/PageHeading";
import { LibraryBig as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment, isDepartmentScoped } from "@/lib/rbac";
import { createSubject, deleteSubject, getSubjects, updateSubject } from "@/lib/subjects-api";
import type { ApiListResponse, Department, Subject, SubjectInput, SubjectType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { DataTablePagination, DataTableToolbar } from "@/components/DataTableControls";
import { Card, CardContent } from "@/components/ui/card";
import { DialogFooter } from "@/components/ui/dialog";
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

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const empty: Form = {
  name: "",
  code: "",
  subjectType: "General",
  departmentId: "none",
  hasTheory: true,
  hasPractical: false,
  isActive: true,
  theoryMaxMarks: "",
  practicalMaxMarks: "",
  monthlyAssessmentMaxMarks: "",
  passMark: "",
  hasMonthlyAssessment: false,
};
const list = <T,>(value: ApiListResponse<T> | T[] | undefined) =>
  Array.isArray(value) ? value : (value?.data ?? []);
const idOf = (value: number | { id?: number; _id?: number } | null | undefined) =>
  typeof value === "number" ? value : (value?.id ?? value?._id ?? null);
const nameOf = (value: number | Department | null | undefined) =>
  !value
    ? "Not applicable"
    : typeof value === "number"
      ? `Department #${value}`
      : (value?.name ?? "Not applicable");

export function SubjectsPage() {
  const qc = useQueryClient();
  const authUser = getStoredUser();
  const canManage =
    authUser?.role === "SuperAdmin" ||
    authUser?.role === "Director" ||
    authUser?.role === "DeputyDirector";
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<Subject | null>(null),
    [deleting, setDeleting] = useState<Subject | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [search, setSearch] = useState(""),
    [typeFilter, setTypeFilter] = useState("all"),
    [departmentFilter, setDepartmentFilter] = useState("all"),
    [classFilter, setClassFilter] = useState("all"),
    [statusFilter, setStatusFilter] = useState("all"),
    [page, setPage] = useState(1),
    [pageSize, setPageSize] = useState(10);
  const subjectsQ = useQuery({ queryKey: ["subjects"], queryFn: getSubjects });
  const classesQ = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const classes = list(classesQ.data).filter(
    (item) =>
      (!authUser ||
        !isDepartmentScoped(authUser) ||
        belongsToUserDepartment(authUser, item.departmentId)) &&
      (departmentFilter === "all" || String(idOf(item.departmentId)) === departmentFilter),
  );
  const selectedClass = classes.find((item) => String(idOf(item)) === classFilter);
  const classId = Number(idOf(selectedClass));
  const classSubjectsQ = useQuery({
    queryKey: ["exams", "class-subjects", classId],
    queryFn: () => getClassExamSubjects(classId),
    enabled: !!classId,
  });
  const assignedIds = classSubjectIds(list(classSubjectsQ.data), classId);
  const departmentsQ = useQuery({
    queryKey: ["departments"],
    queryFn: () => apiRequest<ApiListResponse<Department> | Department[]>("/departments"),
  });
  const subjects = list(subjectsQ.data).filter(
      (item) =>
        !authUser ||
        !isDepartmentScoped(authUser) ||
        (item.subjectType === "Core" && belongsToUserDepartment(authUser, item.departmentId)),
    ),
    departments = list(departmentsQ.data).filter(
      (item) =>
        item.isActive &&
        (!authUser || !isDepartmentScoped(authUser) || item.id === authUser.departmentId),
    );
  const [changeToGeneral, setChangeToGeneral] = useState(false);
  const close = () => {
    setChangeToGeneral(false);
    setOpen(false);
    setEditing(null);
    setForm(empty);
  };
  const revealForm = () =>
    window.setTimeout(
      () => document.getElementById("subject-form-card")?.scrollIntoView({ behavior: "smooth" }),
      0,
    );
  const save = useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: SubjectInput }) =>
      id ? updateSubject({ id, data }) : createSubject(data),
    onSuccess: async (result, { data }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["subjects"] }),
        qc.invalidateQueries({ queryKey: ["exams", "subjects"] }),
      ]);
      if (differentMode(result.data, data)) toast.warning(modeMismatch);
      else
        toast.success(result.message ?? `Subject ${editing ? "updated" : "created"} successfully`);
      close();
    },
    onError: showError,
  });
  const remove = useMutation({
    mutationFn: deleteSubject,
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["subjects"] });
      toast.success(result.message ?? "Subject deleted successfully");
      setDeleting(null);
    },
    onError: showError,
  });
  const edit = (item: Subject) => {
    setEditing(item);
    setForm({
      name: item.name,
      code: item.code,
      subjectType: item.subjectType,
      departmentId: String(idOf(item.departmentId) ?? "none"),
      hasTheory: true,
      hasPractical: item.subjectType === "Core" && !!item.hasPractical,
      isActive: item.isActive,
      theoryMaxMarks: item.theoryMaxMarks == null ? "" : String(item.theoryMaxMarks),
      practicalMaxMarks: item.practicalMaxMarks == null ? "" : String(item.practicalMaxMarks),
      monthlyAssessmentMaxMarks:
        item.monthlyAssessmentMaxMarks == null ? "" : String(item.monthlyAssessmentMaxMarks),
      passMark: item.passMark == null ? "" : String(item.passMark),
      hasMonthlyAssessment: item.hasMonthlyAssessment ?? false,
    });
    setOpen(true);
    revealForm();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (invalid || save.isPending) return;
    save.mutate({ id: editing?.id ?? editing?._id ?? null, data: subjectPayload(form) });
  };
  const invalid =
    !form.name.trim() ||
    !form.code.trim() ||
    (form.subjectType === "Core" && !(Number(form.departmentId) > 0)) ||
    !validate(form).valid;
  const selectType = (subjectType: SubjectType) => {
    if (subjectType === "General" && form.hasPractical && combinedMaximum(form) !== undefined) {
      setChangeToGeneral(true);
      return;
    }
    setForm(
      subjectType === "General"
        ? { ...form, ...combinedSettings(form, false), subjectType, departmentId: "none" }
        : { ...form, subjectType },
    );
  };
  const filteredSubjects = subjects.filter((item) => {
    const matchesSearch = `${item.name} ${item.code} ${nameOf(item.departmentId)}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return (
      matchesSearch &&
      (classFilter === "all"
        ? departmentFilter === "all" || String(idOf(item.departmentId)) === departmentFilter
        : assignedIds.has(Number(idOf(item)))) &&
      (typeFilter === "all" || item.subjectType === typeFilter) &&
      (statusFilter === "all" || String(item.isActive) === statusFilter)
    );
  });
  const columns = marksColumns(filteredSubjects);
  const pagedSubjects = filteredSubjects.slice((page - 1) * pageSize, page * pageSize);
  const resetPage = () => setPage(1);

  return (
    <div className="space-y-6">
      <Header
        title="Subjects"
        text="Manage general and department core subjects."
        action="New Subject"
        onClick={() => {
          setEditing(null);
          setForm(empty);
          setOpen(true);
          revealForm();
        }}
        hidden={!canManage}
      />
      {subjectsQ.isError && <ErrorAlert error={subjectsQ.error} />}
      {departmentsQ.isError && <ErrorAlert error={departmentsQ.error} />}
      {classesQ.isError && <ErrorAlert error={classesQ.error} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total Subjects" value={filteredSubjects.length} />
        <Stat
          label="General"
          value={filteredSubjects.filter((x) => x.subjectType === "General").length}
        />
        <Stat
          label="Core"
          value={filteredSubjects.filter((x) => x.subjectType === "Core").length}
        />
      </div>
      <Card>
        <DataTableToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            resetPage();
          }}
          placeholder="Search subject, code or department..."
        >
          <Select
            value={departmentFilter}
            onValueChange={(value) => {
              setDepartmentFilter(value);
              setClassFilter("all");
              resetPage();
            }}
          >
            <SelectTrigger aria-label="Filter by department" className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {departments.map((item) => (
                <SelectItem key={idOf(item)} value={String(idOf(item))}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={classFilter}
            onValueChange={(value) => {
              setClassFilter(value);
              resetPage();
            }}
          >
            <SelectTrigger aria-label="Filter by class" className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classes.map((item) => (
                <SelectItem key={idOf(item)} value={String(idOf(item))}>
                  {[
                    item.name,
                    item.shift,
                    typeof item.academicYearId === "object" && item.academicYearId?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
        {selectedClass && (
          <p className="px-4 py-2 text-sm text-muted-foreground">
            Showing subjects assigned to {selectedClass.name} across its exams.
          </p>
        )}
        <CardContent className="p-0">
          {selectedClass && classSubjectsQ.isError ? (
            <ErrorAlert error={classSubjectsQ.error} />
          ) : subjectsQ.isPending ||
            (classFilter !== "all" && classesQ.isPending) ||
            (selectedClass && classSubjectsQ.isPending) ? (
            <Empty text="Loading subjects..." />
          ) : selectedClass && !assignedIds.size ? (
            <Empty
              text={
                "No active subjects assigned to " +
                selectedClass.name +
                " in Examinations ? Exam Subjects."
              }
            />
          ) : filteredSubjects.length === 0 ? (
            <Empty
              text={
                subjects.length ? "No subjects match the selected filters." : "No subjects found."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Department</TableHead>
                  {[
                    columns.first,
                    ...(columns.separate ? ["Practical"] : []),
                    "Monthly",
                    "Total",
                    "Pass Mark",
                  ].map((title) => (
                    <TableHead key={title} className="whitespace-nowrap text-right">
                      {title}
                    </TableHead>
                  ))}
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedSubjects.map((item) => {
                  const check = validate(item);
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.code}</p>
                      </TableCell>
                      <TableCell>{item.subjectType}</TableCell>
                      <TableCell>{nameOf(item.departmentId)}</TableCell>
                      {columns.components.map(([flag, key]) => (
                        <TableCell key={key} className="text-right tabular-nums">
                          {item[flag] ? display(item[key]) : "\u2014"}
                        </TableCell>
                      ))}
                      <TableCell className="text-right font-semibold tabular-nums">
                        {check.valid ? (
                          display(check.total)
                        ) : (
                          <span className="text-xs text-amber-700">Check defaults</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {display(item.passMark)}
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
                  );
                })}
              </TableBody>
            </Table>
          )}
          {!subjectsQ.isPending && filteredSubjects.length > 0 && (
            <DataTablePagination
              page={page}
              pageSize={pageSize}
              total={filteredSubjects.length}
              onPageChange={setPage}
              onPageSizeChange={(value) => {
                setPageSize(value);
                setPage(1);
              }}
            />
          )}
        </CardContent>
      </Card>
      {open && (
        <Card id="subject-form-card" className="border-primary/30">
          <CardContent className="p-6">
            <form onSubmit={submit} className="space-y-5">
              <div>
                <h3 className="text-lg font-semibold">
                  {editing ? "Edit Subject" : "New Subject"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Core subjects require a department. General subjects apply institute-wide.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Subject name">
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </Field>
                <Field label="Code">
                  <Input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  />
                </Field>
                <Field label="Subject type">
                  <Select value={form.subjectType} onValueChange={selectType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="General">General</SelectItem>
                      <SelectItem value="Core">Core</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                {form.subjectType === "Core" && (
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
                        {departments.map((item) => (
                          <SelectItem key={idOf(item)} value={String(idOf(item))}>
                            {item.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              </div>
              <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                Subject defaults apply to new exam assignments. Existing exam configurations and
                results stay unchanged.
              </div>
              {changeToGeneral && (
                <CombinePrompt
                  value={form}
                  onCancel={() => setChangeToGeneral(false)}
                  onChoose={(next) => {
                    setForm({ ...form, ...next, subjectType: "General", departmentId: "none" });
                    setChangeToGeneral(false);
                  }}
                />
              )}
              <AssessmentFields
                value={form}
                core={form.subjectType === "Core"}
                onChange={(next) => setForm({ ...form, ...next })}
              />
              {save.isError && <ErrorAlert error={save.error} />}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={close}>
                  Cancel
                </Button>
                <Button disabled={save.isPending || invalid}>
                  {save.isPending ? "Saving..." : "Save Subject"}
                </Button>
              </DialogFooter>
            </form>
          </CardContent>
        </Card>
      )}
      <Confirm
        title="Delete subject?"
        description={`This permanently removes ${deleting?.name ?? "this subject"}.`}
        open={Boolean(deleting)}
        pending={remove.isPending}
        close={() => setDeleting(null)}
        confirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
}

function showError(error: unknown) {
  toast.error(error instanceof Error ? error.message : "Unable to complete the request");
}
function Header({
  title,
  text,
  action,
  onClick,
  hidden,
}: {
  title: string;
  text: string;
  action: string;
  onClick: () => void;
  hidden?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <PageHeading icon={ModuleIcon} title={<>{title}</>} description={<>{text}</>} />
      {!hidden && (
        <Button onClick={onClick}>
          <Plus className="mr-2 h-4 w-4" />
          {action}
        </Button>
      )}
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
        <BookOpen className="h-5 w-5 text-primary" />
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
function Confirm({
  title,
  description,
  open,
  pending,
  close,
  confirm,
}: {
  title: string;
  description: string;
  open: boolean;
  pending: boolean;
  close: () => void;
  confirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(value) => !value && !pending && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground"
            onClick={(e) => {
              e.preventDefault();
              confirm();
            }}
          >
            {pending ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
