import { apiRequest } from "@/lib/api";
import { readStudentSpreadsheet } from "@/lib/student-spreadsheet";
import type { ApiItemResponse, ApiListResponse, Student, StudentFormValues } from "@/lib/types";

const idOf = (value: number | { id: number } | null | undefined): number | undefined =>
  typeof value === "number" ? value : (value as any)?.id;

export const studentKeys = {
  all: ["students"] as const,
  detail: (id: number) => ["students", id] as const,
  byClass: (classId: number) => ["students", "class", classId] as const,
};

function buildStudentFormData(values: StudentFormValues) {
  const body = new FormData();
  body.append("admissionNo", values.admissionNo.trim());
  body.append("fullName", values.fullName.trim());
  body.append("gender", values.gender);
  if (values.dateOfBirth) body.append("dateOfBirth", values.dateOfBirth);
  if (values.phone) body.append("phone", values.phone.trim());
  if (values.address) body.append("address", values.address.trim());
  body.append("parentName", values.parentName.trim());
  body.append("parentPhone", values.parentPhone.trim());
  body.append("parentRelationship", values.parentRelationship);
  body.append("academicYearId", values.academicYearId);
  body.append("programId", values.programId);
  body.append("departmentId", values.departmentId);
  body.append("classId", values.classId);
  if (values.classSectionId && values.classSectionId !== "none")
    body.append("classSectionId", values.classSectionId);
  body.append("status", values.status);
  body.append("isActive", String(values.isActive));
  if (values.photo) body.append("photo", values.photo);
  if (values.notaryDocument) body.append("notaryDocument", values.notaryDocument);
  if (values.certificateDocument) body.append("certificateDocument", values.certificateDocument);
  return body;
}

export type StudentQuery = {
  page?: number;
  limit?: number;
  search?: string;
  academicYearId?: number;
  programId?: number;
  departmentId?: number;
  classId?: number;
  classSectionId?: number;
  gender?: Student["gender"];
  status?: Student["status"];
  isActive?: boolean;
};

export function getStudents(filters: StudentQuery = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });
  const suffix = query.size ? `?${query}` : "";
  return apiRequest<ApiListResponse<Student>>(`/students${suffix}`);
}
export function getStudent(id: number) {
  return apiRequest<ApiItemResponse<Student>>(`/students/${id}`);
}
export async function getAllClassStudents(classId: number, classSectionId?: number) {
  const students: Student[] = [];
  const seen = new Set<number>();
  for (let page = 1; ; page++) {
    const response = await getStudents({ classId, classSectionId, page, limit: 100 });
    if (!response.data.length) break;
    const fresh = response.data.filter((student) => !seen.has(student.id));
    if (!fresh.length) throw new Error("Unable to load the next student page. Please try again.");
    fresh.forEach((student) => seen.add(student.id));
    students.push(...fresh);
    if (response.totalPages != null && page >= response.totalPages) break;
    if (response.total != null && students.length >= response.total) break;
  }
  return students;
}
export function getStudentsByClass(classId: number, classSectionId?: number) {
  const query = classSectionId ? `?classSectionId=${classSectionId}` : "";
  return apiRequest<ApiListResponse<Student>>(`/students/class/${classId}${query}`);
}
export function createStudent(values: StudentFormValues) {
  return apiRequest<ApiItemResponse<Student> & { message: string }>("/students", {
    method: "POST",
    body: buildStudentFormData(values),
  });
}
export function updateStudent({ id, values }: { id: number; values: StudentFormValues }) {
  return apiRequest<ApiItemResponse<Student> & { message: string }>(`/students/${id}`, {
    method: "PUT",
    body: buildStudentFormData(values),
  });
}
export function deleteStudent(id: number) {
  return apiRequest<{ message: string }>(`/students/${id}`, { method: "DELETE" });
}
function nextAdmissionNumbers(existing: string[], count: number) {
  const latest = existing.reduce(
    (best, value) => {
      const match = value.match(/^(.*?)(\d+)$/);
      const number = match ? Number(match[2]) : -1;
      return number > best.number
        ? { number, prefix: match?.[1] ?? "HTI-", width: match?.[2].length ?? 4 }
        : best;
    },
    { number: 0, prefix: "HTI-", width: 4 },
  );
  return Array.from(
    { length: count },
    (_, index) =>
      `${latest.prefix}${String(latest.number + index + 1).padStart(latest.width, "0")}`,
  );
}

function normalizeHeaderKey(header: string) {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/\s+/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
}

async function readBulkRows(file: File) {
  const rows = await readStudentSpreadsheet(file);
  const [headers, ...values] = rows;
  const normalizedHeaders = (headers ?? []).map((header) => normalizeHeaderKey(header));
  if (!normalizedHeaders.some((header) => header === "fullname")) {
    throw new Error("The spreadsheet is missing the fullName column. Keep the header row from the downloaded student template.");
  }
  return values
    .map((row) => {
      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        const key = normalizeHeaderKey(header);
        record[key] = row[index] ?? "";
        if (key === "fullname") record.fullName = row[index] ?? "";
        if (key === "dateofbirth") record.dateOfBirth = row[index] ?? "";
        if (key === "classsection") record.classSection = row[index] ?? "";
        if (key === "isactive") record.isActive = row[index] ?? "";
        if (key === "parentname") record.parentName = row[index] ?? "";
        if (key === "parentphone") record.parentPhone = row[index] ?? "";
        if (key === "parentrelationship") record.parentRelationship = row[index] ?? "";
      });
      return record;
    })
    .filter((row) => row.fullName?.trim());
}

export async function bulkUploadStudents(
  file: File,
  context: {
    academicYearId: number;
    programId: number;
    departmentId: number;
    classId: number;
    classSections?: Array<{ id: number; name: string }>;
    className?: string;
  },
) {
  const rows = await readBulkRows(file);
  if (!rows.length) throw new Error("Add at least one student name to the template");
  const current = await getStudents();
  // Fetch immediately before building the payload so numbers are based on the
  // latest admissions currently stored by the API, not cached page data.
  const generatedAdmissionNumbers = nextAdmissionNumbers(
    current.data.map((student) => student.admissionNo),
    rows.length,
  );
  const existingAdmissionNumbers = new Set(
    current.data.map((student) => student.admissionNo.trim().toLowerCase()),
  );
  const uploadedAdmissionNumbers = new Set<string>();
  const { classSections = [], className = "", ...enrollmentContext } = context;
  const knownSections = new Map(classSections.map((section) => [section.id, section]));
  current.data.forEach((student) => {
    if (
      idOf(student.classId) === enrollmentContext.classId &&
      student.classSectionId != null &&
      typeof student.classSectionId !== "number"
    ) {
      knownSections.set(student.classSectionId.id, {
        id: student.classSectionId.id,
        name: student.classSectionId.name,
      });
    }
  });
  const availableSections = Array.from(knownSections.values());
  const students = rows.map((row, index) => {
    const admissionNo = generatedAdmissionNumbers[index];
    const normalizedAdmissionNo = admissionNo.toLowerCase();
    if (existingAdmissionNumbers.has(normalizedAdmissionNo)) {
      throw new Error(`Admission number ${admissionNo} already exists`);
    }
    if (uploadedAdmissionNumbers.has(normalizedAdmissionNo)) {
      throw new Error(`Admission number ${admissionNo} is repeated in the upload`);
    }
    uploadedAdmissionNumbers.add(normalizedAdmissionNo);
    const normalizedGender = row.gender?.trim().toLowerCase();
    const gender =
      normalizedGender === "female" ? "Female" : normalizedGender === "male" ? "Male" : null;
    if (!gender) throw new Error(`Gender must be Male or Female for ${row.fullName}`);
    const statuses = ["Active", "Graduated", "Dropped", "Transferred", "Suspended"] as const;
    const status = statuses.find(
      (value) => value.toLowerCase() === row.status?.trim().toLowerCase(),
    );
    if (row.status?.trim() && !status) {
      throw new Error(
        `Status must be Active, Graduated, Dropped, Transferred, or Suspended for ${row.fullName}`,
      );
    }
    const activeValue = row.isActive?.trim().toLowerCase();
    if (activeValue && !["true", "false", "yes", "no", "1", "0"].includes(activeValue)) {
      throw new Error(`isActive must be true or false for ${row.fullName}`);
    }
    const sectionName = row.classSection?.trim();
    const normalizedSectionName = normalizeSectionName(sectionName ?? "", className);
    const classSection = sectionName
      ? availableSections.find(
          (section) => normalizeSectionName(section.name, className) === normalizedSectionName,
        )
      : undefined;
    if (sectionName && !classSection) {
      throw new Error(
        `Class section "${sectionName}" does not belong to the selected class (${row.fullName})`,
      );
    }
    return {
      admissionNo,
      fullName: row.fullName.trim(),
      gender,
      dateOfBirth: row.dateOfBirth?.trim() || null,
      phone: row.phone?.trim() || null,
      address: row.address?.trim() || null,
      parentName: row.parentName?.trim() || "Not provided",
      parentPhone: row.parentPhone?.trim() || "Not provided",
      parentRelationship: row.parentRelationship?.trim() || "Guardian",
      ...enrollmentContext,
      ...(classSection ? { classSectionId: classSection.id } : {}),
      status: status ?? "Active",
      isActive: activeValue ? ["true", "yes", "1"].includes(activeValue) : true,
    };
  });
  return apiRequest<{ message: string; count?: number }>("/students/bulk-upload", {
    method: "POST",
    body: JSON.stringify({ students }),
  });
}

function normalizeSectionName(value: string, className: string) {
  let normalized = value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  const normalizedClass = className
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  if (normalizedClass && normalized.startsWith(`${normalizedClass} `)) {
    normalized = normalized.slice(normalizedClass.length).trim();
  }
  return normalized.replace(/^section\s+/, "");
}
