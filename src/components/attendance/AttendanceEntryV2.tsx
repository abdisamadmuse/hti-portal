import { isInternshipVisit } from "@/lib/attendance-internship";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { CalendarCheck, BookOpen, Save, RotateCcw } from "lucide-react";
import {
  dailyAttendanceStatuses,
  lessonAttendanceStatuses,
  attendanceStatusLabel,
  markDisplayedStudentsFree,
} from "@/lib/attendance-status";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { buildAttendanceSubmission, canRecordAttendance, attendanceDateError, previousSchoolDate } from "@/lib/attendance-entry";
import { getStoredUser } from "@/lib/auth";
import { getTerms } from "@/lib/terms-api";
import {
  cachedAttendanceRequest, readAttendanceCache, writeAttendanceCache, removeAttendanceCache,
  pendingAttendanceRows, attendanceDraftConflicts, reconcileAttendanceDraft,
  type AttendanceDraft,
} from "@/lib/attendance-drafts";
import {
  getAttendanceScopes,
  getAttendanceSections,
  attendanceClassLabel,
  getAttendanceRosterV2,
  markAttendanceV2,
  getAttendanceAudit,
  schoolToday,
  type AttendanceKind,
  type AttendanceRosterRow,
  type AttendanceContext,
  type AttendanceAudit,
} from "@/lib/attendance-v2-api";
import type { AttendanceSession, AttendanceStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceMetrics } from "./AttendanceMetrics";

export const attendanceControl =
  "flex h-10 w-full rounded-lg border border-input bg-white px-3 py-2 text-sm shadow-sm transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
export function AttendanceField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}
type EditableRow = AttendanceRosterRow & { status: AttendanceStatus; remarks: string };

export function AttendanceAuditView({
  kind,
  id,
  label,
}: {
  kind: AttendanceKind;
  id: number;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const audit = useQuery({
    queryKey: ["attendance-v2", "audit", kind, id],
    queryFn: () => getAttendanceAudit(kind, id),
    enabled: open,
    staleTime: 0,
  });
  return (
    <div>
      <Button
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-label={`Audit history for ${label}`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Close history" : "View history"}
      </Button>
      {open && (
        <div className="mt-2 min-w-64 space-y-2 rounded-md border p-3 text-xs">
          {audit.isPending ? (
            <p role="status">Loading history…</p>
          ) : audit.isError ? (
            <p role="alert">{audit.error.message}</p>
          ) : !audit.data.data.length ? (
            <p>No audit entries.</p>
          ) : (
            audit.data.data.map((a: AttendanceAudit) => (
              <div key={a.id} className="border-b pb-2 last:border-0">
                <p>
                  {a.createdAt} · User {a.actorId}
                </p>
                <p>
                  {attendanceStatusLabel(a.before?.status ?? "Not taken")} →{" "}
                  {attendanceStatusLabel(a.after.status ?? "Not taken")}
                </p>
                <p>
                  Remarks: {a.before?.remarks || "—"} → {a.after.remarks || "—"}
                </p>
                <p>Reason: {a.reason}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function AttendanceEntryV2({
  kind,
  year,
  onDirtyChange,
}: {
  kind: AttendanceKind;
  year: string;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const qc = useQueryClient();
  const user = getStoredUser();
  const authorized = !!user && canRecordAttendance(user.role, kind);
  const owner = `${user?.id}:${user?.role}`;
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  const terms = useQuery({
    queryKey: ["attendance-v2", "entry-terms", owner],
    queryFn: () => cachedAttendanceRequest(owner, "terms", getTerms),
    enabled: authorized,
    networkMode: "always",
    retry: false,
  });
  const scopes = useQuery({
    queryKey: ["attendance-v2", "entry-scopes", owner, kind, year],
    queryFn: ({ signal }) => cachedAttendanceRequest(owner, `scopes:${kind}:${year}`, () => getAttendanceScopes(kind, year, false, signal)),
    enabled: authorized && !!year,
    networkMode: "always",
    retry: false,
  });
  const [selection, setSelection] = useState("");
  const [section, setSection] = useState("");
  const [releaseReason, setReleaseReason] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewKey, setReviewKey] = useState("");
  const [date, setDate] = useState(schoolToday());
  const [dateChoice, setDateChoice] = useState("today");
  const [session, setSession] = useState<AttendanceSession>("BeforeBreak");
  const [lessonId, setLessonId] = useState("");
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [conflict, setConflict] = useState(false);
  const [reload, setReload] = useState(0);
  const [offlineDraft, setOfflineDraft] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [latestForReview, setLatestForReview] = useState<AttendanceRosterRow[] | null>(null);
  const savingRef = useRef(false);
  const scopeKey = (s: { classId: number; termId: number | null; id?: number }) =>
    `${s.classId}:${s.termId}:${s.id ?? ""}`;
  const scope = scopes.data?.data.find((s) => scopeKey(s) === selection && s.isActive !== false);
  const term = terms.data?.data.find((t) => t.id === scope?.termId &&
    String(typeof t.academicYearId === "object" ? t.academicYearId.id : t.academicYearId) === year);
  const dateError = attendanceDateError(date, term, schoolToday());
  const sections = useQuery({
    queryKey: ["attendance-v2", "entry-sections", owner, year, scope?.classId],
    queryFn: ({ signal }) => cachedAttendanceRequest(owner, `sections:${year}:${scope!.classId}`, () => getAttendanceSections("daily", year, String(scope!.classId), signal)),
    enabled: authorized && kind === "daily" && !!scope,
    networkMode: "always",
    retry: false,
  });
  const validLesson = kind === "daily" || /^[A-Za-z0-9_-]{1,64}$/.test(lessonId);
  const context: AttendanceContext | null =
    !authorized || !scope || !validLesson || dateError || (kind === "daily" && (!sections.isSuccess || (section && !sections.data.data.some((s) => String(s.id) === section))))
      ? null
      : kind === "daily"
        ? {
            classId: scope.classId,
            ...(section ? { classSectionId: Number(section) } : {}),
            academicYearId: scope.academicYearId,
            termId: scope.termId,
            date,
            session,
          }
        : { assignmentId: scope.id, date, session, lessonId };
  const contextKey = JSON.stringify([owner, kind, year, context]);
  const draftKey = `draft:${contextKey}`;
  const listKey = `students:${kind}:${year}:${selection}:${section}`;
  const currentKey = useRef(contextKey);
  currentKey.current = contextKey;
  const roster = useQuery({
    queryKey: ["attendance-v2", "roster", contextKey, reload],
    queryFn: async ({ signal }) => {
      if (!navigator.onLine) {
        const exact = readAttendanceCache<{ data: AttendanceRosterRow[] }>(owner, `roster:${contextKey}`);
        if (exact) return exact;
        const students = readAttendanceCache<AttendanceRosterRow[]>(owner, listKey);
        if (!students) throw new Error("Load this class and section online before using offline drafts.");
        return { data: students.map((s) => ({ ...s, attendance: null })) };
      }
      const result = await getAttendanceRosterV2(kind, context!, signal);
      try {
        writeAttendanceCache(owner, `roster:${contextKey}`, result);
        writeAttendanceCache(owner, listKey, result.data.map((s) => ({ ...s, attendance: null })));
      } catch { /* Draft persistence reports storage failures separately. */ }
      return result;
    },
    enabled: !!context,
    staleTime: Infinity,
    networkMode: "always",
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useEffect(() => {
    setRows([]);
    setLoadedKey("");
    setReason("");
    setReleaseReason("");
    setReviewOpen(false);
    setFailure("");
    setConflict(false);
    setLatestForReview(null);
    setStorageError("");
    setOfflineDraft(!navigator.onLine);
    if (context && roster.data) {
      const draft = readAttendanceCache<AttendanceDraft>(owner, draftKey);
      setRows(draft?.rows ??
        roster.data.data.map((s) => ({
          ...s,
          status: s.attendance?.status ?? "Present",
          remarks: s.attendance?.remarks ?? "",
        })),
      );
      setReason(draft?.reason ?? "");
      setOfflineDraft(draft?.offline || !navigator.onLine);
      const needsReview = draft?.needsReview || (!!draft && navigator.onLine && attendanceDraftConflicts(draft.rows, roster.data.data));
      setConflict(!!needsReview);
      if (needsReview) setFailure("Draft retained. Review the latest saved attendance before making corrections.");
      setLoadedKey(contextKey);
    }
  }, [contextKey, roster.data, reload]);
  useEffect(() => {
    setMessage("");
  }, [contextKey, reload]);
  const changed = rows.filter(
    (r) =>
      r.attendance &&
      (r.status !== r.attendance.status || r.remarks !== (r.attendance.remarks ?? "")),
  );
  const missingVersion = changed.some((r) => !Number.isInteger(r.attendance?.revision));
  const counts = rows.reduce(
    (totals, row) => {
      totals[row.status] += 1;
      return totals;
    },
    { Present: 0, Absent: 0, Late: 0, Permission: 0, Free: 0 },
  );
  const hasUnsavedChanges = rows.some(
    (r) =>
      !r.attendance ||
      r.status !== r.attendance.status ||
      r.remarks !== (r.attendance.remarks ?? ""),
  );
  useEffect(() => {
    if (!authorized || !context || loadedKey !== contextKey || savingRef.current) return;
    try {
      if (hasUnsavedChanges || conflict) {
        writeAttendanceCache(owner, draftKey, {
          context, rows, reason, offline: offlineDraft || !online, needsReview: conflict,
        } satisfies AttendanceDraft);
      } else removeAttendanceCache(owner, draftKey);
      setStorageError("");
    } catch {
      setStorageError("Browser storage is unavailable. This draft cannot be kept offline. Keep this page open.");
    }
  }, [authorized, contextKey, loadedKey, rows, reason, conflict, online, offlineDraft, hasUnsavedChanges]);
  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsavedChanges]);
  const ready =
    authorized && !!context && loadedKey === contextKey && rows.length > 0 && !roster.isFetching && !conflict;
  const editKey = JSON.stringify([
    contextKey,
    rows.map((r) => [r.id, r.status, r.remarks, r.attendance?.revision]),
    reason,
  ]);
  const invalidFree = rows.some((row) => row.status === "Free" && !row.remarks.trim());
  function changeContext(change: () => void) {
    if (storageError && hasUnsavedChanges && !window.confirm("This draft could not be saved on this device. Discard unsaved attendance changes?")) return;
    setRows([]);
    setLoadedKey("");
    setReviewOpen(false);
    change();
  }
  async function fetchLatestForReview() {
    if (!authorized || !context || !navigator.onLine || savingRef.current) return;
    const key = contextKey;
    setSaving(true);
    savingRef.current = true;
    try {
      const latest = await getAttendanceRosterV2(kind, context);
      if (currentKey.current === key) setLatestForReview(latest.data);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Unable to load the latest attendance.");
    } finally { savingRef.current = false; setSaving(false); }
  }
  function review() {
    try {
      buildAttendanceSubmission(context!, rows, reason);
      setReviewKey(editKey);
      setReviewOpen(true);
      setFailure("");
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Unable to review attendance.");
    }
  }
  async function save() {
    if (!reviewOpen || reviewKey !== editKey) {
      setReviewOpen(false);
      return;
    }
    if (!ready || savingRef.current || !hasUnsavedChanges || missingVersion || invalidFree || (changed.length > 0 && !reason.trim()))
      return;
    const submittedKey = contextKey;
    setSaving(true);
    savingRef.current = true;
    setReviewOpen(false);
    setFailure("");
    setMessage("");
    try {
      if (!navigator.onLine) {
        writeAttendanceCache(owner, draftKey, { context: context!, rows, reason, offline: true, needsReview: false } satisfies AttendanceDraft);
        setOfflineDraft(true);
        setMessage("Draft saved on this device. Reconnect, review and sync to submit attendance.");
        return;
      }
      // Recheck permissions, term dates, section membership and saved revisions before every write.
      const freshUser = getStoredUser();
      if (!freshUser || `${freshUser.id}:${freshUser.role}` !== owner || !canRecordAttendance(freshUser.role, kind))
        throw new Error("Sign in with an authorized attendance account before submitting.");
      const [freshScopes, freshTerms] = await Promise.all([
        getAttendanceScopes(kind, year, false), getTerms(),
      ]);
      if (!freshScopes.data.some((s) => scopeKey(s) === selection && s.isActive !== false))
        throw new Error("You no longer have permission to record attendance for this selection.");
      const freshTerm = freshTerms.data.find((t) => t.id === scope!.termId &&
        String(typeof t.academicYearId === "object" ? t.academicYearId.id : t.academicYearId) === year);
      const validation = attendanceDateError(date, freshTerm, schoolToday());
      if (validation) throw new Error(validation);
      if (kind === "daily" && section) {
        const freshSections = await getAttendanceSections(kind, year, String(scope!.classId));
        if (!freshSections.data.some((s) => String(s.id) === section)) throw new Error("The selected section is no longer available.");
      }
      const freshRoster = await getAttendanceRosterV2(kind, context!);
      if (currentKey.current !== submittedKey) return;
      if (attendanceDraftConflicts(rows, freshRoster.data)) {
        setLatestForReview(freshRoster.data);
        throw new ApiError("Saved attendance changed. Your draft has been retained for review.", 409, { code: "ATTENDANCE_CONFLICT" });
      }
      const isOfflineSync = offlineDraft || !!readAttendanceCache<AttendanceDraft>(owner, draftKey)?.offline;
      const result = await markAttendanceV2(
        kind,
        { ...buildAttendanceSubmission(context!, rows, reason), ...(isOfflineSync ? { offline: true } : {}) },
      );
      if (currentKey.current !== submittedKey) return;
      setRows((previous) =>
        previous.map((r) => ({
          ...r,
          attendance: result.data.find((a) => a.studentId === r.id) ?? r.attendance,
        })),
      );
      qc.setQueryData<{ data: AttendanceRosterRow[] }>(
        ["attendance-v2", "roster", contextKey, reload],
        (previous) =>
          previous
            ? {
                data: previous.data.map((r) => ({
                  ...r,
                  attendance: result.data.find((a) => a.studentId === r.id) ?? r.attendance,
                })),
              }
            : previous,
      );
      setReason("");
      setOfflineDraft(false);
      removeAttendanceCache(owner, draftKey);
      // Discard cached revisions for this context after a successful write.
      removeAttendanceCache(owner, `roster:${contextKey}`);
      setMessage(`Saved ${result.count} attendance records.`);
      void qc.invalidateQueries({ queryKey: ["attendance-v2", "monthly"] });
      void qc.invalidateQueries({ queryKey: ["attendance-v2", "audit"] });
      void qc.invalidateQueries({ queryKey: ["attendance", "absence-follow-up"] });
      void qc.invalidateQueries({ queryKey: ["attendance", "dashboard"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (error) {
      if (currentKey.current !== submittedKey) return;
      if (error instanceof ApiError && error.status === 409) {
        setConflict(true);
        try { writeAttendanceCache(owner, draftKey, { context: context!, rows, reason, offline: offlineDraft, needsReview: true } satisfies AttendanceDraft); }
        catch { setStorageError("The conflict draft could not be saved on this device. Keep this page open."); }
        setFailure(
          "ATTENDANCE_CONFLICT: draft retained for review. Load the latest marks and explicitly review them before applying a correction. Nothing will be overwritten automatically.",
        );
      } else {
        if (error instanceof TypeError) {
          setOfflineDraft(true);
          try { writeAttendanceCache(owner, draftKey, { context: context!, rows, reason, offline: true, needsReview: false } satisfies AttendanceDraft); }
          catch { setStorageError("The draft could not be saved on this device. Keep this page open."); }
        }
        setFailure(error instanceof Error ? error.message : "Unable to save attendance.");
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  if (!authorized) return null;
  return (
    <Card className="attendance-entry-card overflow-hidden">
      <CardHeader className="flex-row items-center gap-3 border-b border-emerald-100 bg-emerald-50/40 pb-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-white text-emerald-700">
          {kind === "daily" ? (
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          ) : (
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          )}
        </span>
        <div>
          <CardTitle className="text-base">
            Record {kind === "daily" ? "daily class attendance" : "subject lesson attendance"}
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose your assignment and session to open the student register.
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        <fieldset
          disabled={saving}
          className={`grid gap-4 sm:grid-cols-2 ${kind === "daily" ? "xl:grid-cols-3" : "xl:grid-cols-4"}`}
        >
          <AttendanceField
            label={
              kind === "daily" ? "Assigned class and term" : "Subject, class and teacher assignment"
            }
          >
            <select
              className={attendanceControl}
              value={selection}
              onChange={(e) =>
                changeContext(() => {
                  setSelection(e.target.value);
                  setSection("");
                })
              }
            >
              <option value="">Select assignment</option>
              {scopes.data?.data
                .filter((s) => s.isActive !== false)
                .map((s) => (
                  <option key={scopeKey(s)} value={scopeKey(s)}>
                    {attendanceClassLabel(s)} · {s.termName ?? `Term ${s.termId}`}
                    {kind === "lesson"
                      ? ` · ${s.subjectName ?? s.subjectId} · ${s.teacherName ?? s.teacherId}`
                      : ""}
                  </option>
                ))}
            </select>
          </AttendanceField>
          {kind === "daily" && !!sections.data?.data.length && (
            <AttendanceField label="Section">
              <select
                className={attendanceControl}
                value={section}
                onChange={(e) => changeContext(() => setSection(e.target.value))}
              >
                <option value="">All Sections</option>
                {sections.data.data.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </AttendanceField>
          )}
          <AttendanceField label="Date">
            <div className="space-y-2">
              <select
                className={attendanceControl}
                aria-label="Attendance date shortcut"
                value={dateChoice}
                onChange={(e) => changeContext(() => {
                  const choice = e.target.value;
                  setDateChoice(choice);
                  if (choice !== "custom") setDate(choice === "today" ? schoolToday() : previousSchoolDate(schoolToday()));
                })}
              >
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="custom">Custom date</option>
              </select>
              {dateChoice === "custom" ? (
                <Input
                  aria-label="Custom attendance date"
                  type="date"
                  value={date}
                  min={term?.startDate.slice(0, 10)}
                  max={term ? [term.endDate.slice(0, 10), schoolToday()].sort()[0] : schoolToday()}
                  onChange={(e) => changeContext(() => setDate(e.target.value))}
                />
              ) : <p className="text-xs text-muted-foreground">{date}</p>}
            </div>
          </AttendanceField>
          <AttendanceField label="Session">
            <select
              className={attendanceControl}
              value={session}
              onChange={(e) => changeContext(() => setSession(e.target.value as AttendanceSession))}
            >
              <option value="BeforeBreak">Before break</option>
              <option value="AfterBreak">After break</option>
            </select>
          </AttendanceField>
          {kind === "lesson" && (
            <AttendanceField label="Lesson / period">
              <Input
                value={lessonId}
                maxLength={64}
                placeholder="e.g. P1"
                onChange={(e) => changeContext(() => setLessonId(e.target.value))}
              />
            </AttendanceField>
          )}
        </fieldset>
        {!!scope && dateError && <p role="alert" className="text-sm text-destructive">{dateError}</p>}
        {terms.isError && <p role="alert">Unable to load term dates. <Button variant="outline" onClick={() => void terms.refetch()}>Retry term dates</Button></p>}
        {!online && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Offline — using cached student lists. Drafts stay on this device until you reconnect and review them for sync.</p>}
        {online && offlineDraft && hasUnsavedChanges && <p role="status" className="text-sm text-amber-800">Offline draft restored. Review and sync to check saved attendance and submit.</p>}
        {storageError && <p role="alert" className="text-destructive">{storageError}</p>}
        {conflict && (
          <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <p className="font-medium">Draft needs review</p>
            <Button variant="outline" disabled={!online || saving} onClick={fetchLatestForReview}>Load latest marks for review</Button>
            {latestForReview && (
              <>
                <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
                  {pendingAttendanceRows(rows).map((row) => {
                    const latest = latestForReview.find((s) => s.id === row.id);
                    return <li key={row.id} className="rounded border border-amber-200 bg-white p-2">
                      <strong>{row.fullName}</strong>
                      <p>Your draft: {attendanceStatusLabel(row.status)} — {row.remarks || "No remarks"}</p>
                      <p>Saved now: {latest ? attendanceStatusLabel(latest.attendance?.status ?? "Not taken") : "Student no longer in this roster"} — {latest?.attendance?.remarks || "No remarks"}</p>
                    </li>;
                  })}
                </ul>
                <p className="text-sm">Accepting keeps draft marks for students still in this roster and uses the latest saved revisions. Students no longer in the roster are excluded. Review again and enter a correction reason before submitting changes to saved marks.</p>
                <Button disabled={saving || !online} onClick={() => {
                  setRows(reconcileAttendanceDraft(rows, latestForReview));
                  setConflict(false);
                  setLatestForReview(null);
                  setReason("");
                  setFailure("");
                }}>Accept latest revisions and keep draft marks</Button>
              </>
            )}
          </div>
        )}
        {kind === "daily" && scope && sections.isPending && (
          <p role="status">Loading sections...</p>
        )}
        {kind === "daily" && sections.isError && (
          <p role="alert">
            Unable to load sections. <Button onClick={() => void sections.refetch()}>Retry</Button>
          </p>
        )}
        {kind === "daily" && scope && isInternshipVisit(scope, date) && (
          <p className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-800">
            Internship Visit - scheduled off-campus day for this class.
          </p>
        )}
        {kind === "lesson" && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Help with lesson periods</summary>
            <p className="mt-2 leading-6">
              Use the stable timetable period for each lesson, including multiple lessons in one
              session. Use “legacy” only to review historical entries. Allowed: letters, digits,
              hyphens and underscores.
            </p>
          </details>
        )}
        {!selection && scopes.isSuccess && scopes.data.data.length > 0 && (
          <p className="text-sm text-slate-500">
            Select {kind === "daily" ? "a class and term" : "a subject assignment and period"} above
            to load students and begin taking attendance.
          </p>
        )}
        {scopes.isPending && <p role="status">Loading permitted assignments…</p>}
        {scopes.isError && (
          <p role="alert" className="text-destructive">
            {scopes.error.message}{" "}
            <Button variant="outline" onClick={() => void scopes.refetch()}>
              Retry
            </Button>
          </p>
        )}
        {scopes.isSuccess && !scopes.data.data.length && (
          <p>
            No permitted assignments. Ask an administrator to assign{" "}
            {kind === "daily"
              ? "departments and shift; no teacher profile is required"
              : "your subject and class to your teacher profile"}
            .
          </p>
        )}
        {context && roster.isPending && <p role="status">Loading class roster…</p>}
        {roster.isError && (
          <p role="alert" className="text-destructive">
            {roster.error.message}{" "}
            <Button variant="outline" onClick={() => setReload((v) => v + 1)}>
              Retry roster
            </Button>
          </p>
        )}
        {context && roster.isSuccess && !rows.length && <p>No active students in this class.</p>}
        {failure && (
          <p role="alert" className="text-destructive">
            {failure}
          </p>
        )}
        {message && (
          <p role="status" className="text-emerald-700">
            {message}
          </p>
        )}
        {ready || (conflict && loadedKey === contextKey) ? (
          <>
            <AttendanceMetrics
              counts={counts}
              draft={hasUnsavedChanges}
              showFree={kind === "daily"}
            />
            {kind === "daily" && (
              <div className="flex flex-wrap items-end gap-3 rounded-xl border border-violet-200 bg-violet-50/50 p-4">
                <div className="min-w-48 flex-1">
                  <AttendanceField label="Release reason for Free (F)">
                    <Input
                      disabled={saving || conflict}
                      maxLength={2000}
                      value={releaseReason}
                      placeholder="Released after final exam"
                      onChange={(e) => setReleaseReason(e.target.value)}
                    />
                  </AttendanceField>
                </div>
                <Button
                  variant="outline"
                  disabled={saving || conflict || !releaseReason.trim()}
                  onClick={() => {
                    try {
                      setRows((all) => markDisplayedStudentsFree(all, releaseReason));
                      setFailure("");
                    } catch (error) {
                      setFailure(
                        error instanceof Error ? error.message : "Enter a release reason.",
                      );
                    }
                  }}
                >
                  Mark all displayed students Free (F)
                </Button>
                <p className="w-full text-xs text-violet-700">
                  Draft only. Adjust individual exceptions, then review before submitting this
                  session.
                </p>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              Unrecorded students start as Present. Check every student before saving the whole
              class.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <caption className="sr-only">Student attendance register</caption>
                <thead>
                  <tr>
                    {["Student", "Status", "Remarks", "Audit history"].map((h) => (
                      <th scope="col" className="border-b p-2" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <th scope="row" className="border-b p-2 font-medium">
                        {r.fullName}
                        <span className="block text-xs text-muted-foreground">
                          {r.admissionNo}
                          {!r.attendance ? " · Not taken" : ""}
                        </span>
                      </th>
                      <td className="border-b p-2">
                        <select
                          disabled={saving || conflict}
                          aria-label={`Status for ${r.fullName}`}
                          className={attendanceControl}
                          value={r.status}
                          onChange={(e) =>
                            setRows((all) =>
                              all.map((s) =>
                                s.id === r.id
                                  ? { ...s, status: e.target.value as AttendanceStatus }
                                  : s,
                              ),
                            )
                          }
                        >
                          {(kind === "daily"
                            ? dailyAttendanceStatuses
                            : lessonAttendanceStatuses
                          ).map((s) => (
                            <option key={s} value={s}>
                              {attendanceStatusLabel(s)}
                            </option>
                          ))}
                        </select>
                        {r.status === "Free" && <AttendanceStatusBadge status="Free" />}
                      </td>
                      <td className="border-b p-2">
                        <Input
                          disabled={saving || conflict}
                          aria-label={`Remarks for ${r.fullName}`}
                          value={r.remarks}
                          maxLength={2000}
                          onChange={(e) =>
                            setRows((all) =>
                              all.map((s) =>
                                s.id === r.id ? { ...s, remarks: e.target.value } : s,
                              ),
                            )
                          }
                        />
                      </td>
                      <td className="border-b p-2">
                        {r.attendance && (
                          <AttendanceAuditView
                            kind={kind}
                            id={r.attendance.id}
                            label={r.fullName}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {changed.length > 0 && (
              <AttendanceField label="Reason for this correction">
                <Input
                  disabled={saving || conflict}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </AttendanceField>
            )}
            {invalidFree && (
              <p role="alert" className="text-sm text-violet-700">
                Enter a release reason in remarks for every Free (F) student.
              </p>
            )}
            {missingVersion && (
              <p role="alert">
                A record revision is missing. Reload the roster before correcting it.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={review}
                disabled={
                  !ready ||
                  saving ||
                  !hasUnsavedChanges ||
                  missingVersion ||
                  invalidFree ||
                  (changed.length > 0 && !reason.trim())
                }
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {saving ? "Saving…" : !online ? "Review offline draft" : offlineDraft ? "Review and sync draft" : "Review attendance"}
              </Button>
              <Button
                variant="outline"
                disabled={saving || roster.isFetching}
                onClick={() => {
                  if (hasUnsavedChanges || conflict) {
                    setConflict(true);
                    void fetchLatestForReview();
                  } else setReload((v) => v + 1);
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reload roster
              </Button>
            </div>
          </>
        ) : null}
        <Dialog open={reviewOpen && reviewKey === editKey} onOpenChange={setReviewOpen}>
          <DialogContent className="max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Review attendance before submitting</DialogTitle>
              <DialogDescription>
                {scope ? attendanceClassLabel(scope) : ""} /{" "}
                {section
                  ? sections.data?.data.find((s) => String(s.id) === section)?.name
                  : "All Sections"}{" "}
                / {scope?.termName ?? scope?.termId} / {date} /{" "}
                {session === "BeforeBreak" ? "Before break" : "After break"}
              </DialogDescription>
            </DialogHeader>
            <p className="text-sm">
              {rows.length} displayed students. {changed.length} corrections.
            </p>
            <ul className="space-y-2 text-sm">
              {rows.map((row) => (
                <li key={row.id} className="rounded-lg border p-2">
                  <strong>{row.fullName}</strong> - <AttendanceStatusBadge status={row.status} />
                  <p className="text-xs text-muted-foreground">{row.remarks || "No remarks"}</p>
                </li>
              ))}
            </ul>
            {changed.length > 0 && <p className="text-sm">Correction reason: {reason}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReviewOpen(false)}>
                Back to edit
              </Button>
              <Button onClick={save} disabled={!ready || saving || reviewKey !== editKey}>
                {online ? "Confirm and submit" : "Save draft offline"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
