import { useState, useEffect } from "react";
import {
  Users,
  ClipboardCheck,
  Clock,
  CircleCheck,
  CircleX,
  UserMinus,
  ShieldCheck,
} from "lucide-react";
import { useBlocker } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTableToolbar } from "@/components/DataTableControls";
import { id } from "@/lib/exam-api";
import { ApiError } from "@/lib/api";
import {
  checkSheet,
  markRow,
  entryPayload,
  canEnter,
  type Scope,
  type Edits,
} from "@/lib/marks-entry";
import { getManualEntrySheet, saveManualMarks, updateMark } from "@/services/examMarkService";
import { Notice, PickField } from "../shared";
import { MarksGrid } from "./MarksGrid";

type Props = {
  scope: Scope;
  open: boolean;
  onBusy: (b: boolean) => void;
  onDisabled: (b: boolean) => void;
};
export function EntrySheet({ scope, open, onBusy, onDisabled }: Props) {
  const client = useQueryClient();
  const [edits, setEdits] = useState<Edits>({});
  const [editing, setEditing] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState("");
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [failure, setFailure] = useState("");
  const sheet = useQuery({
    queryKey: ["exams", "sheet", scope],
    queryFn: async () => checkSheet(await getManualEntrySheet(scope), scope),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const data = sheet.data;
  const list = data?.students.map((s) => markRow(s, edits[id(s)], data.configuration)) ?? [];
  const modified = list.filter((r) => r.dirty);
  const invalid = modified.filter((r) => r.invalid);
  const enabled = open && canEnter(data?.exam) && !sheet.error;
  const disabled = !enabled || !modified.length || !!invalid.length || saving || sheet.isFetching;
  useEffect(() => onDisabled(disabled), [disabled, onDisabled]);
  useBlocker({
    disabled: !modified.length && !saving,
    enableBeforeUnload: !!modified.length || saving,
    shouldBlockFn: () => saving || !window.confirm("Discard unsaved marks and leave this sheet?"),
  });
  if (!data)
    return sheet.error ? (
      <Notice error>{sheet.error.message}</Notice>
    ) : (
      <Skeleton className="h-64" />
    );
  const config = data.configuration;
  const visible = list.filter(
    (r) =>
      (filter === "all" ||
        (filter === "recorded" ? r.recorded : filter === "changed" ? r.dirty : !r.recorded)) &&
      (r.student.fullName + " " + r.student.admissionNo)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const recorded = list.filter((r) => r.recorded).length;
  const percent = list.length ? (recorded * 100) / list.length : 0;
  const count = (result: string) =>
    list.filter((r) => r.recorded && r.student.mark?.resultStatus === result).length;
  const stats = [
    ["Total Students", list.length, Users, "stat-blue"],
    ["Marks Recorded", recorded, ClipboardCheck, "stat-violet"],
    ["Pending Students", list.length - recorded, Clock, "stat-amber"],
    ["Passed", count("Pass"), CircleCheck, ""],
    ["Failed", count("Fail"), CircleX, "stat-rose"],
    ["Absent", count("Absent"), UserMinus, "stat-slate"],
    ["Exempted", count("Exempted"), ShieldCheck, "stat-blue"],
  ] as const;
  function change(patch: Edits) {
    setEdits((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key in patch) delete next[key];
      return next;
    });
    setSummary("");
  }
  async function save() {
    if (disabled) return;
    setSaving(true);
    onBusy(true);
    setFailure("");
    setErrors({});
    setSummary("");
    const done = new Set<number>();
    const fresh = modified.filter((r) => !r.student.mark);
    let submitted = fresh;
    const messages: string[] = [];
    try {
      if (fresh.length) {
        const result = await saveManualMarks({
          ...scope,
          marks: fresh.map((r) => ({ studentId: id(r.student), ...entryPayload(r, config) })),
        });
        const { total, created, updated, unchanged } = result.summary;
        messages.push(
          result.message +
            " · " +
            total +
            " total · " +
            created +
            " created · " +
            updated +
            " updated · " +
            unchanged +
            " unchanged",
        );
        fresh.forEach((r) => done.add(id(r.student)));
      }
      for (const row of modified.filter((r) => r.student.mark)) {
        submitted = [row];
        const key = id(row.student.mark);
        if (!key) throw Error("No mark record ID returned for " + row.student.admissionNo);
        const result = await updateMark(key, entryPayload(row, config));
        done.add(id(row.student));
        messages.push(row.student.admissionNo + " · " + result.message);
      }
      toast.success("Marks saved.");
    } catch (err) {
      const message = (err as Error).message;
      setFailure(message);
      const mapped: Record<number, string> = {};
      const details = (err instanceof ApiError ? err.details : undefined) as
        { errors?: { studentId?: number; index?: number; message: string }[] } | undefined;
      if (Array.isArray(details?.errors))
        for (const e of details.errors) {
          const key = e.studentId ?? id(submitted[e.index ?? -1]?.student);
          if (key) mapped[key] = [mapped[key], e.message].filter(Boolean).join(" · ");
        }
      if (submitted.length === 1 && !Object.keys(mapped).length)
        mapped[id(submitted[0].student)] = message;
      setErrors(mapped);
      toast.error(message);
    } finally {
      if (done.size) {
        setSummary(messages.join(" • "));
        setEdits((prev) =>
          Object.fromEntries(Object.entries(prev).filter(([key]) => !done.has(Number(key)))),
        );
        setEditing((prev) => prev.filter((key) => !done.has(key)));
        await client.invalidateQueries({ queryKey: ["exams"] });
      }
      setSaving(false);
      onBusy(false);
    }
  }
  return (
    <form
      id="marks-sheet"
      className="min-w-0 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:grid-cols-7">
        {stats.map(([name, n, Icon, tone]) => (
          <div
            key={name}
            className={
              "student-stat relative flex items-center gap-2 overflow-hidden border p-3 " + tone
            }
          >
            <span className="stat-icon grid size-8 shrink-0 place-items-center rounded-xl">
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <div className="relative z-10">
              <p className="text-xs font-medium text-slate-600">{name}</p>
              <strong className="text-xl tabular-nums">{n}</strong>
            </div>
            <span className="stat-decoration" aria-hidden="true">
              <Icon className="size-16" />
            </span>
          </div>
        ))}
      </div>
      <div className="student-table-card space-y-2 border bg-card px-4 py-3">
        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <strong>Marks Entry Progress</strong>
          <span>
            {recorded} of {list.length} saved · {percent.toFixed(1)}%
          </span>
        </div>
        <div
          className="h-2 rounded-full bg-muted"
          role="progressbar"
          aria-label="Marks saved"
          aria-valuenow={Math.round(percent)}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-400 motion-safe:transition-all"
            style={{ width: percent + "%" }}
          />
        </div>
      </div>
      {sheet.error && <Notice error>{sheet.error.message}</Notice>}
      {failure && <Notice error>{failure}</Notice>}
      {summary && (
        <p
          role="status"
          className="max-h-28 overflow-auto rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {summary}
        </p>
      )}
      <div className="student-table-card overflow-hidden border bg-card">
        <DataTableToolbar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search name or admission number"
        >
          <div className="w-44">
            <PickField
              title="Filter students"
              all="All students"
              items={{ pending: "Pending", recorded: "Recorded", changed: "Modified" }}
              value={filter}
              onChange={setFilter}
            />
          </div>
        </DataTableToolbar>
        {visible.length ? (
          <MarksGrid
            visible={visible}
            config={config}
            locked={!enabled || saving || sheet.isFetching}
            change={change}
            editing={editing}
            edit={(key) => setEditing([...editing, key])}
            errors={errors}
          />
        ) : (
          <Notice>
            {list.length
              ? "No students match the filters."
              : "No registered students returned for this class."}
          </Notice>
        )}
      </div>
      <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 shadow-md">
        <p className="text-sm" aria-live="polite">
          {modified.length} modified ·{" "}
          {new Set([...invalid.map((r) => id(r.student)), ...Object.keys(errors).map(Number)]).size}{" "}
          rows with errors
          {modified.length > 0 && <strong className="ml-2 text-amber-700">Unsaved changes</strong>}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving || (!modified.length && !editing.length)}
            onClick={() => {
              if (!modified.length || window.confirm("Discard all unsaved marks?")) {
                setEdits({});
                setEditing([]);
                setFailure("");
                setErrors({});
              }
            }}
          >
            Discard Changes
          </Button>
          <Button disabled={disabled} type="submit">
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
