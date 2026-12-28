import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  GraduationCap,
  Award,
  CircleX,
  Layers,
  Star,
  Check,
  TableProperties,
  Info,
  School,
  Plus,
  Pencil,
  Trash2,
  CircleCheck,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { getPrograms } from "@/lib/programs-api";
import { getStoredUser } from "@/lib/auth";
import { id, rows } from "@/lib/exam-api";
import { gradingCoverage, ranges } from "@/lib/grading-coverage";
import {
  getGradingScales,
  createGradingScale,
  updateGradingScale,
  deleteGradingScale,
} from "@/services/gradingScaleService";
import type { GradingScale, GradingScaleInput } from "@/types/exam-results";
import { Notice, Grid } from "../exams/shared";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { TableCell as Cell, TableRow } from "../ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../ui/dialog";

type Operation = { kind: "add" } | { kind: "edit" | "delete"; row: GradingScale };
export function GradingScales() {
  const [selected, select] = useState<number>();
  const [operation, setOperation] = useState<Operation>();
  const role = getStoredUser()?.role;
  const manage = role === "SuperAdmin" || role === "ExamManager";
  const programs = useQuery({ queryKey: ["programs"], queryFn: getPrograms });
  const options = rows(programs.data);
  const current =
    options.find((p) => id(p) === selected) ??
    options.find((p) => p.name === "Secondary") ??
    options[0];
  const programId = id(current);
  const scales = useQuery({
    queryKey: ["grading-scales", programId],
    queryFn: () => getGradingScales({ programId }),
    enabled: !!programId,
    refetchOnMount: "always",
  });
  const list = rows(scales.data)
    .filter((r) => id(r.programId) === programId)
    .sort((a, b) => b.minimumPercentage - a.minimumPercentage);
  const coverage = gradingCoverage(list);
  const error = programs.error ?? scales.error;
  const active = list.filter((r) => r.isActive);
  const failing = active.filter((r) => !r.isPass);
  const passing = active.filter((r) => r.isPass);
  const points = active.flatMap((r) => (r.gradePoint == null ? [] : [Number(r.gradePoint)]));
  const metrics = [
    {
      label: "Total Grades",
      value: list.length,
      icon: Award,
      color: "border-emerald-100 bg-emerald-50 text-emerald-700",
    },
    {
      label: "Passing Grades",
      value: passing.length,
      icon: CircleCheck,
      color: "border-blue-100 bg-blue-50 text-blue-600",
    },
    {
      label: "Failing Grades",
      value: failing.length,
      icon: CircleX,
      color: "border-rose-100 bg-rose-50 text-rose-600",
    },
    {
      label: "Pass Mark",
      value: passing.length
        ? Number(passing[passing.length - 1].minimumPercentage).toFixed(2) + "%"
        : "—",
      icon: Layers,
      color: "border-violet-100 bg-violet-50 text-violet-600",
    },
    {
      label: "Maximum GPA",
      value: points.length ? Math.max(...points).toFixed(2) : "—",
      icon: Star,
      color: "border-amber-100 bg-amber-50 text-amber-600",
    },
  ];
  return (
    <div className="students-page min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-700 text-white shadow-md shadow-emerald-700/15">
            <GraduationCap size={27} />
          </span>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Grading Scales</h2>
            <p className="text-sm text-muted-foreground">
              Define grade ranges, pass/fail rules, and grade points for the selected program.
            </p>
          </div>
        </div>
        <div className="student-page-actions flex gap-2">
          <Button
            variant="outline"
            disabled={programs.isFetching || scales.isFetching}
            onClick={() => {
              void programs.refetch();
              if (programId) void scales.refetch();
            }}
          >
            <RefreshCw />
            Refresh
          </Button>
          {manage && (
            <Button
              disabled={!current || !!error || scales.isLoading}
              onClick={() => setOperation({ kind: "add" })}
            >
              <Plus />
              Add Grade
            </Button>
          )}
        </div>
      </div>
      {options.length > 0 && (
        <section className="student-table-card flex flex-wrap items-center gap-x-12 gap-y-3 border bg-card px-4 py-3">
          <div>
            <h3 className="flex items-center gap-2 font-semibold">
              <School className="size-4 text-emerald-700" />
              Program
            </h3>
            <p className="text-sm text-muted-foreground">
              Changes apply to every class in the selected program.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
            {options.map((p) => (
              <Button
                key={id(p)}
                aria-pressed={id(p) === programId}
                variant={id(p) === programId ? "default" : "ghost"}
                onClick={() => select(id(p))}
              >
                {id(p) === programId && <Check />}
                {p.name}
              </Button>
            ))}
          </div>
        </section>
      )}
      {error ? (
        <Notice error>{error.message}</Notice>
      ) : programs.isLoading || scales.isLoading ? (
        <Skeleton className="h-52" />
      ) : !current ? (
        <Notice>No programs available.</Notice>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {metrics.map(({ label, value, icon: Icon, color }) => (
              <div
                key={label}
                className={
                  "flex items-center gap-3 rounded-xl border p-3 shadow-xs last:col-span-2 sm:last:col-span-1 " +
                  color
                }
              >
                <Icon
                  aria-hidden
                  className="size-10 shrink-0 rounded-2xl bg-current/10 p-2 max-sm:hidden"
                />
                <dl className="text-slate-950">
                  <dt className="text-sm font-medium">{label}</dt>
                  <dd className="text-xl font-bold tabular-nums">{value}</dd>
                </dl>
              </div>
            ))}
          </div>
          <div className="student-table-card overflow-hidden border bg-card p-3 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <TableProperties size={21} />
                Grade Ranges
              </h3>
              <span
                className={
                  "inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold " +
                  (coverage.complete
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-amber-100 text-amber-950")
                }
              >
                {coverage.complete ? <Check size={15} /> : <AlertTriangle size={15} />}
                {active.length} active ({passing.length} pass, {failing.length} fail)
              </span>
            </div>
            {!coverage.complete && (
              <div
                role="alert"
                className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950"
              >
                <strong>Check the active grade ranges</strong>
                {!!coverage.gaps.length && <p>Scores without a grade · {ranges(coverage.gaps)}</p>}
                {!!coverage.overlaps.length && (
                  <p>Overlapping scores · {ranges(coverage.overlaps)}</p>
                )}
              </div>
            )}
            {!!active.length && !failing.length && (
              <p className="border-b bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Every active grade is marked as Pass. Check the result for the lowest grade.
              </p>
            )}
            {!list.length ? (
              <Notice>No grades configured for this program.</Notice>
            ) : (
              <Grid
                className="text-sm tabular-nums [&_th]:bg-slate-100 [&_th]:font-semibold [&_td]:py-2 [&_td]:text-center [&_th]:text-center [&_td:nth-child(7)]:text-left [&_th:nth-child(7)]:text-left"
                heads={[
                  "#",
                  "Grade",
                  "Minimum (%)",
                  "Maximum (%)",
                  "Result",
                  "Points (GPA)",
                  "Remark",
                  "Status",
                  ...(manage ? ["Actions"] : []),
                ]}
              >
                {list.map((row, index) => {
                  const tone = row.isPass
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-rose-100 text-rose-800";
                  return (
                    <TableRow key={id(row)}>
                      <Cell>{index + 1}</Cell>
                      <Cell>
                        <span
                          className={"inline-block min-w-10 rounded-lg px-2 py-1 font-bold " + tone}
                        >
                          {row.grade}
                        </span>
                        {row.name &&
                          row.name !== row.grade &&
                          row.name !== "Grade " + row.grade && (
                            <span className="ml-2">{row.name}</span>
                          )}
                      </Cell>
                      <Cell>{Number(row.minimumPercentage).toFixed(2)}</Cell>
                      <Cell>{Number(row.maximumPercentage).toFixed(2)}</Cell>
                      <Cell>
                        <span className={"rounded-lg px-3 py-1 text-xs font-semibold " + tone}>
                          {row.isPass ? "Pass" : "Fail"}
                        </span>
                      </Cell>
                      <Cell>
                        {row.gradePoint == null ? "—" : Number(row.gradePoint).toFixed(2)}
                      </Cell>
                      <Cell>{row.remark || "—"}</Cell>
                      <Cell>
                        <span
                          className={
                            "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium " +
                            (row.isActive
                              ? "bg-emerald-100 text-emerald-900"
                              : "bg-slate-100 text-slate-600")
                          }
                        >
                          <span className="size-1.5 rounded-full bg-current" />
                          {row.isActive ? "Active" : "Inactive"}
                        </span>
                      </Cell>
                      {manage && (
                        <Cell>
                          <Button
                            size="icon"
                            variant="outline"
                            className="mr-2 size-8 bg-slate-50"
                            aria-label={"Edit " + row.grade}
                            onClick={() => setOperation({ kind: "edit", row })}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="size-8 border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-800"
                            aria-label={"Delete " + row.grade}
                            onClick={() => setOperation({ kind: "delete", row })}
                          >
                            <Trash2 />
                          </Button>
                        </Cell>
                      )}
                    </TableRow>
                  );
                })}
              </Grid>
            )}
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-slate-800">
              <Info className="mt-0.5 size-4 shrink-0" />
              <p>
                <strong>Notes:</strong> Each score must match exactly one active grade. Both limits
                are included. Use up to two decimal places (e.g. 70.00–84.99). To update existing
                results, recalculate affected classes in Review &amp; Publish.
              </p>
            </div>
          </div>
          {manage && operation && (
            <GradeEditor
              key={programId}
              operation={operation}
              list={list}
              programId={programId}
              program={current.name}
              close={() => setOperation(undefined)}
            />
          )}
        </>
      )}
    </div>
  );
}

function GradeEditor({
  operation,
  list,
  programId,
  program,
  close,
}: {
  operation: Operation;
  list: GradingScale[];
  programId: number;
  program: string;
  close: () => void;
}) {
  const client = useQueryClient();
  const original = operation.kind === "add" ? undefined : operation.row;
  const deleting = operation.kind === "delete";
  const [draft, set] = useState({
    grade: original?.grade ?? "",
    name: original?.name ?? "",
    remark: original?.remark ?? "",
    minimumPercentage: String(original?.minimumPercentage ?? ""),
    maximumPercentage: String(original?.maximumPercentage ?? ""),
    gradePoint: String(original?.gradePoint ?? ""),
    isPass: original?.isPass ?? true,
    isActive: original?.isActive ?? true,
  });
  const payload: GradingScaleInput = {
    programId,
    grade: draft.grade.trim(),
    name: draft.name.trim(),
    remark: draft.remark.trim(),
    minimumPercentage: Number(draft.minimumPercentage),
    maximumPercentage: Number(draft.maximumPercentage),
    gradePoint: draft.gradePoint === "" ? null : Number(draft.gradePoint),
    isActive: draft.isActive,
    isPass: draft.isPass,
  };
  const other = list.filter((r) => id(r) !== id(original));
  const min = payload.minimumPercentage,
    max = payload.maximumPercentage;
  const filled = draft.minimumPercentage !== "" && draft.maximumPercentage !== "";
  const overlap = other.find(
    (r) => r.isActive && min <= Number(r.maximumPercentage) && max >= Number(r.minimumPercentage),
  );
  const problem = deleting
    ? ""
    : payload.grade && other.some((r) => r.grade.toLowerCase() === payload.grade.toLowerCase())
      ? "This grade already exists."
      : !filled
        ? ""
        : min < 0 || max > 100 || min > max
          ? "Enter a range from 0 to 100 with the minimum first."
          : overlap
            ? "This range overlaps grade " + overlap.grade + "."
            : "";
  const preview = gradingCoverage(deleting ? other : [...other, payload]);
  const mutation = useMutation({
    mutationFn: async () => {
      if (deleting) return deleteGradingScale(id(original));
      if (original) return updateGradingScale(id(original), payload);
      return createGradingScale(payload);
    },
    onSuccess: async (r) => {
      await client.invalidateQueries({ queryKey: ["grading-scales", programId] });
      toast.success(r.message || "Grades updated");
      close();
    },
  });
  const title = deleting
    ? "Delete grade " + original?.grade + "?"
    : original
      ? "Edit grade " + original.grade
      : "Add grade";
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !mutation.isPending) close();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{program} · Applies to all classes in this program.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!problem && !mutation.isPending) mutation.mutate();
          }}
        >
          {deleting ? (
            <p className="text-sm">
              This permanently removes the range {min}% – {max}%.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-sm font-medium">
              {(
                [
                  "grade",
                  "name",
                  "minimumPercentage",
                  "maximumPercentage",
                  "gradePoint",
                  "remark",
                ] as const
              ).map((key, i) => {
                const numeric = i >= 2 && i <= 4;
                return (
                  <label key={key} className="space-y-1">
                    {["Grade", "Name", "Minimum (%)", "Maximum (%)", "Grade points", "Remark"][i]}
                    <Input
                      required={i < 4}
                      type={numeric ? "number" : "text"}
                      min={numeric ? 0 : undefined}
                      max={numeric ? (i === 4 ? 999.99 : 100) : undefined}
                      step={numeric ? "0.01" : undefined}
                      value={draft[key]}
                      onChange={(e) => set({ ...draft, [key]: e.target.value })}
                    />
                  </label>
                );
              })}
              <label>
                Result
                <select
                  className="mt-1 block h-10 w-full rounded-lg border bg-white px-3"
                  value={draft.isPass ? "Pass" : "Fail"}
                  onChange={(e) => set({ ...draft, isPass: e.target.value === "Pass" })}
                >
                  <option>Pass</option>
                  <option>Fail</option>
                </select>
              </label>
              <label className="flex items-center gap-2 pt-5">
                <input
                  type="checkbox"
                  className="size-4 accent-emerald-600"
                  checked={draft.isActive}
                  onChange={(e) => set({ ...draft, isActive: e.target.checked })}
                />
                Active
              </label>
            </div>
          )}
          {problem ? (
            <Notice error>{problem}</Notice>
          ) : filled && !!preview.gaps.length ? (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Uncovered after saving · {ranges(preview.gaps)}
            </p>
          ) : null}
          {mutation.error && <Notice error>{mutation.error.message}</Notice>}
          <DialogFooter>
            <Button type="button" disabled={mutation.isPending} variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={deleting ? "destructive" : "default"}
              disabled={
                mutation.isPending ||
                !!problem ||
                (!deleting && (!payload.grade || !payload.name || !filled))
              }
            >
              {mutation.isPending ? "Saving…" : deleting ? "Delete Grade" : "Save Grade"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
