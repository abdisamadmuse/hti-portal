import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getMarkHistory } from "@/services/examMarkService";
import { id } from "@/lib/exam-api";
import { display } from "@/lib/exam-configuration";
import {
  components,
  pasteEdits,
  attendance,
  blankScores,
  type SheetRow,
  type Edits,
  type Draft,
} from "@/lib/marks-entry";
import type { ExamSubject, MarkStatus } from "@/types/exam-results";
import { Notice } from "../shared";

const tones: Record<string, string> = {
  Pass: "bg-emerald-50 text-emerald-800",
  Fail: "bg-red-50 text-red-700",
  Pending: "bg-amber-50 text-amber-800",
  Absent: "bg-orange-100 text-orange-800",
  Exempted: "bg-slate-100 text-slate-600",
};
type Props = {
  visible: SheetRow[];
  config: ExamSubject;
  locked: boolean;
  change: (patch: Edits) => void;
  editing: number[];
  edit: (key: number) => void;
  errors: Record<number, string>;
};
export function MarksGrid({ visible, config, locked, change, editing, edit, errors }: Props) {
  const cols = components(config);
  const [history, setHistory] = useState<SheetRow>();
  return (
    <div
      className="max-h-[62vh] overflow-auto"
      role="region"
      aria-label="Student marks"
      tabIndex={0}
    >
      <table className="w-full border-separate border-spacing-0 text-left text-xs tabular-nums [&_td]:border-b [&_td]:px-2 [&_td]:py-2 [&_th]:whitespace-nowrap [&_th]:px-2 [&_th]:py-3">
        <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600">
          <tr>
            <th className="sticky left-0 bg-slate-100">No. · Student / Admission</th>
            {cols.map((c) => (
              <th key={c.field}>
                {c.title} /{c.max}
              </th>
            ))}
            <th>Total /{display(config.totalMaxMarks)}</th>
            <th>%</th>
            <th>Result</th>
            <th>Attendance Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r, index) => {
            const { student: s, value: v } = r,
              key = id(s),
              editable = !locked && (!s.mark || editing.includes(key));
            const patch = (partial: Partial<Draft>) => change({ [key]: { ...v, ...partial } });
            const bg = r.dirty
              ? "bg-amber-50"
              : "bg-card group-hover:bg-slate-50 group-focus-within:bg-emerald-50";
            return (
              <tr
                key={key}
                className={
                  r.dirty ? "bg-amber-50" : "group hover:bg-slate-50 focus-within:bg-emerald-50"
                }
              >
                <td
                  className={
                    "sticky left-0 z-[1] w-36 min-w-32 max-w-72 border-r sm:min-w-60 lg:w-72 " + bg
                  }
                >
                  <div className="flex items-center gap-3">
                    <div className="hidden sm:block" aria-hidden="true">
                      <span className={"student-initials avatar-" + (index % 5)}>
                        {s.fullName
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join("")
                          .toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0 break-words">
                      <div className="font-semibold">
                        {index + 1}. {s.fullName}
                      </div>
                      <span className="mr-2 text-muted-foreground">{s.admissionNo}</span>
                      <span
                        className={
                          r.dirty
                            ? "text-amber-800"
                            : r.recorded
                              ? "text-emerald-700"
                              : "text-slate-500"
                        }
                      >
                        {r.dirty ? "Modified" : r.recorded ? "Saved" : "Pending"}
                      </span>
                    </div>
                  </div>
                  {errors[key] && (
                    <p role="alert" className="text-destructive">
                      {errors[key]}
                    </p>
                  )}
                </td>
                {cols.map((c, i) => {
                  const error = r.dirty && r.errors[c.field];
                  return (
                    <td key={c.field} className="min-w-28">
                      <Input
                        className="h-9 w-24 text-right aria-invalid:border-destructive"
                        inputMode="decimal"
                        autoComplete="off"
                        data-score={i}
                        aria-label={s.admissionNo + " " + c.title}
                        disabled={!editable || v.status !== "Present"}
                        aria-invalid={!!error}
                        value={v[c.field]}
                        onChange={(e) => patch({ [c.field]: e.target.value })}
                        onPaste={(e) => {
                          const text = e.clipboardData.getData("text/plain");
                          if (!/[\t\r\n]/.test(text)) return;
                          e.preventDefault();
                          try {
                            change(pasteEdits(text, visible, index, i, config));
                          } catch (err) {
                            toast.error((err as Error).message);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter" && e.key !== "Tab") return;
                          const el = e.currentTarget;
                          const inputs = Array.from(
                            el
                              .closest("table")!
                              .querySelectorAll<HTMLInputElement>("input[data-score]:enabled"),
                          ).filter((input) => e.key === "Tab" || input.dataset.score === String(i));
                          const next = inputs[inputs.indexOf(el) + (e.shiftKey ? -1 : 1)];
                          if (next || e.key === "Enter") e.preventDefault();
                          next?.focus();
                          next?.select();
                        }}
                      />
                      {error && <p className="mt-1 max-w-28 text-destructive">{error}</p>}
                    </td>
                  );
                })}
                <td className="font-semibold">{display(r.total)}</td>
                <td>{r.percentage == null ? "—" : display(r.percentage) + "%"}</td>
                <td>
                  <span
                    className={
                      "rounded-full px-2 py-1 font-medium " + (tones[r.result] ?? "bg-muted")
                    }
                  >
                    {r.result}
                  </span>
                  {r.dirty && <p className="mt-1 text-muted-foreground">Preview</p>}
                </td>
                <td>
                  <select
                    className="h-9 rounded-lg border bg-card px-2"
                    aria-label={s.admissionNo + " attendance"}
                    value={v.status}
                    disabled={!editable}
                    onChange={(e) => {
                      const status = e.target.value as MarkStatus;
                      if (
                        status !== "Present" &&
                        cols.some((c) => v[c.field].trim()) &&
                        !window.confirm(
                          "Clear entered marks and mark " + s.fullName + " as " + status + "?",
                        )
                      )
                        return;
                      patch(status === "Present" ? { status } : { ...blankScores, status });
                    }}
                  >
                    {attendance.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                  {r.errors.status && <p className="text-destructive">{r.errors.status}</p>}
                </td>
                <td>
                  {s.mark && (
                    <div className="flex min-w-36 flex-wrap gap-1">
                      {editable ? (
                        <>
                          <Input
                            className="h-8 min-w-44"
                            aria-label={s.admissionNo + " correction reason"}
                            placeholder="Correction reason"
                            value={v.reason}
                            onChange={(e) => patch({ reason: e.target.value })}
                          />
                          {r.reasonNeeded && (
                            <span className="text-destructive">Reason required</span>
                          )}
                        </>
                      ) : (
                        !locked && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!id(s.mark)}
                            onClick={() => edit(key)}
                          >
                            Edit Marks
                          </Button>
                        )
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!id(s.mark)}
                        onClick={() => setHistory(r)}
                      >
                        View History
                      </Button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {history && <History row={history} close={() => setHistory(undefined)} />}
    </div>
  );
}
function History({ row, close }: { row: SheetRow; close: () => void }) {
  const key = id(row.student.mark);
  const q = useQuery({
    queryKey: ["exams", "history", key],
    queryFn: () => getMarkHistory(key),
    retry: false,
  });
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent className="max-h-[85dvh] overflow-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Marks history</DialogTitle>
          <DialogDescription>
            {row.student.fullName} · {row.student.admissionNo}
          </DialogDescription>
        </DialogHeader>
        {q.error ? (
          <Notice error>{q.error.message}</Notice>
        ) : !q.data ? (
          <Notice>Loading history…</Notice>
        ) : !q.data.data.length ? (
          <Notice>No corrections recorded.</Notice>
        ) : (
          q.data.data.map((h) => {
            const date = h.editedAt || h.createdAt;
            return (
              <div className="space-y-2 rounded-xl border p-3 text-sm" key={id(h)}>
                <div className="flex flex-wrap justify-between text-xs text-muted-foreground">
                  {h.editor?.fullName && <strong>{h.editor.fullName}</strong>}
                  {date && <span>{new Date(date).toLocaleString()}</span>}
                </div>
                {h.reason && <p>{h.reason}</p>}
                <div className="grid grid-cols-3 gap-1 tabular-nums">
                  <strong>Marks</strong>
                  <strong>Previous</strong>
                  <strong>Updated</strong>
                  {(
                    [
                      ["Exam / Theory", h.oldTheoryMark, h.newTheoryMark],
                      ["Practical", h.oldPracticalMark, h.newPracticalMark],
                      ["Monthly", h.oldMonthlyAssessmentMark, h.newMonthlyAssessmentMark],
                      ["Total", h.oldTotalMark, h.newTotalMark],
                    ] as const
                  ).map(([name, from, to]) =>
                    from == null && to == null ? null : (
                      <div className="contents" key={name}>
                        <span>{name}</span>
                        <span>{display(from)}</span>
                        <span>{display(to)}</span>
                      </div>
                    ),
                  )}
                </div>
              </div>
            );
          })
        )}
      </DialogContent>
    </Dialog>
  );
}
