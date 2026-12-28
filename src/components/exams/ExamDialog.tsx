import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { Exam } from "@/types/exam-results";
import {
  id,
  options,
  saveDraft,
  syncExam,
  transition,
  types,
  type Action,
  type Catalog,
} from "@/lib/exam-api";
import { PickField, Notice } from "./shared";
import { ExamDetails } from "./ExamDetails";

export type Selection = { action: "Create Exam"; exam?: never } | { action: Action; exam: Exam };
export function ExamDialog({
  selection,
  refs,
  year,
  close,
  saved,
}: {
  selection: Selection;
  refs: Catalog;
  year: string;
  close: () => void;
  saved: () => void;
}) {
  const { exam, action } = selection;
  const client = useQueryClient();
  const form = action === "Create Exam" || action === "Edit Exam";
  const view = action === "View Details" || action === "Check Readiness";
  const [academic, setAcademic] = useState(
    exam ? String(id(exam.academicYearId)) : year === "all" ? "" : year,
  );
  const [term, setTerm] = useState(exam ? String(id(exam.termId)) : "");
  const [name, setName] = useState(exam?.name ?? "");
  const [type, setType] = useState<string>(exam?.examType ?? "");
  const [start, setStart] = useState(exam?.startDate?.slice(0, 10) ?? "");
  const [end, setEnd] = useState(exam?.endDate?.slice(0, 10) ?? "");
  const terms = refs.terms.filter((t) => id(t.academicYearId) === Number(academic));
  const mutation = useMutation({
    mutationFn: async () => {
      if (!form && exam) return transition(exam, action);
      return saveDraft(exam, refs, { academic, term, name, type, start, end });
    },
    onSuccess: (result) => {
      syncExam(client, result);
      toast.success(result.message || "Exam changes saved.");
      saved();
    },
    onError: (err) => toast.error(err.message),
  });
  const pending = mutation.isPending;
  const destructive = action === "Delete Exam" || action === "Unpublish Results";
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !pending) close();
      }}
    >
      <DialogContent
        className={"max-h-[90dvh] overflow-y-auto " + (view ? "sm:max-w-3xl" : "sm:max-w-lg")}
      >
        <DialogHeader className="border-b pb-4 text-left">
          <DialogTitle>{action}</DialogTitle>
          <DialogDescription className="break-words">
            {form
              ? exam
                ? "Edit the draft examination."
                : "New exams start in Draft. Fields marked * are required."
              : view
                ? exam?.name
                : "Confirm “" + action + "” for " + exam?.name + "?"}
          </DialogDescription>
        </DialogHeader>
        {view && exam ? (
          <ExamDetails examId={id(exam)} refs={refs} />
        ) : (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!pending) mutation.mutate();
            }}
          >
            {form ? (
              <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
                <PickField
                  title="Academic Year *"
                  items={options(refs.years)}
                  value={academic}
                  onChange={(v) => {
                    setAcademic(v);
                    setTerm("");
                  }}
                />
                <PickField
                  title="Term *"
                  items={options(terms)}
                  value={term}
                  disabled={!academic}
                  onChange={setTerm}
                />
                {academic && !terms.length && (
                  <p className="text-sm text-muted-foreground sm:col-span-2">
                    No terms available for this academic year.
                  </p>
                )}
                <label className="space-y-1.5 text-sm font-medium sm:col-span-2">
                  <span>Exam Name *</span>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <div className="sm:col-span-2">
                  <PickField title="Exam Type *" items={types} value={type} onChange={setType} />
                </div>
                <label className="min-w-0 space-y-1.5 text-sm font-medium">
                  <span>Start Date</span>
                  <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
                </label>
                <label className="min-w-0 space-y-1.5 text-sm font-medium">
                  <span>End Date</span>
                  <Input
                    type="date"
                    min={start || undefined}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
              </fieldset>
            ) : (
              <p className="text-sm">
                {action === "Delete Exam"
                  ? "This permanently deletes the draft exam."
                  : action === "Unpublish Results"
                    ? "Published results will no longer be visible."
                    : action === "Open Exam"
                      ? "Opening this examination will lock subject configurations and enable marks entry. Please confirm that the selected subjects and assessment settings are correct."
                      : "Current status — " + exam?.status}
              </p>
            )}
            {mutation.error && <Notice error>{mutation.error.message}</Notice>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={pending} onClick={close}>
                Cancel
              </Button>
              <Button
                variant={destructive ? "destructive" : "default"}
                type="submit"
                disabled={pending}
              >
                {pending ? "Saving…" : action === "Edit Exam" ? "Save Changes" : action}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
