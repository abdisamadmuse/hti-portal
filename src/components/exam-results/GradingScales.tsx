import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Scale, Plus, Pencil, Trash2, CircleCheck, AlertTriangle, RefreshCw } from "lucide-react";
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
import { ExamHeading, Notice, Grid } from "../exams/shared";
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
import { Badge } from "./common";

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
  const list = rows(scales.data).filter((r) => id(r.programId) === programId);
  const coverage = gradingCoverage(list);
  const error = programs.error ?? scales.error;
  const active = list.filter((r) => r.isActive);
  const failing = active.filter((r) => !r.isPass);
  return (
    <div className="students-page min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ExamHeading icon={Scale} title="Grading Scales">
          Set the percentage range and pass or fail decision for each grade.
        </ExamHeading>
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
        <section className="student-table-card flex flex-wrap items-center justify-between gap-3 border bg-card p-4">
          <div>
            <h3 className="font-semibold">Program</h3>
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
          <div
            className={
              "flex items-start gap-3 rounded-xl border p-4 text-sm " +
              (coverage.complete
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-950")
            }
          >
            {coverage.complete ? (
              <CircleCheck className="size-5 shrink-0" />
            ) : (
              <AlertTriangle className="size-5 shrink-0" />
            )}
            <div className="space-y-1">
              <strong>
                {coverage.complete
                  ? "All scores from 0% to 100% have one grade"
                  : "Check the active grade ranges"}
              </strong>
              {!!coverage.gaps.length && <p>Scores without a grade · {ranges(coverage.gaps)}</p>}
              {!!coverage.overlaps.length && (
                <p>Overlapping scores · {ranges(coverage.overlaps)}</p>
              )}
              {!coverage.complete && (
                <p>
                  Each percentage must match exactly one active grade before all results can be
                  calculated.
                </p>
              )}
            </div>
          </div>
          <div className="student-table-card overflow-hidden border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
              <h3 className="font-semibold">{current.name} grades</h3>
              <span className="text-sm text-muted-foreground">
                {active.length} active · {active.length - failing.length} pass · {failing.length}{" "}
                fail
              </span>
            </div>
            {!!active.length && !failing.length && (
              <p className="border-b bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Every active grade is marked as Pass. Check the result for the lowest grade.
              </p>
            )}
            {!list.length ? (
              <Notice>No grades configured for this program.</Notice>
            ) : (
              <Grid
                className="text-sm tabular-nums"
                heads={[
                  "Grade",
                  "Minimum",
                  "Maximum",
                  "Result",
                  "Points",
                  "Remark",
                  "Status",
                  ...(manage ? ["Actions"] : []),
                ]}
              >
                {list.map((row) => (
                  <TableRow key={id(row)}>
                    <Cell>
                      <span className="mr-2 inline-grid size-9 place-items-center rounded-xl bg-emerald-50 font-bold text-emerald-800">
                        {row.grade}
                      </span>
                      {row.name}
                    </Cell>
                    <Cell>{Number(row.minimumPercentage).toFixed(2)}%</Cell>
                    <Cell>{Number(row.maximumPercentage).toFixed(2)}%</Cell>
                    <Cell>
                      <Badge value={row.isPass ? "Pass" : "Fail"} />
                    </Cell>
                    <Cell>{row.gradePoint ?? "—"}</Cell>
                    <Cell>{row.remark || "—"}</Cell>
                    <Cell>{row.isActive ? "Active" : "Inactive"}</Cell>
                    {manage && (
                      <Cell>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={"Edit " + row.grade}
                          onClick={() => setOperation({ kind: "edit", row })}
                        >
                          <Pencil />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={"Delete " + row.grade}
                          onClick={() => setOperation({ kind: "delete", row })}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      </Cell>
                    )}
                  </TableRow>
                ))}
              </Grid>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Both limits are included. Use up to two decimal places. To update existing results,
            recalculate the affected classes in Review &amp; Publish.
          </p>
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
