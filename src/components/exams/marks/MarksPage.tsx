import { classPublished } from "@/lib/exam-publication";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useIsFetching } from "@tanstack/react-query";
import {
  ChevronsUpDown,
  RefreshCw,
  FileSpreadsheet,
  ClipboardPenLine,
  BookOpen,
  UsersRound,
  CalendarDays,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
} from "@/components/ui/command";
import { useStudentYear } from "@/components/students/StudentYearContext";
import { getAcademicYears } from "@/lib/academic-years-api";
import { getTerms } from "@/lib/terms-api";
import { getClasses } from "@/lib/classes-api";
import { getClassSections } from "@/lib/class-sections-api";
import { apiRequest } from "@/lib/api";
import type { Department, ApiListResponse } from "@/lib/types";
import { getExams } from "@/services/examService";
import { getExamSubjects } from "@/services/examSubjectService";
import { id, rows, label, options } from "@/lib/exam-api";
import { classLabel, display } from "@/lib/exam-configuration";
import {
  canDownloadTemplate,
  canEnter,
  classAssignments,
  components,
  type Selection,
  type Mode,
} from "@/lib/marks-entry";
import { ExamHeading, Notice, Status } from "../shared";
import { EntrySheet } from "./EntrySheet";
import { ImportPanel, TemplateButton } from "./ImportPanel";

function Picker({
  title,
  value,
  items,
  change,
  placeholder = "Select",
}: {
  title: string;
  value?: number;
  items: Record<string, string>;
  change: (value?: number) => void;
  placeholder?: string;
}) {
  const [open, set] = useState(false);
  return (
    <div className="min-w-0 space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{title}</div>
      <Popover open={open} onOpenChange={set}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-label={title}
            aria-expanded={open}
            className="w-full justify-between px-3 text-sm font-normal"
            disabled={!Object.keys(items).length && !value}
          >
            <span className="truncate">{items[value ?? 0] || placeholder}</span>
            <ChevronsUpDown className="size-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 max-w-[90vw] p-0">
          <Command>
            <CommandInput placeholder={"Find " + title.toLowerCase()} />
            <CommandList>
              <CommandEmpty>No matches</CommandEmpty>
              {Object.entries({ "0": placeholder, ...items }).map(([key, text]) => (
                <CommandItem
                  key={key}
                  value={key + " " + text}
                  onSelect={() => {
                    set(false);
                    if (Number(key) !== (value ?? 0)) change(Number(key) || undefined);
                  }}
                >
                  {text}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

const modes: Record<Mode, string> = {
  single: "Single Subject",
  class: "Entire Class",
  annual: "Two-Term Annual",
};
export function MarksPage({
  importing,
  selection: s,
}: {
  importing: boolean;
  selection: Selection;
}) {
  const mode = importing ? (s.mode ?? "single") : "single",
    annual = mode === "annual";
  const navigate = useNavigate();
  const client = useQueryClient();
  const busy = useIsFetching({ queryKey: ["exams"] }) > 0;
  const { yearFilter, setYearFilter } = useStudentYear();
  const years = useQuery({ queryKey: ["exams", "years"], queryFn: getAcademicYears });
  const terms = useQuery({ queryKey: ["exams", "terms"], queryFn: getTerms });
  const exams = useQuery({ queryKey: ["exams", "list", "all"], queryFn: () => getExams() });
  const classes = useQuery({ queryKey: ["exams", "classes"], queryFn: getClasses });
  const deps = useQuery({
    queryKey: ["exams", "departments"],
    queryFn: () => apiRequest<Department[] | ApiListResponse<Department>>("/departments"),
  });
  const all = rows(exams.data);
  const selected = all.find((e) => id(e) === s.examId);
  const year = s.year ?? (id(selected?.academicYearId) || Number(yearFilter) || undefined);
  const term = s.term ?? (id(selected?.termId) || undefined);
  useEffect(() => {
    if (year !== undefined) setYearFilter(year ? String(year) : "all");
  }, [year, setYearFilter]);
  const periods = rows(terms.data).filter((t) => !year || id(t.academicYearId) === year);
  const eligible = all.filter((e) => !year || id(e.academicYearId) === year);
  const byTerm = (name: string) =>
    eligible.filter(
      (e) =>
        canEnter(e) &&
        periods.some((t) => id(t) === id(e.termId) && t.name === name && t.isActive !== false),
    );
  const first = annual ? byTerm("Term 1") : eligible.filter((e) => !term || id(e.termId) === term);
  const second = byTerm("Term 2");
  const exam = first.find((e) => id(e) === s.examId),
    other = annual ? second.find((e) => id(e) === s.second) : undefined;
  const configs = useQuery({
    queryKey: ["exams", "configs", s.examId],
    queryFn: () => getExamSubjects(s.examId!),
    enabled: !!exam,
  });
  const configs2 = useQuery({
    queryKey: ["exams", "configs", s.second],
    queryFn: () => getExamSubjects(s.second!),
    enabled: !!other,
  });
  const active = rows(configs.data).filter((c) => c.isActive);
  const configured = rows(classes.data).filter(
    (c) =>
      id(c.academicYearId) === year &&
      active.some((a) => id(a.classId) === id(c)) &&
      (!annual ||
        (!!other && rows(configs2.data).some((a) => a.isActive && id(a.classId) === id(c)))),
  );
  const available = configured.filter((c) => !s.department || id(c.departmentId) === s.department);
  const target = available.find((c) => id(c) === s.classId);
  const sections = useQuery({
    queryKey: ["exams", "sections", s.classId],
    queryFn: () => getClassSections(s.classId!, true),
    enabled: annual && !!target,
  });
  const section = sections.data?.find((c) => id(c) === s.section);
  const { subjects: assignments, missing } = classAssignments(active, id(target));
  const subject =
    mode === "single" ? assignments.find((a) => id(a.subjectId) === s.subjectId) : undefined;
  const subjectName = (a: (typeof active)[number]) =>
    [label(a.subjectId), typeof a.subjectId === "object" && a.subjectId?.code]
      .filter(Boolean)
      .join(" · ");
  const change = (next: Selection) =>
    void navigate({
      to: importing ? "/exams/import-marks" : "/exams/marks-entry",
      search: { ...next, mode: importing ? (next.mode ?? mode) : undefined },
      replace: true,
    });
  const base = {
    year,
    term: annual ? undefined : term,
    examId: s.examId,
    second: annual ? s.second : undefined,
  };
  const examOptions = (items: typeof all) =>
    options(items.map((e) => ({ ...e, name: e.name + " · " + e.status })));
  const queries = [
    years,
    terms,
    exams,
    classes,
    deps,
    ...(exam ? [configs] : []),
    ...(other ? [configs2] : []),
    ...(annual && target ? [sections] : []),
  ];
  const error = queries.find((q) => q.error)?.error;
  const loading = queries.some((q) => q.isPending);
  const ready =
    !!exam && !!target && (mode === "single" ? !!subject : !annual || (!!section && !!other));
  const lockedClass =
    !!target && (classPublished(exam, id(target)) || (annual && classPublished(other, id(target))));
  const open = !lockedClass && canEnter(exam) && (!annual || canEnter(other));
  const download = !lockedClass && ready && !error && canDownloadTemplate(exam, mode, other);
  const scope = { examId: id(exam), classId: id(target), subjectId: id(subject?.subjectId) };
  const context = {
    ...scope,
    mode,
    academicYearId: year || 0,
    classSectionId: id(section),
    term1ExamId: id(exam),
    term2ExamId: id(other),
  };
  const names = [
    exam?.name,
    other?.name,
    year && label(year, rows(years.data)),
    !annual && term && label(term, periods),
    target && label(target.departmentId, rows(deps.data)),
    target && classLabel(target),
    section?.name,
    subject && subjectName(subject),
  ]
    .filter(Boolean)
    .join(" · ");
  const [saving, setSaving] = useState(false);
  const [saveDisabled, setDisabled] = useState(true);
  return (
    <div className="students-page min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ExamHeading
          icon={importing ? FileSpreadsheet : ClipboardPenLine}
          title={importing ? "Import Marks" : "Marks Entry"}
        >
          {importing
            ? "Download templates, validate Excel files and import examination marks."
            : "Enter, review and manage student examination marks."}
        </ExamHeading>
        <div className="student-page-actions flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy || saving}
            onClick={() => void client.invalidateQueries({ queryKey: ["exams"] })}
          >
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Refresh
          </Button>
          {!importing && (
            <>
              <TemplateButton context={context} disabled={!download || saving} />
              <Button variant="outline" asChild>
                <Link to="/exams/import-marks" search={s}>
                  <FileSpreadsheet />
                  Import Marks
                </Link>
              </Button>
              <Button
                disabled={!ready || !open || saving || saveDisabled}
                form="marks-sheet"
                type="submit"
              >
                Save Changes
              </Button>
            </>
          )}
        </div>
      </div>
      {importing && (
        <div className="student-table-card grid grid-cols-1 gap-1 border bg-card p-1 sm:grid-cols-3">
          {(Object.keys(modes) as Mode[]).map((m) => (
            <Button
              key={m}
              aria-pressed={mode === m}
              variant={mode === m ? "default" : "ghost"}
              className="flex-1"
              disabled={saving}
              onClick={() => {
                if (m !== mode)
                  change(
                    m === "annual"
                      ? { year, mode: m }
                      : {
                          year,
                          term,
                          examId: s.examId,
                          classId: s.classId,
                          department: s.department,
                          mode: m,
                        },
                  );
              }}
            >
              {m === "single" ? <BookOpen /> : m === "class" ? <UsersRound /> : <CalendarDays />}
              {modes[m]}
            </Button>
          ))}
        </div>
      )}
      <fieldset
        disabled={saving}
        className="student-table-card grid min-w-0 grid-cols-2 gap-3 border bg-card p-4 md:grid-cols-3 xl:grid-cols-6"
      >
        <Picker
          title="Academic Year"
          placeholder="All years"
          items={options(rows(years.data))}
          value={year}
          change={(v) => change({ year: v ?? 0 })}
        />
        {!annual && (
          <Picker
            title="Term"
            placeholder="All terms"
            items={options(periods)}
            value={term}
            change={(v) => change({ year, term: v })}
          />
        )}
        <Picker
          title={annual ? "Term 1 Examination" : "Examination"}
          value={id(exam)}
          items={examOptions(first)}
          change={(v) =>
            change({
              examId: v,
              year: id(all.find((e) => id(e) === v)?.academicYearId) || year,
              term: annual ? undefined : term,
            })
          }
        />
        {annual && (
          <Picker
            title="Term 2 Examination"
            items={examOptions(second)}
            value={id(other)}
            change={(second) => change({ ...base, second })}
          />
        )}
        <Picker
          title="Department"
          placeholder="All departments"
          value={s.department}
          items={Object.fromEntries(
            configured.map((c) => [id(c.departmentId), label(c.departmentId, rows(deps.data))]),
          )}
          change={(department) => change({ ...base, department })}
        />
        <Picker
          title="Class"
          items={options(available.map((c) => ({ ...c, name: classLabel(c) })))}
          value={id(target)}
          change={(classId) => change({ ...base, department: s.department, classId })}
        />
        {annual ? (
          <Picker
            title="Class Section"
            items={options(sections.data ?? [])}
            value={s.section}
            change={(section) => change({ ...s, section })}
          />
        ) : (
          mode === "single" && (
            <Picker
              title="Subject"
              items={Object.fromEntries(assignments.map((a) => [id(a.subjectId), subjectName(a)]))}
              value={s.subjectId}
              change={(subjectId) => change({ ...s, subjectId })}
            />
          )
        )}
      </fieldset>
      {mode === "single" && missing > 0 && (
        <Notice error>
          Some assignments have no valid subject. Review this class in Exam Subjects.
        </Notice>
      )}
      {exam && (
        <div className="student-table-card flex flex-wrap items-center gap-2 border bg-gradient-to-r from-emerald-50/60 to-white px-4 py-3 text-sm">
          <Status status={classPublished(exam, id(target)) ? "Published" : exam.status} />
          <strong className="min-w-0 break-words">{names}</strong>
          {subject && (
            <div className="flex w-full flex-wrap gap-2 text-xs text-slate-600 [&>span]:rounded-md [&>span]:border [&>span]:bg-white [&>span]:px-2 [&>span]:py-1">
              {components(subject).map((c) => (
                <span key={c.field}>
                  {c.title} · {c.max}
                </span>
              ))}
              {!subject.hasMonthlyAssessment && <span>Monthly assessment disabled</span>}
              <span>Total maximum · {display(subject.totalMaxMarks)}</span>
              <span>Pass mark · {display(subject.passMark)}</span>
            </div>
          )}
        </div>
      )}
      {lockedClass && (
        <Notice>
          Results are published for this class. Unpublish this class in Review &amp; Publish to
          change marks.
        </Notice>
      )}
      {!lockedClass && exam && !canEnter(exam) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          {exam.status === "Draft" ? (
            <>
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-semibold">{exam.name} is in Draft.</p>
                <p>
                  {download && "You can download the selected template now. "}Saving or importing
                  marks requires opening the exam for all configured classes.
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link
                  to="/exams/subjects"
                  search={{ examId: id(exam), classId: id(target) || undefined }}
                >
                  Review Exam Subjects
                </Link>
              </Button>
            </>
          ) : (
            "This examination is read-only. Marks cannot be changed."
          )}
        </div>
      )}
      {error && <Notice error>{error.message}</Notice>}
      {loading ? (
        <Skeleton className="h-48" />
      ) : !ready ? (
        <Notice>
          {!first.length
            ? "No matching examinations."
            : exam && (!annual || other) && !configured.length
              ? "No active class assignments for this selection."
              : annual
                ? "Choose two Open exams, a configured class and a section."
                : "Choose an examination, a configured class" +
                  (mode === "single" ? " and a subject" : "") +
                  "."}
        </Notice>
      ) : importing ? (
        <ImportPanel
          key={JSON.stringify(context)}
          context={context}
          names={names}
          download={download}
          open={open && !error}
          onBusy={setSaving}
        />
      ) : (
        <EntrySheet
          key={JSON.stringify(scope)}
          scope={scope}
          open={open && !error}
          onBusy={setSaving}
          onDisabled={setDisabled}
        />
      )}
    </div>
  );
}
