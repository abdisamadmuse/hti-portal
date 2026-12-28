export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
  message?: string;
}
export interface StandardApiError {
  message: string;
  status?: number;
  errors?: unknown;
  details?: unknown;
}
interface Entity {
  id: number;
  _id?: number;
  createdAt?: string;
  updatedAt?: string;
}
export interface Exam extends Entity {
  publishedClassIds?: number[];
  name: string;
  examType: ExamType;
  academicYearId: number | { id: number; name: string };
  termId: number | { id: number; name: string };
  startDate: string;
  endDate: string;
  status: ExamStatus;
  resultsPublished: boolean;
  createdBy?: number | { id: number; fullName: string; email?: string };
  createdAt: string;
  updatedAt: string;
}
export type ExamType = "ContinuousAssessment" | "Midterm" | "Final" | "Supplementary" | "Other";
export type ExamStatus = "Draft" | "Open" | "Published" | "Closed";
export interface ExamInput {
  name: string;
  examType: ExamType;
  academicYearId: number;
  termId: number;
  startDate: string | null;
  endDate: string | null;
}
export interface ExamFilters {
  academicYearId?: string;
  termId?: string;
  examType?: ExamType;
  status?: ExamStatus;
}
export interface ExamSubject extends Entity {
  examId: number | Exam;
  subjectId:
    | number
    | {
        id: number;
        name: string;
        code: string;
        subjectType: "General" | "Core";
        hasTheory: boolean;
        hasPractical: boolean;
        hasMonthlyAssessment?: boolean;
        monthlyAssessmentMaxMarks?: number | null;
      };
  classId:
    | number
    | {
        id: number;
        name: string;
        shift?: string | null;
        departmentId?: number | { id: number; name: string };
        programId?: number | { id: number; name: string };
      };
  departmentId: number | { id: number; name: string };
  hasTheory: boolean;
  hasPractical: boolean;
  hasMonthlyAssessment?: boolean;
  monthlyAssessmentMaxMarks?: number | null;
  theoryMaxMarks?: number | null;
  practicalMaxMarks?: number | null;
  totalMaxMarks: number;
  passMark: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface ExamSubjectInput {
  classId: number;
  subjectId: number;
  hasTheory?: boolean;
  hasPractical?: boolean;
  theoryMaxMarks?: number;
  practicalMaxMarks?: number;
  hasMonthlyAssessment?: boolean;
  monthlyAssessmentMaxMarks?: number;
  passMark: number;
  isActive: boolean;
}
export type ExamSubjectUpdate = Partial<Omit<ExamSubjectInput, "classId" | "subjectId">>;
export type MarkStatus = "Present" | "Absent" | "Exempted";
export type ResultStatus = "Pass" | "Fail" | "Absent" | "Exempted" | "Missing";
export interface StudentMark extends Entity {
  subjectId?: number;
  subject?: { id: number; name: string };
  examSubjectId?: number;
  studentId: number | { id: number; fullName: string; admissionNo?: string };
  theoryMark?: number | null;
  practicalMark?: number | null;
  monthlyAssessmentMark?: number | null;
  totalMark?: number | null;
  percentage?: number | null;
  grade?: string;
  markStatus?: MarkStatus;
  resultStatus?: ResultStatus;
  remarks?: string;
  entryMethod?: "Manual" | "Excel";
  sourceFilename?: string | null;
  enteredBy?: number | { id: number; fullName: string };
  lastEditedBy?: number | { id: number; fullName: string };
  updatedAt?: string;
}
export interface MarkEditHistory extends Entity {
  studentMarkId?: number;
  oldTheoryMark?: number | null;
  newTheoryMark?: number | null;
  oldPracticalMark?: number | null;
  newPracticalMark?: number | null;
  oldMonthlyAssessmentMark?: number | null;
  newMonthlyAssessmentMark?: number | null;
  oldTotalMark?: number | null;
  newTotalMark?: number | null;
  reason?: string;
  editedAt?: string;
  editor?: { id: number; fullName: string; role: string };
}
export interface ManualEntryStudent {
  id: number;
  _id?: number;
  admissionNo: string;
  fullName: string;
  mark?: StudentMark | null;
}
export interface ManualEntrySheet {
  exam: Exam;
  class: { id: number; name: string };
  subject: { id: number; name: string; code?: string };
  configuration: ExamSubject;
  count: number;
  students: ManualEntryStudent[];
}
export interface ManualMarkInput {
  reason?: string;
  studentId: number;
  theoryMark?: number | null;
  practicalMark?: number | null;
  monthlyAssessmentMark?: number | null;
  markStatus: MarkStatus;
  remarks?: string;
}
export interface ManualMarkSavePayload {
  examId: number;
  classId: number;
  subjectId: number;
  marks: ManualMarkInput[];
}
export interface ManualMarkSaveSummary {
  message: string;
  summary: { total: number; created: number; updated: number; unchanged: number };
}
export interface EditableMarkCell {
  studentId: number;
  examSubjectId: number;
  hasExistingMark?: boolean;
  remarks?: string;
  theory: string;
  practical: string;
  monthly: string;
  markStatus: MarkStatus;
  original: string;
  error?: string;
}
export interface AllSubjectManualSaveResult {
  completed: number;
  failed: Array<{ examSubjectId: number; message: string }>;
}
export type LegacyNgStatus = "Missing" | "Absent";
export interface LegacySubjectMapping {
  excelHeading: string;
  examSubjectId: number | null;
  suggestedExamSubjectId?: number | null;
}
export interface LegacyStudentPreviewRow {
  row: number;
  studentName: string;
  resultReference?: string | null;
  suggestedLegacyStudentKey?: string | null;
  possibleMatches?: Array<{
    legacyStudentKey: string;
    studentName: string;
    similarity: number;
  }>;
  admissionNo?: string;
  matchedStudent?: { id: number; admissionNo: string; fullName: string } | null;
  nameMismatch?: boolean;
  duplicate?: boolean;
  errors?: string[];
}
export interface LegacyImportPreview {
  importToken: string;
  worksheet: string;
  headerRow: number;
  detectedSubjects: LegacySubjectMapping[];
  students: LegacyStudentPreviewRow[];
  errors?: Array<{ row?: number; message: string }>;
  summary: {
    matchedStudents: number;
    unmatchedStudents: number;
    mappedSubjects: number;
    unmappedSubjects: number;
    numericMarks: number;
    ngValues: number;
    existingMarks: number;
    duplicateRows: number;
    invalidMarks: number;
  };
}
export interface LegacyImportResult {
  batchId: number;
  status: "Draft" | "Validated" | "Published";
  message: string;
  studentsProcessed: number;
  marksCreated: number;
  marksUpdated: number;
  missingEntries: number;
  absentEntries: number;
  skippedEntries: number;
  failedEntries: number;
  errors?: Array<{ row?: number; message: string }>;
}
export interface LegacyBatchPublicationResult {
  batchId: number;
  status: "Published";
  publishedAt: string;
  message: string;
}
export interface MarkFilters {
  examId?: number;
  classId?: number;
  subjectId?: number;
  studentId?: number;
  resultStatus?: ResultStatus;
}
export interface MarkHistoryResponse {
  mark: StudentMark;
  count: number;
  data: MarkEditHistory[];
}
export interface GradingScale extends Entity {
  name: string;
  programId: number | { id: number; name: string };
  minimumPercentage: number;
  maximumPercentage: number;
  grade: string;
  remark: string;
  gradePoint: number | null;
  isPass: boolean;
  isActive: boolean;
}
export interface GradingScaleInput {
  name: string;
  programId: number;
  minimumPercentage: number;
  maximumPercentage: number;
  grade: string;
  remark: string;
  gradePoint: number | null;
  isPass: boolean;
  isActive: boolean;
}
export interface GradingCoverage {
  complete: boolean;
  gaps: Array<{ from: number; to: number }>;
  overlaps: Array<{ from: number; to: number }>;
}
export type OverallResultStatus = "Pass" | "Fail" | "Incomplete";
export interface ResultCalculationPayload {
  examId: number;
  classId: number;
}
export interface ResultCalculationSummary {
  students: number;
  passed: number;
  failed: number;
  incomplete: number;
}
export interface ResultCalculationResponse {
  message: string;
  exam: Exam;
  class: { id: number; name: string };
  summary: ResultCalculationSummary;
  data: ResultSummary[];
}
export interface ResultSummary {
  totalMarksObtained?: number;
  totalMaximumMarks?: number;
  grade?: string;
  id?: number;
  studentId: number | { id: number; fullName: string; admissionNo?: string; gender?: string };
  student?: { id: number; fullName: string; admissionNo?: string; gender?: string };
  Student?: { id: number; fullName: string; admissionNo?: string; gender?: string };
  studentName?: string;
  admissionNo?: string;
  examId: number | Exam;
  classId?: number | { id: number; name: string };
  totalObtained?: number;
  totalMaximum?: number;
  averagePercentage?: number;
  overallGrade?: string;
  subjectsTaken?: number;
  subjectsPassed?: number;
  subjectsFailed?: number;
  exemptedSubjects?: number;
  missingSubjects?: number;
  overallStatus: OverallResultStatus;
  classPosition?: number | null;
  calculatedAt?: string;
  marks?: StudentMark[];
}
export interface ClassResultResponse {
  exam?: Exam;
  class?: { id: number; name: string };
  summary?: ResultCalculationSummary;
  count?: number;
  data: ResultSummary[];
}
export interface StudentResultResponse {
  student?: { id: number; fullName: string; admissionNo?: string };
  data?: ResultSummary[];
  result?: ResultSummary;
  subjects?: StudentMark[];
}
type Ref = number | { id: number; name: string };
export type PromotionDecision = "Promoted" | "Repeated" | "Graduated" | "Held";
export interface PromotionRule extends Entity {
  sourceAcademicYearId: Ref;
  destinationAcademicYearId: Ref;
  fromClassId: Ref;
  toClassId?: Ref | null;
  repeatClassId: Ref;
  programId?: Ref;
  departmentId?: Ref;
  minimumAverage: number;
  maximumFailedSubjects: number;
  isFinalClass: boolean;
  isActive: boolean;
}
export interface PromotionRuleInput {
  sourceAcademicYearId: number;
  destinationAcademicYearId: number;
  fromClassId: number;
  toClassId?: number;
  repeatClassId: number;
  minimumAverage: number;
  maximumFailedSubjects: number;
  isFinalClass: boolean;
  isActive: boolean;
}
export interface PromotionPreviewSummary {
  total: number;
  promoted: number;
  repeated: number;
  graduated: number;
  held: number;
  alreadyProcessed: number;
}
export interface PromotionPreviewRow {
  student: { id: number; fullName: string; admissionNo?: string; classId?: Ref };
  resultSummaryId: number;
  averagePercentage: number;
  failedSubjects: number;
  overallStatus: string;
  recommendation: PromotionDecision;
  recommendationReason: string;
  alreadyProcessed?: StudentPromotion | null;
}
export interface PromotionPreview {
  exam: Exam;
  rule: PromotionRule;
  summary: PromotionPreviewSummary;
  data: PromotionPreviewRow[];
}
export interface PromotionOverride {
  studentId: number;
  decision: PromotionDecision;
  reason: string;
}
export interface PromotionProcessPayload {
  examId: number;
  ruleId: number;
  decisions?: PromotionOverride[];
}
export interface PromotionProcessSummary {
  total: number;
  promoted: number;
  repeated: number;
  graduated: number;
  held: number;
}
export interface PromotionProcessResponse {
  message: string;
  summary: PromotionProcessSummary;
}
export interface PromotionProcessingError {
  studentId?: number;
  admissionNo?: string;
  message: string;
}
export interface PromotionCorrection {
  oldDecision: PromotionDecision;
  newDecision: PromotionDecision;
  oldToClassId?: Ref | null;
  newToClassId?: Ref | null;
  reason: string;
  correctedBy: number | { id: number; fullName?: string; name?: string };
  correctedAt: string;
}
export interface StudentPromotion extends Entity {
  studentId: number | { id: number; fullName: string; admissionNo?: string };
  examId: number | Exam;
  ruleId?: number | PromotionRule;
  fromAcademicYearId: Ref;
  toAcademicYearId?: Ref | null;
  fromClassId: Ref;
  toClassId?: Ref | null;
  averagePercentage?: number;
  failedSubjects?: number;
  decision: PromotionDecision;
  reason?: string;
  processedBy?: number | { id: number; fullName?: string };
  processedAt?: string;
  corrections?: PromotionCorrection[];
}
export interface PromotionHistoryFilters {
  studentId?: number;
  examId?: number;
  fromAcademicYearId?: number;
  toAcademicYearId?: number;
  fromClassId?: number;
  decision?: PromotionDecision;
}

export interface PublicationError {
  subjectId?: number;
  classId?: number;
  className?: string;
  studentId?: number;
  admissionNo?: string;
  message: string;
}
export interface PublicationResponse {
  message: string;
  data?: Exam;
  exam?: Exam;
}
export interface SubjectAnalysis {
  exam?: { id: number; name: string };
  class?: { id: number; name: string };
  subject?: { id: number; name: string; code?: string };
  registeredStudents: number;
  markedStudents: number;
  missingMarks: number;
  passed: number;
  failed: number;
  absent: number;
  exempted: number;
  passPercentage: number;
  highestMark?: number | null;
  lowestMark?: number | null;
  averageMark?: number | null;
}
export interface DepartmentClassAnalysis {
  classId: number;
  className?: string;
  studentCount: number;
  passed: number;
  failed: number;
  incomplete: number;
  averagePercentage?: number | null;
}
export interface DepartmentAnalysis {
  exam?: { id: number; name: string };
  department?: { id: number; name: string };
  numberOfClasses?: number;
  resultRecords?: number;
  passed: number;
  failed: number;
  incomplete: number;
  classes: DepartmentClassAnalysis[];
}
export interface ReportDownloadResult {
  filename: string;
  contentType: string;
}
export interface BlobApiError {
  message: string;
  status: number;
  errors?: unknown;
}

export type ExcelImportAction = "Create" | "Update" | "Unchanged";
export interface ExcelImportSummary {
  totalRows: number;
  validRows: number;
  create: number;
  update: number;
  unchanged: number;
  errors: number;
}
export interface ExcelImportRow {
  row: number;
  studentId?: number;
  admissionNo?: string;
  studentName?: string;
  theoryMark?: number | null;
  practicalMark?: number | null;
  monthlyAssessmentMark?: number | null;
  totalMark?: number | null;
  percentage?: number | null;
  resultStatus?: string;
  remarks?: string;
  action: ExcelImportAction;
}
export interface ExcelImportError {
  row: number | null;
  studentId?: number;
  admissionNo?: string;
  message: string;
}
export interface ExcelImportPreview {
  valid: boolean;
  exam?: { id: number; name: string };
  configuration?: {
    classId: number;
    className?: string;
    subjectId: number;
    subjectName?: string;
    theoryMaxMarks?: number | null;
    practicalMaxMarks?: number | null;
    hasMonthlyAssessment?: boolean;
    monthlyAssessmentMaxMarks?: number | null;
    totalMaxMarks: number;
    passMark: number;
  };
  summary: ExcelImportSummary;
  rows: ExcelImportRow[];
  errors: ExcelImportError[];
  message?: string;
}
export interface ExcelImportResult {
  message: string;
  summary: { totalRows: number; created: number; updated: number; unchanged: number };
}

export type ImportMode = "single-subject" | "all-subjects" | "legacy";
export interface AnnualMarksTemplateRequest {
  academicYearId: string | number;
  classId: string | number;
  classSectionId?: string | number;
  term1ExamId?: string | number;
  term2ExamId?: string | number;
}
export interface AnnualMarksImportError extends ClassMarksImportError {
  term?: string | number;
  sheet?: string;
  subjectName?: string;
  rowNumber?: number;
}
export interface AnnualMarksTerm extends Partial<
  Omit<ClassMarksImportSummary, "errors" | "subjects">
> {
  term?: string | { id?: number; name: string };
  termName?: string;
  sheetName?: string;
  valid?: boolean;
  exam?: { id: number; name: string; status?: ExamStatus; resultsPublished?: boolean };
  examId?: number;
  examName?: string;
  class?: { id: number; name: string };
  subjects?: ClassMarksSubjectConfiguration[] | number;
  summary?: Partial<ClassMarksImportSummary>;
  rows?: ClassMarksPreviewRow[];
  errors?: AnnualMarksImportError[];
}
export type AnnualMarksTerms = AnnualMarksTerm[] | Record<string, AnnualMarksTerm>;
export interface AnnualMarksImportPreview {
  valid: boolean;
  terms: AnnualMarksTerms;
  errors?: AnnualMarksImportError[];
  message?: string;
}
export interface AnnualMarksImportResult {
  message: string;
  summary: { terms: AnnualMarksTerms };
}
export interface ClassMarksTemplateRequest {
  examId: string | number;
  classId: string | number;
}
export interface ClassMarksImportSummary {
  students: number;
  subjects: number;
  totalMarkCells: number;
  create?: number;
  update?: number;
  created?: number;
  updated?: number;
  unchanged: number;
  errors: number;
}
export interface ClassMarksSubjectConfiguration {
  examSubjectId: number;
  subjectId: number;
  code: string;
  name: string;
  hasTheory: boolean;
  hasPractical: boolean;
  hasMonthlyAssessment?: boolean;
  monthlyAssessmentMaxMarks?: number | null;
  theoryMaxMarks?: number | null;
  practicalMaxMarks?: number | null;
  totalMaxMarks: number;
  passMark: number;
}
export interface ClassMarksPreviewRow {
  rowNumber?: number;
  studentId?: number;
  admissionNo?: string;
  studentName?: string;
  examSubjectId?: number;
  subjectId?: number;
  subjectCode?: string;
  subjectName?: string;
  theoryMark?: number | null;
  practicalMark?: number | null;
  monthlyAssessmentMark?: number | null;
  totalMark?: number | null;
  percentage?: number | null;
  resultStatus?: string;
  remarks?: string;
  action: ExcelImportAction;
}
export interface ClassMarksImportError {
  row?: number | null;
  column?: string | null;
  studentId?: number;
  admissionNo?: string;
  studentName?: string;
  subjectId?: number;
  subjectCode?: string;
  subject?: string;
  message: string;
}
export interface ClassMarksImportPreview {
  valid: boolean;
  exam?: { id: number; name: string };
  class?: { id: number; name: string };
  subjects: ClassMarksSubjectConfiguration[];
  summary: ClassMarksImportSummary;
  rows: ClassMarksPreviewRow[];
  errors: ClassMarksImportError[];
  message?: string;
}
export interface ClassMarksImportResult {
  message?: string;
  summary: {
    students: number;
    subjects: number;
    totalMarkCells: number;
    created: number;
    updated: number;
    unchanged: number;
  };
}
