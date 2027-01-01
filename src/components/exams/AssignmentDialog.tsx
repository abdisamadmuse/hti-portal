import { AssessmentFields } from "@/components/AssessmentFields";
import { differentMode, modeMismatch } from "@/lib/exam-configuration";
import { classLabel } from "@/lib/exam-configuration";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCoreSubjects } from "@/lib/subjects-api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { id, label, rows } from "@/lib/exam-api";
import {
  assignmentCatalog,
  eligible,
  payload,
  plan,
  savePlans,
  validate,
  type Settings,
  type Outcome,
  type Plan,
} from "@/lib/exam-configuration";
import { createExamSubject, getExamSubjects } from "@/services/examSubjectService";
import type { SchoolClass } from "@/lib/types";
import { Modal, type Workspace } from "./ConfigurationFields";
import { Notice, PickField } from "./shared";

export function AssignmentDialog({
  w,
  target,
  copy,
}: {
  w: Workspace;
  target: SchoolClass;
  copy: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [chosen, setChosen] = useState<Record<number, Settings>>({});
  const [dest, setDest] = useState<number[]>([]);
  const [review, setReview] = useState(false);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState<Outcome[]>([]);
  const [attempted, setAttempted] = useState<Plan[]>([]);
  const [error, setError] = useState("");
  const year = id(w.exam.academicYearId);
  const source = w.list.filter((a) => id(a.classId) === id(target));
  const assigned = new Set(source.map((a) => id(a.subjectId)));
  const departmentId = id(target.departmentId);
  const core = useQuery({
    queryKey: ["exams", "subjects", "core", departmentId],
    queryFn: () => getCoreSubjects(departmentId),
    enabled: !!departmentId,
    retry: false,
  });
  const subjects = assignmentCatalog(w.subjects, rows(core.data), departmentId);
  const available = subjects.filter((s) => eligible(s, target, year));
  const coreCount = available.filter((s) => s.subjectType === "Core").length;
  const loading = !!departmentId && core.isPending;
  const choices = available.filter(
    (s) =>
      (filter === "all" || (filter === "new" ? !assigned.has(id(s)) : s.subjectType === filter)) &&
      (s.code + " " + s.name).toLowerCase().includes(search.toLowerCase().trim()),
  );
  const targets = w.classes.filter(
    (c) => c.isActive && id(c) !== id(target) && id(c.academicYearId) === year,
  );
  const entries = Object.entries(chosen);
  const find = (key: number) => subjects.find((s) => id(s) === key);
  const plans = copy
    ? targets
        .filter((t) => dest.includes(id(t)))
        .flatMap((t) =>
          source.map((a) => plan(t, id(a.subjectId), a, find(id(a.subjectId)), year, w.list)),
        )
    : entries.map(([key, c]) => plan(target, Number(key), c, find(Number(key)), year, w.list));
  const valid = plans.filter((p) => !p.reason);
  const title = (p: Plan) =>
    classLabel(p.target) + " · " + (find(p.subjectId)?.name ?? label(p.subjectId, w.subjects));
  const failed = results.filter((r) => r.state === "failed");
  const duplicates = results.filter((r) => r.state === "duplicate").length;
  const locked = w.exam.status !== "Draft";
  async function submit(retry = false) {
    if (progress || locked) return;
    const batch = retry
      ? attempted
          .filter((p) => failed.some((r) => r.key === p.key))
          .map((p) => ({ ...p, settings: copy ? p.settings : chosen[p.subjectId] }))
      : copy
        ? valid
        : plans;
    if (!batch.length) return;
    setProgress("Checking assignments…");
    setError("");
    try {
      const latest = rows(await getExamSubjects(id(w.exam)));
      const ready = batch.map((p) =>
        plan(p.target, p.subjectId, p.settings, find(p.subjectId), year, latest),
      );
      if (!retry) setAttempted(batch);
      let stop = "";
      const mismatches = new Set<string>();
      const next = await savePlans(
        ready,
        async (p) => {
          if (stop) throw Error(stop);
          try {
            const response = await createExamSubject(id(w.exam), {
              classId: id(p.target),
              subjectId: p.subjectId,
              ...payload(p.settings),
            });
            if (differentMode(response.data, p.settings)) mismatches.add(p.key);
          } catch (err) {
            if (
              err instanceof ApiError &&
              ([401, 403].includes(err.status) || /draft|locked/i.test(err.message))
            )
              stop = err.message;
            throw err;
          }
        },
        (n) => setProgress("Saving " + n + " of " + ready.length + " subjects…"),
      );
      for (const row of next)
        if (mismatches.has(row.key)) {
          row.state = "warning";
          row.message = modeMismatch;
        }
      const combined = retry ? [...results.filter((r) => r.state !== "failed"), ...next] : next;
      setResults(combined);
      if (stop) toast.error(stop);
      else if (combined.some((r) => r.state === "failed"))
        toast.error("Some assignments failed. Review the errors below.");
      else if (combined.some((r) => r.state === "warning")) toast.warning(modeMismatch);
      else
        toast.success(combined.filter((r) => r.state === "saved").length + " assignments saved.");
      await w.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setProgress("");
    }
  }
  const done = !!results.length;
  const invalid = plans.some((p) => !validate(p.settings).valid);
  return (
    <Modal
      title={copy ? "Copy Configuration" : "Add Exam Subjects"}
      w={w}
      target={target}
      busy={!!progress}
    >
      <section className="space-y-4">
        <div className="flex gap-2" aria-label={review ? "Step 2 of 2" : "Step 1 of 2"}>
          <div className="h-1.5 flex-1 rounded-full bg-primary" />
          <div className={"h-1.5 flex-1 rounded-full " + (review ? "bg-primary" : "bg-muted")} />
        </div>
        {copy ? (
          <>
            <p className="text-sm">
              Copy from <strong>{target.name}</strong> to the selected classes. Existing assignments
              are never overwritten.
            </p>
            {!review && (
              <div className="grid max-h-52 gap-2 overflow-auto sm:grid-cols-2">
                {targets.map((t) => (
                  <label
                    key={id(t)}
                    className="flex items-center gap-2 rounded-lg border p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={dest.includes(id(t))}
                      onChange={(e) =>
                        setDest(
                          e.target.checked ? [...dest, id(t)] : dest.filter((n) => n !== id(t)),
                        )
                      }
                    />
                    {label(t.departmentId, w.departments)} · {classLabel(t)}
                  </label>
                ))}
                {!targets.length && <Notice>No other active classes available.</Notice>}
              </div>
            )}
            {!done && plans.length > 0 && (
              <>
                <p className="text-sm font-medium">
                  {valid.length} to copy · {plans.length - valid.length} skipped ·{" "}
                  {plans.filter((p) => p.reason === "Already Assigned").length} duplicates ·{" "}
                  {plans.filter((p) => p.reason && p.reason !== "Already Assigned").length}{" "}
                  incompatible or invalid
                </p>
                <ul className="max-h-60 divide-y overflow-auto text-sm">
                  {plans.map((p) => (
                    <li key={p.key} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>{title(p)}</span>
                      <span className={p.reason ? "text-amber-700" : "text-emerald-700"}>
                        {p.reason ||
                          "Copy · " +
                            validate(p.settings).total +
                            " maximum · Pass " +
                            p.settings.passMark +
                            (p.settings.isActive ? "" : " · Inactive")}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : !review ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>1 · Select subjects</strong>
              <span className="text-sm">{entries.length} selected</span>
            </div>
            {loading ? (
              <Notice>Loading department subjects…</Notice>
            ) : core.isError ? (
              <Notice error>
                Could not load department subjects. Showing the available catalog.{" "}
                <button className="underline" onClick={() => void core.refetch()}>
                  Retry
                </button>
              </Notice>
            ) : !coreCount ? (
              <Notice>No active Core subjects found for this department.</Notice>
            ) : (
              <p className="text-sm text-muted-foreground">
                {available.length - coreCount} General · {coreCount} Core
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
              <Input
                aria-label="Find subject"
                placeholder="Search subject name or code"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <PickField
                title="Subject filter"
                value={filter}
                onChange={setFilter}
                all="All Subjects"
                items={{ General: "General Subjects", Core: "Core Subjects", new: "Not Assigned" }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => {
                  const next = { ...chosen };
                  for (const s of choices) if (!assigned.has(id(s))) next[id(s)] ??= { ...s };
                  setChosen(next);
                }}
              >
                Select All Eligible Subjects
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setChosen({})}>
                Clear Selection
              </Button>
            </div>
            <div className="max-h-[44vh] divide-y overflow-auto">
              {choices.map((s) => {
                const key = id(s),
                  exists = assigned.has(key);
                return (
                  <label key={key} className="flex items-center gap-3 py-3 text-sm">
                    <input
                      type="checkbox"
                      checked={!!chosen[key]}
                      disabled={exists}
                      onChange={(e) => {
                        const next = { ...chosen };
                        if (e.target.checked) next[key] = { ...s };
                        else delete next[key];
                        setChosen(next);
                      }}
                    />
                    <span className="flex-1">
                      {s.code} · {s.name}
                      <span className="block text-xs text-muted-foreground">
                        {s.subjectType} ·{" "}
                        {[
                          s.hasTheory && (s.hasPractical ? "Theory" : "Exam Marks"),
                          s.hasPractical && "Practical",
                          s.hasMonthlyAssessment && "Monthly",
                        ]
                          .filter(Boolean)
                          .join(" / ")}
                      </span>
                    </span>
                    {exists && (
                      <span className="text-xs text-muted-foreground">
                        Already Assigned
                        {!source.find((a) => id(a.subjectId) === key)?.isActive
                          ? " · Reactivate in table"
                          : ""}
                      </span>
                    )}
                  </label>
                );
              })}
              {!loading && !choices.length && (
                <Notice>No eligible subjects match this selection.</Notice>
              )}
            </div>
          </>
        ) : (
          <>
            <strong>2 · Review assessment configuration</strong>
            <p className="text-sm text-muted-foreground">
              These settings apply only to this examination and class. Subject defaults stay
              unchanged.
            </p>
            {entries.map(([key, v]) => {
              const s = find(Number(key));
              if (done && !failed.some((r) => r.key === id(target) + ":" + key)) return null;
              return (
                <fieldset
                  disabled={!!progress}
                  key={key}
                  className="min-w-0 space-y-3 rounded-xl border p-4"
                >
                  <h3 className="font-semibold">
                    {s?.code} · {s?.name} · {s?.subjectType}
                  </h3>
                  {s && !validate(s).valid && !validate(v).valid && (
                    <p className="text-sm text-amber-700">
                      Assessment defaults are missing. Enter the required maximum marks and pass
                      mark before saving.
                    </p>
                  )}
                  <AssessmentFields
                    core={s?.subjectType === "Core"}
                    value={v}
                    onChange={(c) => setChosen({ ...chosen, [key]: c })}
                  />
                </fieldset>
              );
            })}
          </>
        )}
        {review && copy && !done && (
          <p className="text-sm font-medium">
            Confirm copying the eligible assignments and their saved assessment settings.
          </p>
        )}
        {progress && (
          <p role="status" className="text-sm font-semibold text-primary">
            {progress}
          </p>
        )}
        {error && <Notice error>{error}</Notice>}
        {done && (
          <div role="status" className="rounded-xl bg-muted p-4 text-sm">
            <strong>
              {results.filter((r) => r.state === "saved").length} successfully assigned ·{" "}
              {failed.length} failed · {duplicates} already assigned{" "}
              {results.some((r) => r.state === "warning") &&
                " / " +
                  results.filter((r) => r.state === "warning").length +
                  " saved with different settings"}
            </strong>
            {results
              .filter((r) => r.state !== "saved")
              .map((r) => (
                <p key={r.key} className="mt-2">
                  {title(attempted.find((p) => p.key === r.key)!)} — {r.message}
                </p>
              ))}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {review && !done && (
            <Button variant="outline" disabled={!!progress} onClick={() => setReview(false)}>
              Back
            </Button>
          )}
          {done && (
            <Button variant="outline" disabled={!!progress} onClick={w.close}>
              Done
            </Button>
          )}
          {!review ? (
            <Button
              disabled={loading || (copy ? !valid.length : !entries.length)}
              onClick={() => setReview(true)}
            >
              {copy ? "Review Copy" : "Review Selected Subjects"}
            </Button>
          ) : (
            (!done || failed.length > 0) && (
              <Button
                disabled={locked || !!progress || (!copy && invalid)}
                onClick={() => void submit(done)}
              >
                {done ? "Retry Failed Assignments" : copy ? "Confirm Copy" : "Save Assignments"}
              </Button>
            )
          )}
        </div>
      </section>
    </Modal>
  );
}
