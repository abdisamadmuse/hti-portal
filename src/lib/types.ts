export interface ApiListResponse<T> {
  count: number;
  data: T[];
  message?: string;
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface ApiItemResponse<T> {
  data: T;
  message?: string;
}

export interface Department {
  _id: number;
  id: number;
  name: string;
  code: string;
  description?: string;
  defaultPassMark: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  teacherId?: number | { id: number } | null;
  teacher?: { id: number } | null;
  id: number;
  _id: number;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  departmentId: number | Department | null;
  departmentIds: Array<number | Department>;
  attendanceShift: "Morning" | "Afternoon" | "All";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  department?: Department | null;
}

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role:
    | "SuperAdmin"
    | "Director"
    | "DeputyDirector"
    | "HeadDepartment"
    | "StudentAffairs"
    | "AttendanceTaker"
    | "Teacher"
    | "ExamManager";
  departmentId: number | null;
  departmentIds: number[];
  attendanceShift: "Morning" | "Afternoon" | "All";
  teacherId?: number | null;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: AuthUser;
}

export interface AcademicYear {
  id: number;
  _id: number;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
}

export interface AcademicYearInput {
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  status?: "ACTIVE" | "INACTIVE";
}

export interface Term {
  id: number;
  _id: number;
  name: "Term 1" | "Term 2";
  academicYearId: number | AcademicYear;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TermInput {
  name: "Term 1" | "Term 2";
  academicYearId: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export type ProgramName = "Secondary" | "Vocational";
export type DurationType = "Years" | "Months";

export interface Program {
  id: number;
  _id: number;
  name: ProgramName;
  duration: number;
  durationType: DurationType;
  description?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProgramInput {
  name: ProgramName;
  duration: number;
  durationType: DurationType;
  description?: string;
  isActive: boolean;
}

export type ClassShift = "Morning" | "Afternoon";

export interface SchoolClass {
  id: number;
  _id: number;
  name: string;
  programId: number | Program;
  departmentId: number | Department;
  academicYearId: number | AcademicYear;
  shift: ClassShift | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClassInput {
  name: string;
  programId: number;
  departmentId: number;
  academicYearId: number;
  shift: ClassShift | null;
  isActive: boolean;
}

export interface ClassSection {
  id: number;
  _id?: number;
  classId: number | SchoolClass;
  name: string;
  capacity?: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClassSectionInput {
  classId: number;
  name: string;
  capacity?: number | null;
  isActive: boolean;
}

export type StudentGender = "Male" | "Female";
export type StudentStatus = "Active" | "Graduated" | "Dropped" | "Transferred" | "Suspended";
export type ParentRelationship = string;

export interface Student {
  id: number;
  _id: number;
  admissionNo: string;
  fullName: string;
  gender: StudentGender;
  dateOfBirth?: string | null;
  phone?: string | null;
  address?: string | null;
  parentName: string;
  parentPhone: string;
  parentRelationship: ParentRelationship;
  academicYearId: number | AcademicYear;
  programId: number | Program;
  departmentId: number | Department;
  classId: number | SchoolClass;
  classSectionId?: number | ClassSection | null;
  photoUrl?: string | null;
  notaryDocumentUrl?: string | null;
  certificateDocumentUrl?: string | null;
  status: StudentStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentFormValues {
  admissionNo: string;
  fullName: string;
  gender: StudentGender;
  dateOfBirth: string;
  phone?: string;
  address: string;
  parentName: string;
  parentPhone: string;
  parentRelationship: ParentRelationship;
  academicYearId: string;
  programId: string;
  departmentId: string;
  classId: string;
  classSectionId: string;
  status: StudentStatus;
  isActive: boolean;
  photo: File | null;
  notaryDocument: File | null;
  certificateDocument: File | null;
}

export type AttendanceStatus = "Present" | "Absent" | "Late" | "Permission" | "Free";
export type AttendanceSession = "BeforeBreak" | "AfterBreak";

export interface Attendance {
  id: number;
  _id: number;
  studentId: number | Student;
  academicYearId: number | AcademicYear;
  termId: number | Term | null;
  classId: number | SchoolClass;
  departmentId: number | Department;
  subjectId?: number | Subject | null;
  attendanceDate: string;
  attendanceSession: AttendanceSession;
  status: AttendanceStatus;
  remarks: string;
  takenBy: number | AuthUser | null;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceInput {
  studentId: number;
  academicYearId: number;
  termId: number | null;
  classId: number;
  departmentId: number;
  attendanceDate: string;
  attendanceSession: AttendanceSession;
  status: AttendanceStatus;
  remarks?: string;
  takenBy: number | null;
}

export type SubjectType = "General" | "Core";

export interface Subject {
  theoryMaxMarks?: number | null;
  practicalMaxMarks?: number | null;
  hasMonthlyAssessment?: boolean;
  monthlyAssessmentMaxMarks?: number | null;
  passMark?: number | null;
  id: number;
  _id: number;
  name: string;
  code: string;
  subjectType: SubjectType;
  departmentId: number | Department | null;
  hasTheory: boolean;
  hasPractical: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectInput {
  theoryMaxMarks?: number | null;
  practicalMaxMarks?: number | null;
  hasMonthlyAssessment?: boolean;
  monthlyAssessmentMaxMarks?: number | null;
  passMark?: number | null;
  name: string;
  code: string;
  subjectType: SubjectType;
  departmentId: number | null;
  hasTheory: boolean;
  hasPractical: boolean;
  isActive: boolean;
}

export type TeacherType = "General" | "Core";
export type TeacherGender = "Male" | "Female";

export interface Teacher {
  userId?: number | null;
  department?: Department | null;
  id: number;
  _id: number;
  fullName: string;
  gender: TeacherGender;
  phone: string;
  email: string;
  address: string;
  qualification: string;
  teacherType: TeacherType;
  departmentId: number | Department | null;
  academicYearId: number | AcademicYear;
  hireDate: string;
  photoUrl?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherInput {
  fullName: string;
  gender: TeacherGender;
  phone: string;
  email: string;
  address: string;
  qualification: string;
  teacherType: TeacherType;
  departmentId: number | null;
  academicYearId: number;
  hireDate: string;
  photoUrl: string;
  isActive: boolean;
}

export interface TeacherAssignment {
  id: number;
  _id: number;
  teacherId: number | Teacher;
  subjectId: number | Subject;
  classId: number | SchoolClass;
  departmentId: number | Department;
  academicYearId: number | AcademicYear;
  termId: number | Term | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherAssignmentInput {
  teacherId: number;
  subjectId: number;
  classId: number;
  departmentId: number;
  academicYearId: number;
  termId: number | null;
  isActive: boolean;
}

export type DisciplineSeverity = "Low" | "Medium" | "High" | "Critical";
export type DisciplineStatus = "Open" | "Resolved";

export interface DisciplineRecord {
  id: number;
  _id?: number;
  studentId: number | Student;
  incidentDate: string;
  category: string;
  description: string;
  severity: DisciplineSeverity;
  status: DisciplineStatus;
  actionTaken?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DisciplineInput {
  studentId: number;
  incidentDate: string;
  category: string;
  description: string;
  severity: DisciplineSeverity;
  actionTaken?: string;
  notes?: string;
}
