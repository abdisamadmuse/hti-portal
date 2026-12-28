# Temporary legacy results backend contract

The frontend legacy workbook workflow is intentionally isolated from `exam_marks`. It expects a
separate backend module rooted at `/api/legacy-results`.

## Minimum tables

```sql
create table legacy_result_batches (
  id bigserial primary key,
  academic_year_id bigint not null,
  term_id bigint not null,
  exam_id bigint not null,
  department_id bigint not null,
  class_id bigint not null,
  class_section_id bigint null,
  source_filename text not null,
  worksheet_name text not null,
  ng_status varchar(20) not null,
  status varchar(20) not null default 'Draft',
  created_by bigint not null,
  published_by bigint null,
  published_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table legacy_result_subjects (
  id bigserial primary key,
  batch_id bigint not null references legacy_result_batches(id) on delete cascade,
  excel_heading text not null,
  exam_subject_id bigint not null,
  display_order integer not null,
  unique (batch_id, excel_heading),
  unique (batch_id, exam_subject_id)
);

create table legacy_result_students (
  id bigserial primary key,
  batch_id bigint not null references legacy_result_batches(id) on delete cascade,
  student_id bigint not null,
  original_student_name text not null,
  imported_total decimal(10,2) null,
  imported_result varchar(30) null,
  unique (batch_id, student_id)
);

create table legacy_result_marks (
  id bigserial primary key,
  legacy_result_student_id bigint not null references legacy_result_students(id) on delete cascade,
  legacy_result_subject_id bigint not null references legacy_result_subjects(id) on delete cascade,
  mark decimal(10,2) null,
  mark_status varchar(20) not null default 'Present',
  raw_value text null,
  unique (legacy_result_student_id, legacy_result_subject_id)
);
```

Add foreign keys to the project's existing academic year, term, exam, department, class, section,
student, exam-subject, and user tables using their actual table names.

## Endpoints used by the frontend

### `POST /api/legacy-results/import/preview`

Multipart fields: `file`, `academicYearId`, `termId`, `examId`, `departmentId`, `classId`, optional
`classSectionId`, and `ngStatus`. Parse the workbook into short-lived server storage and return the
existing `LegacyImportPreview` shape with a signed, expiring `importToken`. Do not write result rows
during preview.

The parser must dynamically detect subject headings between the student identity columns and the
legacy Total/Pass columns. Subject mapping is per batch, so different classes may have different
subjects and order.

### `POST /api/legacy-results/import/commit`

Accept `importToken`, `subjectMappings`, `ngStatus`, and `updateExisting`. Revalidate the token,
student ownership, class/section, marks, duplicate mappings, and maximum marks in one transaction.
Create an isolated Draft/Validated batch and return `LegacyImportResult`, including `batchId` and
`status`. Never insert or update permanent `exam_marks` from this endpoint.

### `POST /api/legacy-results/batches/{batchId}/publish`

Restricted to SuperAdmin and ExamManager. Reject batches containing unmatched students, unmapped
subjects, invalid marks, duplicates, or failed rows. Atomically set `status = 'Published'`,
`published_by`, and `published_at`. Enforce only one published batch per academic year, term, class,
and optional section, or explicitly archive the older batch in the same transaction.

### Public result lookup

Provide a read-only endpoint such as:

`GET /api/legacy-results/public?admissionNo=...&academicYearId=...&termId=...`

Return only Published batches and only the fields allowed on the student result page. Apply rate
limiting and require an additional student verification value if the existing result portal does.

## Publication safety

- Preserve the original value for `NG`; interpret it using the batch's `ng_status`.
- Keep imported legacy Total and Pass/Fail for audit and display during the emergency publication.
- Store all subject marks relationally; never add a database column per subject.
- Log upload, mapping, replacement, validation, publication, and unpublication events.
- Never expose Draft or Validated batches through the public endpoint.
