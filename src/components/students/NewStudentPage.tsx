import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, FileText, UserRound, UsersRound } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getClasses } from "@/lib/classes-api";
import { getClassSections, sectionKeys } from "@/lib/class-sections-api";
import { getPrograms } from "@/lib/programs-api";
import {
  createStudent,
  getStudent,
  getStudents,
  studentKeys,
  updateStudent,
} from "@/lib/students-api";
import type {
  ApiListResponse,
  Department,
  ParentRelationship,
  StudentFormValues,
  StudentGender,
  StudentStatus,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

const empty: StudentFormValues = {
  admissionNo: "",
  fullName: "",
  gender: "Male",
  dateOfBirth: "",
  phone: "",
  address: "",
  parentName: "",
  parentPhone: "",
  parentRelationship: "Guardian",
  academicYearId: "none",
  programId: "none",
  departmentId: "none",
  classId: "none",
  classSectionId: "none",
  status: "Active",
  isActive: true,
  photo: null,
  notaryDocument: null,
  certificateDocument: null,
};
const idOf = (value: number | { id: number } | null | undefined): number | undefined =>
  typeof value === "number" ? value : value?.id;
async function getDepartments() {
  const response = await apiRequest<ApiListResponse<Department> | Department[]>("/departments");
  return Array.isArray(response) ? response : response.data;
}

function nextAdmissionNumber(values: string[]) {
  const latest = values.reduce(
    (best, value) => {
      const match = value.match(/^(.*?)(\d+)$/);
      const number = match ? Number(match[2]) : -1;
      return number > best.number ? { value, number, match } : best;
    },
    { value: "", number: 0, match: null as RegExpMatchArray | null },
  );
  const prefix = latest.match?.[1] ?? "HTI-";
  const width = latest.match?.[2].length ?? 4;
  const existing = new Set(values.map((value) => value.trim().toLowerCase()));
  let number = latest.number + 1;
  let candidate = `${prefix}${String(number).padStart(width, "0")}`;
  while (existing.has(candidate.toLowerCase())) {
    number += 1;
    candidate = `${prefix}${String(number).padStart(width, "0")}`;
  }
  return candidate;
}

export function NewStudentPage({ studentId }: { studentId?: number }) {
  const editing = studentId !== undefined;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(empty);
  const studentsQuery = useQuery({
    queryKey: studentKeys.all,
    queryFn: () => getStudents(),
  });
  const studentQuery = useQuery({
    queryKey: studentKeys.detail(studentId ?? 0),
    queryFn: () => getStudent(studentId!),
    enabled: editing,
  });
  const yearsQuery = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const programsQuery = useQuery({ queryKey: ["programs"], queryFn: getPrograms });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: getDepartments });
  const classesQuery = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const selectedClassId = form.classId === "none" ? 0 : Number(form.classId);
  const sectionsQuery = useQuery({
    queryKey: sectionKeys.byClass(selectedClassId, true),
    queryFn: () => getClassSections(selectedClassId, true),
    enabled: selectedClassId > 0,
  });
  const years = yearsQuery.data?.data ?? [];
  const programs = programsQuery.data?.data.filter((x) => x.isActive) ?? [];
  const departments = departmentsQuery.data?.filter((x) => x.isActive) ?? [];
  const activeYear = years.find((x) => x.isActive);
  const generatedAdmissionNo = useMemo(
    () => nextAdmissionNumber((studentsQuery.data?.data ?? []).map((x) => x.admissionNo)),
    [studentsQuery.data],
  );
  useEffect(() => {
    if (!editing && !studentsQuery.isPending)
      setForm((value) => ({
        ...value,
        admissionNo: generatedAdmissionNo,
        academicYearId:
          value.academicYearId === "none" && activeYear
            ? String(activeYear.id)
            : value.academicYearId,
      }));
  }, [editing, studentsQuery.isPending, generatedAdmissionNo, activeYear]);
  useEffect(() => {
    const student = studentQuery.data?.data;
    if (!student) return;
    setForm({
      admissionNo: student.admissionNo,
      fullName: student.fullName,
      gender: student.gender,
      dateOfBirth: student.dateOfBirth?.slice(0, 10) ?? "",
      phone: student.phone ?? "",
      address: student.address ?? "",
      parentName: student.parentName,
      parentPhone: student.parentPhone,
      parentRelationship: student.parentRelationship,
      academicYearId: String(idOf(student.academicYearId)),
      programId: String(idOf(student.programId)),
      departmentId: String(idOf(student.departmentId)),
      classId: String(idOf(student.classId)),
      classSectionId:
        student.classSectionId == null ? "none" : String(idOf(student.classSectionId)),
      status: student.status,
      isActive: student.isActive,
      photo: null,
      notaryDocument: null,
      certificateDocument: null,
    });
  }, [studentQuery.data]);
  const classes = useMemo(
    () =>
      (classesQuery.data ?? []).filter(
        (x) =>
          x.isActive &&
          (form.programId === "none" || idOf(x.programId) === Number(form.programId)) &&
          (form.departmentId === "none" || idOf(x.departmentId) === Number(form.departmentId)),
      ),
    [classesQuery.data, form.programId, form.departmentId],
  );
  const save = useMutation({
    mutationFn: (values: StudentFormValues) =>
      editing ? updateStudent({ id: studentId!, values }) : createStudent(values),
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: studentKeys.all });
      toast.success(result.message);
      if (editing)
        navigate({ to: "/students/$studentId", params: { studentId: String(studentId) } });
      else navigate({ to: "/students" });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to add student"),
  });
  const valid =
    step === 1
      ? Boolean(form.admissionNo && form.fullName.trim())
      : step === 2
        ? Boolean(
            form.parentName.trim() &&
            form.parentPhone.trim() &&
            form.programId !== "none" &&
            form.departmentId !== "none" &&
            form.classId !== "none" &&
            form.academicYearId !== "none",
          )
        : true;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    if (editing) {
      save.mutate(form);
      return;
    }
    const latest = await studentsQuery.refetch();
    if (latest.isError) {
      toast.error("Unable to check the latest admission number");
      return;
    }
    const admissionNo = nextAdmissionNumber((latest.data?.data ?? []).map((x) => x.admissionNo));
    setForm((current) => ({ ...current, admissionNo }));
    save.mutate({ ...form, admissionNo });
  }
  return (
    <div className="students-page student-form w-full space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate({ to: "/students" })}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            {editing ? "Edit Student" : "Add New Student"}
          </h2>
          <p className="text-sm text-muted-foreground">
            Complete the admission form in three steps.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { n: 1, t: "Student", i: UserRound },
          { n: 2, t: "Enrollment", i: UsersRound },
          { n: 3, t: "Documents", i: FileText },
        ].map(({ n, t, i: Icon }) => (
          <div
            key={n}
            className={`flex items-center gap-3 rounded-lg border p-3 ${n === step ? "border-primary bg-primary/5" : ""}`}
          >
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full ${n <= step ? "bg-primary text-primary-foreground" : "bg-muted"}`}
            >
              {n < step ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
            </div>
            <span className="hidden text-sm font-medium sm:block">{t}</span>
          </div>
        ))}
      </div>
      <Card className="w-full">
        <CardHeader className="border-b bg-muted/20">
          <CardTitle>
            {step === 1
              ? "Student information"
              : step === 2
                ? "Guardian and enrollment"
                : "Documents and status"}
          </CardTitle>
          <CardDescription>Step {step} of 3</CardDescription>
        </CardHeader>
        <CardContent className="p-6 lg:p-8">
          <form onSubmit={submit} className="space-y-6">
            {step === 1 && (
              <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
                <Field label="Admission number">
                  <Input
                    value={!editing && studentsQuery.isPending ? "Generating..." : form.admissionNo}
                    readOnly
                    className="bg-muted"
                  />
                </Field>
                <Field label="Full name">
                  <Input
                    required
                    autoFocus
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </Field>
                <Choice
                  label="Gender"
                  value={form.gender}
                  change={(gender) => setForm({ ...form, gender: gender as StudentGender })}
                  values={["Male", "Female"]}
                />
                <Field label="Date of birth">
                  <Input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  />
                </Field>
                <Field label="Phone">
                  <Input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </Field>
                <Field label="Address">
                  <Input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </Field>
              </div>
            )}
            {step === 2 && (
              <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
                <Field label="Parent / guardian name">
                  <Input
                    required
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                  />
                </Field>
                <Field label="Parent phone">
                  <Input
                    required
                    type="tel"
                    value={form.parentPhone}
                    onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                  />
                </Field>
                <Choice
                  label="Relationship"
                  value={form.parentRelationship}
                  change={(parentRelationship) =>
                    setForm({
                      ...form,
                      parentRelationship: parentRelationship as ParentRelationship,
                    })
                  }
                  values={["Father", "Mother", "Guardian", "Other"]}
                />
                <Choice
                  label="Academic year"
                  value={form.academicYearId}
                  change={(academicYearId) => setForm({ ...form, academicYearId })}
                  values={years.map((x) => ({ v: String(x.id), l: x.name }))}
                />
                <Choice
                  label="Program"
                  value={form.programId}
                  change={(programId) =>
                    setForm({ ...form, programId, classId: "none", classSectionId: "none" })
                  }
                  values={programs.map((x) => ({ v: String(x.id), l: x.name }))}
                />
                <Choice
                  label="Department"
                  value={form.departmentId}
                  change={(departmentId) =>
                    setForm({ ...form, departmentId, classId: "none", classSectionId: "none" })
                  }
                  values={departments.map((x) => ({ v: String(x.id), l: x.name }))}
                />
                <Choice
                  label="Class"
                  value={form.classId}
                  change={(classId) => setForm({ ...form, classId, classSectionId: "none" })}
                  values={classes.map((x) => ({ v: String(x.id), l: x.name }))}
                />
                {selectedClassId > 0 && sectionsQuery.isPending && (
                  <p className="self-end text-sm text-muted-foreground">Loading sections...</p>
                )}
                {Boolean(sectionsQuery.data?.length) && (
                  <Choice
                    label="Class Section (optional)"
                    value={form.classSectionId}
                    change={(classSectionId) => setForm({ ...form, classSectionId })}
                    values={[
                      { v: "none", l: "No section" },
                      ...(sectionsQuery.data ?? []).map((x) => ({ v: String(x.id), l: x.name })),
                    ]}
                  />
                )}
              </div>
            )}
            {step === 3 && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Upload
                    label="Student photo"
                    accept=".jpg,.jpeg,.png,.webp"
                    file={form.photo}
                    change={(photo) => setForm({ ...form, photo })}
                  />
                  <Upload
                    label="Notary document"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                    file={form.notaryDocument}
                    change={(notaryDocument) => setForm({ ...form, notaryDocument })}
                  />
                  <Upload
                    label="Certificate"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                    file={form.certificateDocument}
                    change={(certificateDocument) => setForm({ ...form, certificateDocument })}
                  />
                </div>
                <Choice
                  label="Status"
                  value={form.status}
                  change={(status) => setForm({ ...form, status: status as StudentStatus })}
                  values={["Active", "Graduated", "Dropped", "Transferred", "Suspended"]}
                />
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <Label htmlFor="active">Active</Label>
                  <Switch
                    id="active"
                    checked={form.isActive}
                    onCheckedChange={(isActive) => setForm({ ...form, isActive })}
                  />
                </div>
              </div>
            )}
            <div className="flex justify-between border-t pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => (step === 1 ? navigate({ to: "/students" }) : setStep(step - 1))}
              >
                {step === 1 ? "Cancel" : "Back"}
              </Button>
              <Button
                type="submit"
                disabled={
                  !valid ||
                  (!editing && studentsQuery.isFetching) ||
                  (editing && studentQuery.isPending) ||
                  save.isPending
                }
              >
                {save.isPending
                  ? "Saving..."
                  : !editing && step === 3 && studentsQuery.isFetching
                    ? "Checking latest..."
                    : step === 3
                      ? editing
                        ? "Update Student"
                        : "Add Student"
                      : "Continue"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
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
function Choice({
  label,
  value,
  change,
  values,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
  values: Array<string | { v: string; l: string }>;
}) {
  return (
    <Field label={label}>
      <Select value={value} onValueChange={change}>
        <SelectTrigger>
          <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          {value === "none" && (
            <SelectItem value="none" disabled>
              Select {label.toLowerCase()}
            </SelectItem>
          )}
          {values.map((item) => {
            const v = typeof item === "string" ? item : item.v;
            return (
              <SelectItem key={v} value={v}>
                {typeof item === "string" ? item : item.l}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </Field>
  );
}
function Upload({
  label,
  accept,
  file,
  change,
}: {
  label: string;
  accept: string;
  file: File | null;
  change: (f: File | null) => void;
}) {
  return (
    <Field label={label}>
      <Input
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          if (f && f.size > 5 * 1024 * 1024) {
            toast.error(`${label} must be 5 MB or smaller`);
            e.target.value = "";
            return change(null);
          }
          change(f);
        }}
      />
      {file && <p className="truncate text-xs text-muted-foreground">{file.name}</p>}
    </Field>
  );
}
