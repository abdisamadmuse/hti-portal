import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Eye,
  FileText,
  FileUp,
  Plus,
  RefreshCw,
  Users,
  GraduationCap,
  UserRoundCheck,
  UserRound,
  Pencil,
  MoreHorizontal,
  Phone,
  MapPin,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getPrograms } from "@/lib/programs-api";
import { getClasses } from "@/lib/classes-api";
import { getClassSections, sectionKeys } from "@/lib/class-sections-api";
import { ApiError, apiRequest } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { belongsToUserDepartment, hasPermission, isDepartmentScoped } from "@/lib/rbac";
import {
  bulkUploadStudents,
  createStudent,
  getStudents,
  getAllClassStudents,
  studentKeys,
} from "@/lib/students-api";
import type {
  ApiListResponse,
  Department,
  ParentRelationship,
  StudentFormValues,
  StudentGender,
  StudentStatus,
} from "@/lib/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useStudentYear } from "@/components/students/StudentYearContext";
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

type Form = StudentFormValues;
const empty: Form = {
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
const nameOf = (
  value: number | { name: string } | null | undefined,
  names: Map<number, string>,
) => {
  if (typeof value === "number") return names.get(value) ?? "â€”";
  if (!value) return "â€”";
  return value.name ?? "â€”";
};
async function getDepartments() {
  const value = await apiRequest<ApiListResponse<Department> | Department[]>("/departments");
  return Array.isArray(value) ? value : value.data;
}
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unable to complete the request";
const bulkUploadErrorMessage = (error: unknown) => {
  const message = errorMessage(error);
  if (!(error instanceof ApiError) || !error.details || typeof error.details !== "object") {
    return message;
  }

  const errors = (error.details as { errors?: unknown }).errors;
  if (!Array.isArray(errors)) return message;

  const readableErrors = errors.filter((entry): entry is string => typeof entry === "string");
  return readableErrors.length > 0 ? `${message}\n${readableErrors.join("\n")}` : message;
};

export function StudentsPage() {
  const qc = useQueryClient();
  const authUser = getStoredUser();
  const [open, setOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Form>(empty);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [bulkDepartmentId, setBulkDepartmentId] = useState("none");
  const [bulkClassId, setBulkClassId] = useState("none");
  const [search, setSearch] = useState("");
  const { yearFilter, setYearFilter } = useStudentYear();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [programFilter, setProgramFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [search]);
  const studentFilters = {
    page,
    limit: pageSize,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(yearFilter !== "all" ? { academicYearId: Number(yearFilter) } : {}),
    ...(programFilter !== "all" ? { programId: Number(programFilter) } : {}),
    ...(departmentFilter !== "all" ? { departmentId: Number(departmentFilter) } : {}),
    ...(classFilter !== "all" ? { classId: Number(classFilter) } : {}),
    ...(sectionFilter !== "all" ? { classSectionId: Number(sectionFilter) } : {}),
    ...(statusFilter !== "all" ? { status: statusFilter as StudentStatus } : {}),
  };
  const studentsQuery = useQuery({
    queryKey: [...studentKeys.all, studentFilters],
    queryFn: () => getStudents(studentFilters),
    placeholderData: (previous) => previous,
  });
  const statsScope = {
    ...(yearFilter !== "all" ? { academicYearId: Number(yearFilter) } : {}),
    ...(authUser && isDepartmentScoped(authUser)
      ? { departmentId: authUser.departmentId ?? undefined }
      : {}),
  };
  const statsQueries = useQueries({
    queries: [
      {},
      { isActive: true },
      { gender: "Female" as const },
      { gender: "Male" as const },
    ].map((filter) => ({
      queryKey: [...studentKeys.all, "summary", statsScope, filter],
      queryFn: () => getStudents({ ...statsScope, ...filter, page: 1, limit: 1 }),
      staleTime: 60_000,
      enabled: !authUser || !isDepartmentScoped(authUser) || authUser.departmentId != null,
    })),
  });
  useEffect(() => {
    setSelectedIds([]);
  }, [
    page,
    pageSize,
    debouncedSearch,
    yearFilter,
    programFilter,
    departmentFilter,
    classFilter,
    sectionFilter,
    statusFilter,
  ]);
  useEffect(() => {
    setPage(1);
    setClassFilter("all");
    setSectionFilter("all");
  }, [yearFilter]);
  const programsQuery = useQuery({ queryKey: ["programs"], queryFn: getPrograms });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: getDepartments });
  const classesQuery = useQuery({ queryKey: ["classes"], queryFn: getClasses });
  const yearsQuery = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const selectedFormClassId = form.classId === "none" ? 0 : Number(form.classId);
  const formSectionsQuery = useQuery({
    queryKey: sectionKeys.byClass(selectedFormClassId, true),
    queryFn: () => getClassSections(selectedFormClassId, true),
    enabled: selectedFormClassId > 0,
  });
  const selectedFilterClassId = classFilter === "all" ? 0 : Number(classFilter);
  const filterSectionsQuery = useQuery({
    queryKey: sectionKeys.byClass(selectedFilterClassId, true),
    queryFn: () => getClassSections(selectedFilterClassId, true),
    enabled: selectedFilterClassId > 0,
  });
  const students = (studentsQuery.data?.data ?? []).filter(
    (student) => !authUser || belongsToUserDepartment(authUser, student.departmentId),
  );
  const programs =
    (Array.isArray(programsQuery.data)
      ? programsQuery.data
      : (programsQuery.data?.data ?? [])
    ).filter((x) => x.isActive) ?? [];
  const departments =
    (Array.isArray(departmentsQuery.data)
      ? departmentsQuery.data
      : (departmentsQuery.data ?? [])
    ).filter(
      (item) =>
        item.isActive &&
        (!authUser || !isDepartmentScoped(authUser) || item.id === authUser.departmentId),
    ) ?? [];
  const years = Array.isArray(yearsQuery.data) ? yearsQuery.data : (yearsQuery.data?.data ?? []);
  const activeYear = years.find((x) => x.isActive);
  const departmentClasses = (classesQuery.data ?? []).filter(
    (item) => !authUser || belongsToUserDepartment(authUser, item.departmentId),
  );
  const sectionNames = new Map(
    (filterSectionsQuery.data ?? []).map((item) => [item.id, item.name] as const),
  );
  const filterClasses = departmentClasses.filter(
    (item) =>
      item.isActive &&
      (yearFilter === "all" ||
        (item.academicYearId && String(idOf(item.academicYearId)) === yearFilter)) &&
      (programFilter === "all" ||
        (item.programId && String(idOf(item.programId)) === programFilter)) &&
      (departmentFilter === "all" ||
        (item.departmentId && String(idOf(item.departmentId)) === departmentFilter)),
  );
  const classes = useMemo(
    () =>
      departmentClasses.filter(
        (x) =>
          x.isActive &&
          (form.programId === "none" ||
            (x.programId && idOf(x.programId) === Number(form.programId))) &&
          (form.departmentId === "none" ||
            (x.departmentId && idOf(x.departmentId) === Number(form.departmentId))),
      ),
    [departmentClasses, form.programId, form.departmentId],
  );
  const bulkClasses = departmentClasses.filter(
    (item) =>
      item.isActive &&
      bulkDepartmentId !== "none" &&
      item.departmentId !== null &&
      item.departmentId !== undefined &&
      idOf(item.departmentId) === Number(bulkDepartmentId),
  );
  const bulkDepartments = departments.filter((department) =>
    departmentClasses.some(
      (schoolClass) =>
        schoolClass.isActive &&
        schoolClass.departmentId !== null &&
        schoolClass.departmentId !== undefined &&
        idOf(schoolClass.departmentId) === department.id,
    ),
  );
  const selectedBulkClass = bulkClasses.find((item) => String(item.id) === bulkClassId);
  const bulkSectionsQuery = useQuery({
    queryKey: sectionKeys.byClass(selectedBulkClass?.id ?? 0, true),
    queryFn: () => getClassSections(selectedBulkClass!.id, true),
    enabled: Boolean(selectedBulkClass),
  });
  const bulkSections = bulkSectionsQuery.data ?? [];
  const names = {
    programs: new Map(programs.map((x) => [x.id, x.name])),
    departments: new Map(departments.map((x) => [x.id, x.name])),
    classes: new Map(departmentClasses.map((x) => [x.id, x.name])),
    years: new Map(years.map((x) => [x.id, x.name])),
  };
  const selectedFilterClass = departmentClasses.find((item) => String(item.id) === classFilter);
  const selectedFilterSection = filterSectionsQuery.data?.find(
    (item) => String(item.id) === sectionFilter,
  );
  const totalLabel = selectedFilterClass
    ? `${selectedFilterClass.name}${selectedFilterSection ? ` - ${selectedFilterSection.name}` : ""} Students`
    : "Total Students";
  const filteredStudents = students;
  const pagedStudents = students;
  const totalStudents = studentsQuery.data?.total ?? studentsQuery.data?.count ?? students.length;
  const resetPage = () => setPage(1);
  const close = () => {
    setOpen(false);
    setStep(1);
    setForm(empty);
  };
  const save = useMutation({
    mutationFn: () => createStudent(form),
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: studentKeys.all });
      toast.success(result.message);
      close();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const bulk = useMutation({
    mutationFn: async (file: File) => {
      if (!selectedBulkClass) throw new Error("Select a department and class first");
      // Historical bulk files may reference sections that are currently
      // inactive. They are still valid when they belong to this class.
      const academicYearId = idOf(selectedBulkClass.academicYearId);
      const programId = idOf(selectedBulkClass.programId);
      const departmentId = idOf(selectedBulkClass.departmentId);
      if (academicYearId == null || programId == null || departmentId == null) {
        throw new Error(
          "The selected class is missing its academic year, program, or department. Update the class before uploading students.",
        );
      }
      const currentSections = await getClassSections(selectedBulkClass.id);
      return bulkUploadStudents(file, {
        academicYearId,
        programId,
        departmentId,
        classId: selectedBulkClass.id,
        classSections: currentSections.map(({ id, name }) => ({ id, name })),
        className: selectedBulkClass.name,
      });
    },
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["students"] });
      toast.success(result.message);
      setBulkOpen(false);
      setBulkFile(null);
      setBulkDepartmentId("none");
      setBulkClassId("none");
    },
    onError: (e) => toast.error(bulkUploadErrorMessage(e)),
  });
  function downloadBulkTemplate() {
    if (!selectedBulkClass) return;
    const headers = [
      "fullName",
      "gender",
      "dateOfBirth",
      "phone",
      "address",
      "parentName",
      "parentPhone",
      "parentRelationship",
      "academicYear",
      "program",
      "department",
      "class",
      "classSection",
      "status",
      "isActive",
    ];
    const rows = [
      [
        "Example Student",
        "Male",
        "2010-01-15",
        "+252 61 0000000",
        "Mogadishu",
        "Example Guardian",
        "+252 61 0000001",
        "Guardian",
        nameOf(selectedBulkClass.academicYearId, names.years),
        nameOf(selectedBulkClass.programId, names.programs),
        nameOf(selectedBulkClass.departmentId, names.departments),
        selectedBulkClass.name,
        bulkSections[0]?.name ?? "",
        "Active",
        "true",
      ],
    ];
    const cell = (value: string) =>
      `<Cell><Data ss:Type="String">${value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</Data></Cell>`;
    const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Students"><Table><Row>${headers.map(cell).join("")}</Row>${rows.map((row) => `<Row>${row.map(cell).join("")}</Row>`).join("")}</Table></Worksheet></Workbook>`;
    const url = URL.createObjectURL(new Blob([xml], { type: "application/vnd.ms-excel" }));
    const link = document.createElement("a");
    link.href = url;
    link.download =
      `students-${nameOf(selectedBulkClass.departmentId, names.departments)}-${selectedBulkClass.name}.xls`
        .replace(/[^a-z0-9_.-]+/gi, "-")
        .toLowerCase();
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Class student Excel template downloaded");
  }
  function begin() {
    window.location.assign("/students/new");
  }
  async function loadReportStudents() {
    const all = await getAllClassStudents(
      selectedFilterClass!.id,
      sectionFilter === "all" ? undefined : Number(sectionFilter),
    );
    return all.filter(
      (student) => !authUser || belongsToUserDepartment(authUser, student.departmentId),
    );
  }
  async function exportClassReport() {
    if (!selectedFilterClass) {
      toast.error("Select a class before exporting the report");
      return;
    }
    const reportWindow = window.open("", "_blank", "width=1100,height=800");
    if (!reportWindow) {
      toast.error("Allow pop-ups to open the class report");
      return;
    }
    setExporting(true);
    try {
      const reportStudents = await loadReportStudents();
      const femaleTotal = reportStudents.filter((student) => student.gender === "Female").length;
      const maleTotal = reportStudents.filter((student) => student.gender === "Male").length;
      const className = `${selectedFilterClass.name}${selectedFilterSection ? ` - ${selectedFilterSection.name}` : ""}`;
      const departmentName = nameOf(selectedFilterClass.departmentId, names.departments);
      const programName = nameOf(selectedFilterClass.programId, names.programs);
      const yearName = nameOf(selectedFilterClass.academicYearId, names.years);
      const generatedAt = new Intl.DateTimeFormat("en-GB", {
        dateStyle: "long",
        timeStyle: "short",
      }).format(new Date());
      const rows = reportStudents
        .map(
          (student, index) => `<tr>
          <td>${index + 1}</td>
          <td>${escapeReport(student.admissionNo)}</td>
          <td class="student-name">${escapeReport(student.fullName)}</td>
          <td>${escapeReport(student.gender)}</td>
          <td>${escapeReport(student.phone || "â€”")}</td>
          <td>${escapeReport(student.classSectionId == null ? "â€”" : typeof student.classSectionId === "number" ? (sectionNames.get(student.classSectionId) ?? String(student.classSectionId)) : student.classSectionId.name)}</td>
          <td>${escapeReport(student.status)}</td>
        </tr>`,
        )
        .join("");
      reportWindow.document
        .write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeReport(className)} Student Report</title><style>
      @page { size: A4 portrait; margin: 14mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { margin: 0; color: #172033; font-family: Arial, Helvetica, sans-serif; font-size: 11px; }
      .toolbar { display: flex; justify-content: flex-end; padding: 12px; background: #eef3f8; }
      .toolbar button { border: 0; border-radius: 6px; padding: 9px 16px; color: white; background: #173f6d; cursor: pointer; font-weight: 700; }
      .report { max-width: 210mm; margin: 0 auto; padding: 10mm; }
      header { display: grid; grid-template-columns: 88px 1fr 88px; align-items: center; padding-bottom: 12px; border-bottom: 3px solid #173f6d; text-align: center; }
      header img { width: 78px; height: 78px; object-fit: contain; }
      h1 { font-family: Georgia, serif; margin: 0; color: #123963; font-size: 21px; letter-spacing: .5px; }
      header p { margin: 4px 0 0; color: #8a6518; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; }
      h2 { margin: 18px 0 5px; text-align: center; font-family: Georgia, serif; letter-spacing: 2px; font-size: 16px; text-transform: uppercase; }
      .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 16px 0; }
      .meta div { border: 1px solid #d4dde8; padding: 8px; }
      .meta span { display: block; margin-bottom: 3px; color: #607086; font-size: 9px; text-transform: uppercase; }
      .meta strong { font-size: 11px; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      tfoot { display: table-footer-group; }
      th { padding: 7px 6px; color: white; background: #142c52; text-align: left; font-size: 9px; text-transform: uppercase; }
      td { padding: 6px; border: 1px solid #cbd5e1; }
      tbody tr { break-inside: avoid; page-break-inside: avoid; }
      tbody tr:nth-child(even) { background: #f5f8fb; }
      td:first-child { width: 30px; text-align: center; }
      .student-name { font-weight: 600; }
      .footer { margin-top: 10px; display: flex; justify-content: space-between; color: #657386; font-size: 9px; }
      .class-totals { display: flex; gap: 24px; padding: 10px 12px; margin-bottom: 12px; border: 1px solid #d4dde8; background: #f5f8fb; color: #123963; break-inside: avoid; }
      .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 45px; margin-top: 58px; text-align: center; }
      .signatures div { padding-top: 6px; border-top: 1px solid #45566c; }
      @media print {
        .toolbar { display: none; }
        .report { max-width: none; padding: 0; }
        header, .meta, .footer, .signatures, tr { break-inside: avoid; page-break-inside: avoid; }
        thead { display: table-header-group; }
        table { page-break-before: auto; page-break-after: auto; }
      }
    </style></head><body><div class="toolbar"><button onclick="window.print()">Print / Save as PDF</button></div><main class="report">
      <header><img src="${new URL("/hti-logo.png", window.location.origin).href}" alt="HTI logo"><div><h1>Hargeisa Technical Institute</h1><p>Knowledge Â· Skills Â· Professional Excellence</p></div><img src="${new URL("/hti-logo.png", window.location.origin).href}" alt="HTI logo"></header>
      <h2>Official Class Student List</h2>
      <div class="meta"><div><span>Academic Year</span><strong>${escapeReport(yearName)}</strong></div><div><span>Department</span><strong>${escapeReport(departmentName)}</strong></div><div><span>Program</span><strong>${escapeReport(programName)}</strong></div><div><span>Class</span><strong>${escapeReport(className)}</strong></div></div>
      <div class="class-totals"><strong>Class total: ${reportStudents.length}</strong><span>Female: ${femaleTotal}</span><span>Male: ${maleTotal}</span></div>
      <table><thead><tr><th>No.</th><th>Admission No.</th><th>Student Name</th><th>Gender</th><th>Phone</th><th>Section</th><th>Status</th></tr></thead><tbody>${rows || '<tr><td colspan="7">No students match the selected filters.</td></tr>'}</tbody></table>
      <div class="footer"><span>Total students: <strong>${reportStudents.length}</strong></span><span>Generated: ${escapeReport(generatedAt)}</span></div>
      <div class="signatures"><div>Prepared By</div><div>Head of Department</div><div>Director</div></div>
    </main></body></html>`);
      reportWindow.document.close();
      toast.success("Class report opened");
    } catch (error) {
      reportWindow.close();
      toast.error(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }
  async function exportClassPdf() {
    if (!selectedFilterClass) {
      toast.error("Select a class before exporting the PDF");
      return;
    }
    setExporting(true);
    try {
      const reportStudents = await loadReportStudents();
      const femaleTotal = reportStudents.filter((student) => student.gender === "Female").length;
      const maleTotal = reportStudents.filter((student) => student.gender === "Male").length;
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const document = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const className = `${selectedFilterClass.name}${selectedFilterSection ? ` - ${selectedFilterSection.name}` : ""}`;
      const departmentName = nameOf(selectedFilterClass.departmentId, names.departments);
      const programName = nameOf(selectedFilterClass.programId, names.programs);
      const yearName = nameOf(selectedFilterClass.academicYearId, names.years);
      const generatedAt = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(
        new Date(),
      );
      const logoResponse = await fetch("/hti-logo.png");
      if (logoResponse.ok) {
        const logo = new Uint8Array(await logoResponse.arrayBuffer());
        document.addImage(logo, "PNG", 14, 10, 18, 18);
        document.addImage(logo, "PNG", 178, 10, 18, 18);
        document.saveGraphicsState();
        document.setGState(document.GState({ opacity: 0.045 }));
        document.addImage(logo, "PNG", 50, 100, 110, 110);
        document.restoreGraphicsState();
      }
      document.setTextColor(18, 57, 99);
      document.setFont("times", "bold");
      document.setFontSize(14);
      document.text("HARGEISA TECHNICAL INSTITUTE", 105, 18, { align: "center" });
      document.setFont("helvetica", "normal");
      document.setFontSize(7);
      document.setTextColor(138, 101, 24);
      document.text("KNOWLEDGE - SKILLS - PROFESSIONAL EXCELLENCE", 105, 24, { align: "center" });
      document.setTextColor(20, 44, 82);
      document.setFont("times", "bold");
      document.setFontSize(12);
      document.text("Official Class Student List", 105, 33, { align: "center" });
      document.setDrawColor(23, 63, 109);
      document.setLineWidth(0.8);
      document.line(14, 37, 196, 37);
      const details = [
        ["ACADEMIC YEAR", yearName],
        ["DEPARTMENT", departmentName],
        ["PROGRAM", programName],
        ["CLASS", className],
      ] as const;
      const cardGap = 3;
      const cardWidth = (182 - cardGap * 3) / 4;
      details.forEach(([label, value], index) => {
        const x = 14 + index * (cardWidth + cardGap);
        document.setFillColor(247, 249, 252);
        document.setDrawColor(212, 221, 232);
        document.setLineWidth(0.3);
        document.rect(x, 41, cardWidth, 15, "S");
        document.setTextColor(96, 112, 134);
        document.setFont("helvetica", "normal");
        document.setFontSize(6.5);
        document.text(label, x + 2.5, 46);
        document.setTextColor(23, 32, 51);
        document.setFont("helvetica", "bold");
        document.setFontSize(8);
        const displayValue = document.splitTextToSize(value, cardWidth - 5)[0] ?? value;
        document.text(displayValue, x + 2.5, 52);
      });
      document.setFillColor(245, 248, 251);
      document.setDrawColor(212, 221, 232);
      document.rect(14, 60, 182, 10, "FD");
      document.setTextColor(18, 57, 99);
      document.setFont("helvetica", "bold");
      document.setFontSize(9);
      document.text("Class total: " + reportStudents.length, 18, 66.5);
      document.setFont("helvetica", "normal");
      document.text("Female: " + femaleTotal, 90, 66.5);
      document.text("Male: " + maleTotal, 145, 66.5);
      autoTable(document, {
        startY: 74,
        head: [["Student ID", "Student Name"]],
        body: reportStudents
          .map((student, index) => [
            index + 1,
            student.admissionNo,
            student.fullName,
            student.gender,
            student.phone || "â€”",
            student.classSectionId == null
              ? "â€”"
              : typeof student.classSectionId === "number"
                ? (sectionNames.get(student.classSectionId) ?? String(student.classSectionId))
                : student.classSectionId.name,
            student.status,
          ])
          .map((row) => [row[1], row[2]]),
        theme: "grid",
        headStyles: { fillColor: [20, 44, 82], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 9, cellPadding: 2.5 },
        alternateRowStyles: { fillColor: [245, 248, 251] },
        columnStyles: { 0: { cellWidth: 55 }, 1: { cellWidth: 127 } },
        rowPageBreak: "avoid",
        margin: { top: 14, left: 14, right: 14, bottom: 18 },
        didDrawPage: ({ pageNumber }) => {
          document.setFontSize(8);
          document.setTextColor(101, 115, 134);
          document.text(
            `Total: ${reportStudents.length} | Female: ${femaleTotal} | Male: ${maleTotal} | Generated: ${generatedAt}`,
            14,
            289,
          );
          document.text(`Page ${pageNumber}`, 196, 289, { align: "right" });
        },
      });
      const filename = `${className}-student-report.pdf`
        .replace(/[^a-z0-9_.-]+/gi, "-")
        .toLowerCase();
      document.save(filename);
      toast.success("Class report PDF downloaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not export the PDF");
    } finally {
      setExporting(false);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    save.mutate();
  }
  const stepValid =
    step === 1
      ? Boolean(form.admissionNo.trim() && form.fullName.trim())
      : step === 2
        ? Boolean(
            form.parentName.trim() &&
            form.parentPhone.trim() &&
            form.parentRelationship &&
            form.programId !== "none" &&
            form.departmentId !== "none" &&
            form.classId !== "none" &&
            form.academicYearId !== "none",
          )
        : true;
  return (
    <div className="students-page space-y-3">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Students</h2>
          <p className="text-sm text-muted-foreground">
            Manage student profiles, enrollment, and admission documents.
          </p>
        </div>
        <div className="student-page-actions flex flex-wrap gap-2">
          <Button
            title={classFilter === "all" ? "Select a class to export its report" : undefined}
            variant="outline"
            disabled={classFilter === "all" || exporting}
            onClick={exportClassReport}
          >
            <Download className="mr-2 h-4 w-4" />
            Export Class Report
          </Button>
          <Button
            variant="outline"
            disabled={classFilter === "all" || exporting}
            onClick={() => void exportClassPdf()}
          >
            <FileText className="mr-2 h-4 w-4" />
            Export PDF
          </Button>
          {authUser && hasPermission(authUser, "students.bulk") && (
            <Button
              variant="outline"
              onClick={() => {
                void classesQuery.refetch();
                setBulkOpen(true);
              }}
            >
              <FileUp className="mr-2 h-4 w-4" />
              Bulk Upload
            </Button>
          )}
          {authUser && hasPermission(authUser, "students.create") && (
            <Button onClick={begin}>
              <Plus className="mr-2 h-4 w-4" />
              New Student
            </Button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Enrollment summary">
        {[
          {
            label: "Total Students",
            caption: "All enrolled students",
            icon: GraduationCap,
            tone: "emerald",
          },
          {
            label: "Active Students",
            caption: "Active enrollment",
            icon: UserRoundCheck,
            tone: "blue",
          },
          {
            label: "Female Students",
            caption: "Female enrollment",
            icon: UserRound,
            tone: "amber",
          },
          { label: "Male Students", caption: "Male enrollment", icon: Users, tone: "violet" },
        ].map((stat, index) => (
          <StudentStat
            key={stat.label}
            {...stat}
            loading={statsQueries[index].isPending}
            value={
              statsQueries[index].isError
                ? undefined
                : (statsQueries[index].data?.total ?? statsQueries[index].data?.count)
            }
            onRetry={() => void statsQueries[index].refetch()}
          />
        ))}
      </div>
      <Card className="student-filters">
        <DataTableToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            resetPage();
          }}
          placeholder="Search name, admission no., phone, parent, program or class..."
        >
          <Select
            value={yearFilter}
            onValueChange={(value) => {
              setYearFilter(value);
              setClassFilter("all");
              setSectionFilter("all");
              resetPage();
            }}
          >
            <SelectTrigger className="w-[145px]">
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
            value={programFilter}
            onValueChange={(value) => {
              setProgramFilter(value);
              setClassFilter("all");
              setSectionFilter("all");
              resetPage();
            }}
          >
            <SelectTrigger className="w-[145px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All programs</SelectItem>
              {programs.map((item) => (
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
              setClassFilter("all");
              setSectionFilter("all");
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
            value={classFilter}
            onValueChange={(value) => {
              setClassFilter(value);
              setSectionFilter("all");
              resetPage();
            }}
          >
            <SelectTrigger className="w-[145px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {filterClasses.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={sectionFilter}
            disabled={
              classFilter === "all" ||
              filterSectionsQuery.isPending ||
              !filterSectionsQuery.data?.length
            }
            onValueChange={(value) => {
              setSectionFilter(value);
              resetPage();
            }}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {classFilter === "all"
                  ? "Select class first"
                  : filterSectionsQuery.isPending
                    ? "Loading sections..."
                    : filterSectionsQuery.data?.length
                      ? "All sections"
                      : "No sections"}
              </SelectItem>
              {filterSectionsQuery.data?.map((item) => (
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
              {["Active", "Graduated", "Dropped", "Transferred", "Suspended"].map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => {
              setSearch("");
              setYearFilter("all");
              setProgramFilter("all");
              setDepartmentFilter("all");
              setClassFilter("all");
              setSectionFilter("all");
              setStatusFilter("all");
              resetPage();
            }}
            disabled={
              !search &&
              [
                yearFilter,
                programFilter,
                departmentFilter,
                classFilter,
                sectionFilter,
                statusFilter,
              ].every((value) => value === "all")
            }
          >
            <X className="mr-1.5 h-4 w-4" />
            Reset
          </Button>
        </DataTableToolbar>
      </Card>
      <Card className="student-table-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <h3 className="font-semibold">
            Students{" "}
            <span className="text-muted-foreground">({totalStudents.toLocaleString()})</span>
          </h3>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {studentsQuery.isFetching
              ? "Updating students�"
              : selectedIds.length
                ? selectedIds.length + " selected on this page"
                : "Student directory"}
          </p>
        </div>
        <CardContent className="p-0">
          {studentsQuery.isPending ? (
            <div className="space-y-4 p-5" role="status" aria-label="Loading students">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : studentsQuery.isError ? (
            <div className="flex flex-col items-center gap-3 p-8">
              <p className="text-sm text-destructive">{errorMessage(studentsQuery.error)}</p>
              <Button variant="outline" onClick={() => studentsQuery.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : filteredStudents.length === 0 ? (
            <State
              text={
                students.length ? "No students match the selected filters." : "No students found."
              }
            />
          ) : (
            <Table className="student-directory min-w-[1320px]">
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <Checkbox
                      aria-label="Select all students on this page"
                      checked={
                        pagedStudents.length > 0 &&
                        pagedStudents.every((student) => selectedIds.includes(student.id))
                          ? true
                          : selectedIds.length
                            ? "indeterminate"
                            : false
                      }
                      onCheckedChange={(checked) =>
                        setSelectedIds(checked ? pagedStudents.map((student) => student.id) : [])
                      }
                    />
                  </TableHead>
                  <TableHead>#</TableHead>
                  <TableHead>Admission No.</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Gender</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Parent / Guardian</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Documents</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedStudents.map((x, index) => (
                  <TableRow
                    key={x.id}
                    data-state={selectedIds.includes(x.id) ? "selected" : undefined}
                  >
                    <TableCell>
                      <Checkbox
                        aria-label={"Select " + x.fullName}
                        checked={selectedIds.includes(x.id)}
                        onCheckedChange={(checked) =>
                          setSelectedIds((ids) =>
                            checked ? [...ids, x.id] : ids.filter((id) => id !== x.id),
                          )
                        }
                      />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {(page - 1) * pageSize + index + 1}
                    </TableCell>
                    <TableCell className="font-medium">{x.admissionNo}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {x.photoUrl ? (
                          <img
                            src={x.photoUrl}
                            alt={x.fullName}
                            className="h-9 w-9 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className={"student-initials avatar-" + (index % 5)}
                          >
                            {x.fullName
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((part) => part[0])
                              .join("")
                              .toUpperCase()}
                          </span>
                        )}
                        <div>
                          <Link
                            className="font-medium hover:text-emerald-700"
                            to="/students/$studentId"
                            params={{ studentId: String(x.id) }}
                          >
                            {x.fullName}
                          </Link>
                          <div className="text-xs text-muted-foreground">{x.gender}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className={x.gender === "Female" ? "text-violet-600" : "text-blue-600"}>
                        {x.gender}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-muted-foreground" />
                          {x.phone ? (
                            <a className="hover:underline" href={"tel:" + x.phone}>
                              {x.phone}
                            </a>
                          ) : (
                            "Not provided"
                          )}
                        </div>
                        <div
                          className="flex max-w-44 items-center gap-1.5 truncate text-xs text-muted-foreground"
                          title={x.address ?? undefined}
                        >
                          <MapPin className="h-3 w-3 shrink-0" />
                          {x.address || "No address"}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-0.5">
                        <div className="font-medium">{x.parentName || "Not provided"}</div>
                        <div className="text-xs text-muted-foreground">
                          {x.parentRelationship || "Guardian"}
                        </div>
                        {x.parentPhone ? (
                          <a
                            href={`tel:${x.parentPhone}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {x.parentPhone}
                          </a>
                        ) : (
                          <div className="text-xs text-muted-foreground">No contact number</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{nameOf(x.programId, names.programs)}</TableCell>
                    <TableCell>{nameOf(x.departmentId, names.departments)}</TableCell>
                    <TableCell>
                      {nameOf(x.classId, names.classes)}
                      {x.classSectionId != null
                        ? ` - ${typeof x.classSectionId === "number" ? (sectionNames.get(x.classSectionId) ?? x.classSectionId) : x.classSectionId.name}`
                        : ""}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col text-xs">
                        {x.notaryDocumentUrl && (
                          <a
                            className="text-primary hover:underline"
                            href={x.notaryDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Notary document
                          </a>
                        )}
                        {x.certificateDocumentUrl && (
                          <a
                            className="text-primary hover:underline"
                            href={x.certificateDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Certificate
                          </a>
                        )}
                        {!x.notaryDocumentUrl && !x.certificateDocumentUrl && (
                          <span className="text-muted-foreground">None</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span
                        className={
                          "rounded-md px-2.5 py-1 text-xs font-semibold " +
                          (x.status === "Active"
                            ? "bg-emerald-100 text-emerald-700"
                            : x.status === "Suspended" || x.status === "Dropped"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-600")
                        }
                      >
                        {x.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          asChild
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 bg-blue-50 text-blue-600"
                        >
                          <Link
                            aria-label={"View " + x.fullName}
                            to="/students/$studentId"
                            params={{ studentId: String(x.id) }}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                        {authUser && hasPermission(authUser, "students.edit") && (
                          <Button
                            asChild
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 bg-slate-100"
                          >
                            <Link
                              aria-label={"Edit " + x.fullName}
                              to="/students/edit/$studentId"
                              params={{ studentId: String(x.id) }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-8 w-8"
                              aria-label={"More options for " + x.fullName}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to="/students/$studentId" params={{ studentId: String(x.id) }}>
                                Profile and documents
                              </Link>
                            </DropdownMenuItem>
                            {x.notaryDocumentUrl && (
                              <DropdownMenuItem asChild>
                                <a href={x.notaryDocumentUrl} target="_blank" rel="noreferrer">
                                  Open notary document
                                </a>
                              </DropdownMenuItem>
                            )}
                            {x.certificateDocumentUrl && (
                              <DropdownMenuItem asChild>
                                <a href={x.certificateDocumentUrl} target="_blank" rel="noreferrer">
                                  Open certificate
                                </a>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!studentsQuery.isPending && !studentsQuery.isError && filteredStudents.length > 0 && (
            <DataTablePagination
              page={page}
              pageSize={pageSize}
              total={totalStudents}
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
        onOpenChange={(v) => {
          if (!v && !save.isPending) close();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>New Student</DialogTitle>
              <DialogDescription>
                Step {step} of 3 â€”{" "}
                {step === 1
                  ? "Student information"
                  : step === 2
                    ? "Guardian and enrollment"
                    : "Documents and status"}
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-2">
              {[1, 2, 3].map((x) => (
                <div
                  key={x}
                  className={`h-1 flex-1 rounded ${x <= step ? "bg-primary" : "bg-muted"}`}
                />
              ))}
            </div>
            {step === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Admission number">
                  <Input
                    required
                    value={form.admissionNo}
                    onChange={(e) => setForm({ ...form, admissionNo: e.target.value })}
                  />
                </Field>
                <Field label="Full name">
                  <Input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </Field>
                <SelectField
                  label="Gender"
                  value={form.gender}
                  onChange={(v) => setForm({ ...form, gender: v as StudentGender })}
                  options={["Male", "Female"]}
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
              <div className="grid gap-4 sm:grid-cols-2">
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
                <SelectField
                  label="Relationship"
                  value={form.parentRelationship}
                  onChange={(parentRelationship) =>
                    setForm({
                      ...form,
                      parentRelationship: parentRelationship as ParentRelationship,
                    })
                  }
                  options={["Father", "Mother", "Guardian", "Other"]}
                />
                <SelectField
                  label="Academic year"
                  value={form.academicYearId}
                  onChange={(academicYearId) => setForm({ ...form, academicYearId })}
                  options={years.map((x) => ({ value: String(x.id), label: x.name }))}
                />
                <SelectField
                  label="Program"
                  value={form.programId}
                  onChange={(programId) =>
                    setForm({ ...form, programId, classId: "none", classSectionId: "none" })
                  }
                  options={programs.map((x) => ({ value: String(x.id), label: x.name }))}
                />
                <SelectField
                  label="Department"
                  value={form.departmentId}
                  onChange={(departmentId) =>
                    setForm({ ...form, departmentId, classId: "none", classSectionId: "none" })
                  }
                  options={departments.map((x) => ({ value: String(x.id), label: x.name }))}
                />
                <SelectField
                  label="Class"
                  value={form.classId}
                  onChange={(classId) => setForm({ ...form, classId, classSectionId: "none" })}
                  options={classes.map((x) => ({ value: String(x.id), label: x.name }))}
                />
                {selectedFormClassId > 0 && formSectionsQuery.isPending && (
                  <p className="self-end text-sm text-muted-foreground">Loading sections...</p>
                )}
                {Boolean(formSectionsQuery.data?.length) && (
                  <SelectField
                    label="Class Section (optional)"
                    value={form.classSectionId}
                    onChange={(classSectionId) => setForm({ ...form, classSectionId })}
                    options={[
                      { value: "none", label: "No section" },
                      ...(formSectionsQuery.data ?? []).map((x) => ({
                        value: String(x.id),
                        label: x.name,
                      })),
                    ]}
                  />
                )}
              </div>
            )}
            {step === 3 && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <FileField
                    label="Student photo"
                    accept=".jpg,.jpeg,.png,.webp"
                    file={form.photo}
                    onChange={(photo) => setForm({ ...form, photo })}
                  />
                  <FileField
                    label="Notary document"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                    file={form.notaryDocument}
                    onChange={(notaryDocument) => setForm({ ...form, notaryDocument })}
                  />
                  <FileField
                    label="Certificate document"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx"
                    file={form.certificateDocument}
                    onChange={(certificateDocument) => setForm({ ...form, certificateDocument })}
                  />
                </div>
                <SelectField
                  label="Status"
                  value={form.status}
                  onChange={(status) => setForm({ ...form, status: status as StudentStatus })}
                  options={["Active", "Graduated", "Dropped", "Transferred", "Suspended"]}
                />
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <Label htmlFor="student-active">Active</Label>
                  <Switch
                    id="student-active"
                    checked={form.isActive}
                    onCheckedChange={(isActive) => setForm({ ...form, isActive })}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => (step === 1 ? close() : setStep(step - 1))}
              >
                {step === 1 ? "Cancel" : "Back"}
              </Button>
              <Button type="submit" disabled={!stepValid || save.isPending}>
                {save.isPending ? "Saving..." : step === 3 ? "Add Student" : "Next"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={bulkOpen}
        onOpenChange={(v) => {
          if (!bulk.isPending) setBulkOpen(v);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bulk Upload Students</DialogTitle>
            <DialogDescription>
              Select a department and class, download its Excel template, complete it, then upload
              all students once.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department">
              <Select
                value={bulkDepartmentId}
                onValueChange={(departmentId) => {
                  setBulkDepartmentId(departmentId);
                  setBulkClassId("none");
                  setBulkFile(null);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    Select department
                  </SelectItem>
                  {bulkDepartments.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Class">
              <Select
                value={bulkClassId}
                disabled={bulkDepartmentId === "none"}
                onValueChange={(classId) => {
                  setBulkClassId(classId);
                  setBulkFile(null);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    Select class
                  </SelectItem>
                  {bulkClasses.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name} - {nameOf(item.programId, names.programs)} -{" "}
                      {nameOf(item.academicYearId, names.years)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          {classesQuery.isFetching && (
            <p className="text-xs text-muted-foreground">Loading classes from the database...</p>
          )}
          {!classesQuery.isFetching && bulkDepartments.length === 0 && (
            <div className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <span>No active classes are available.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => classesQuery.refetch()}
              >
                Refresh Classes
              </Button>
            </div>
          )}
          <div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={!selectedBulkClass || bulkSectionsQuery.isPending}
              onClick={downloadBulkTemplate}
            >
              <Download className="mr-2 h-4 w-4" />
              Download Class Template (All Columns)
            </Button>
          </div>
          <Field label="Student data file">
            <Input
              type="file"
              accept=".csv,.xls,.xlsx,.xml"
              disabled={!selectedBulkClass || bulkSectionsQuery.isPending}
              onChange={(e) => setBulkFile(e.target.files?.[0] ?? null)}
            />
          </Field>
          <p className="text-xs text-muted-foreground">
            Add all students for the selected class to one file and upload it once. Admission
            numbers are generated automatically in the background after checking the latest number
            in the database. Academic year, program, department, and class are locked to your
            selection. Enter each student's optional section name (for example A) in the
            classSection column; leave it blank for no section. Photos and documents are uploaded
            later from each student profile.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={
                !bulkFile || !selectedBulkClass || bulkSectionsQuery.isPending || bulk.isPending
              }
              onClick={() => bulkFile && bulk.mutate(bulkFile)}
            >
              {bulk.isPending ? "Uploading..." : "Upload Students"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<string | { value: string; label: string }>;
}) {
  return (
    <Field label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
        </SelectTrigger>
        <SelectContent>
          {value === "none" && (
            <SelectItem value="none" disabled>
              Select {label.toLowerCase()}
            </SelectItem>
          )}
          {options.map((o) => {
            const v = typeof o === "string" ? o : o.value;
            return (
              <SelectItem key={v} value={v}>
                {typeof o === "string" ? o : o.label}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </Field>
  );
}
function FileField({
  label,
  accept,
  file,
  onChange,
}: {
  label: string;
  accept: string;
  file: File | null;
  onChange: (f: File | null) => void;
}) {
  return (
    <Field label={label}>
      <Input
        type="file"
        accept={accept}
        onChange={(event) => {
          const selected = event.target.files?.[0] ?? null;
          if (selected && selected.size > 5 * 1024 * 1024) {
            toast.error(`${label} must be 5 MB or smaller`);
            event.target.value = "";
            onChange(null);
            return;
          }
          onChange(selected);
        }}
      />
      {file && <p className="truncate text-xs text-muted-foreground">{file.name}</p>}
    </Field>
  );
}
function State({ text }: { text: string }) {
  return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>;
}
function StudentStat({
  label,
  caption,
  value,
  loading,
  icon: Icon,
  tone,
  onRetry,
}: {
  label: string;
  caption: string;
  value?: number;
  loading: boolean;
  icon: typeof Users;
  tone: string;
  onRetry: () => void;
}) {
  return (
    <Card className={"student-stat stat-" + tone}>
      <CardContent className="relative flex items-center gap-3 overflow-hidden px-4 py-3">
        <div className="stat-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <Icon className="h-5 w-5" />
        </div>
        <div className="relative z-10 min-w-0">
          <p className="text-sm font-medium">{label}</p>
          {loading ? (
            <Skeleton className="my-2 h-8 w-20" />
          ) : value === undefined ? (
            <button onClick={onRetry} className="my-2 text-xs text-muted-foreground underline">
              Unavailable � Retry
            </button>
          ) : (
            <p className="text-xl font-semibold tracking-tight tabular-nums">
              {value.toLocaleString()}
            </p>
          )}
          <p className="sr-only">{caption}</p>
        </div>
        <div className="stat-decoration" aria-hidden="true">
          <Icon />
        </div>
      </CardContent>
    </Card>
  );
}

function escapeReport(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
