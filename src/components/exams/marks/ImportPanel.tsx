import { useState, useRef } from "react";
import { Link, useBlocker } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Download, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api";
import {
  validatePreview,
  fileProblem,
  checkSection,
  type Preview,
  type ImportContext,
} from "@/lib/marks-import";
import { annualTerms } from "@/lib/annual-marks";
import * as api from "@/services/examMarkService";
import { Notice } from "../shared";
import { Counts, ImportPreview, PreviewCounts } from "./ImportPreview";

export function TemplateButton({
  context: c,
  disabled,
}: {
  context: ImportContext;
  disabled: boolean;
}) {
  const [busy, set] = useState(false);
  async function download() {
    set(true);
    try {
      const { blob, headers } = await (c.mode === "single"
        ? api.downloadMarksTemplate(c)
        : c.mode === "class"
          ? api.downloadClassMarksTemplate(c)
          : api.downloadAnnualMarksTemplate({
              academicYearId: c.academicYearId,
              classId: c.classId,
              classSectionId: c.classSectionId,
              term1ExamId: c.term1ExamId,
              term2ExamId: c.term2ExamId,
            }));
      const link = document.createElement("a");
      const workbook =
        c.mode === "class"
          ? await (await import("@/lib/class-template")).compactClassTemplate(blob)
          : blob;
      const url = URL.createObjectURL(workbook);
      link.href = url;
      link.download =
        headers.get("content-disposition")?.match(/filename="?([^";]+\.xlsx)/i)?.[1] ??
        "HTI-" + c.mode + "-marks.xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <Button variant="outline" disabled={disabled || busy} onClick={() => void download()}>
      <Download />
      {busy ? "Downloading…" : "Download Excel Template"}
    </Button>
  );
}
const requests = {
  single: [api.previewExcelMarksImport, api.confirmExcelMarksImport],
  class: [api.previewClassMarksImport, api.confirmClassMarksImport],
  annual: [api.previewAnnualMarksImport, api.importAnnualMarks],
} as const;
type Receipt = Awaited<ReturnType<(typeof requests)[keyof typeof requests][1]>>;
export function ImportPanel({
  context: c,
  names,
  download,
  open,
  onBusy,
}: {
  context: ImportContext;
  names: string;
  download: boolean;
  open: boolean;
  onBusy: (b: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview>();
  const [approved, setApproved] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const [drag, setDrag] = useState(false);
  useBlocker({ disabled: !busy, shouldBlockFn: () => busy, enableBeforeUnload: busy });
  function reset() {
    setPreview(undefined);
    setError("");
    setApproved(false);
    setReceipt(undefined);
    setFile(undefined);
    setDialog(false);
  }
  function choose(files: File[]) {
    if (busy || !open) return;
    reset();
    const issue = fileProblem(files);
    if (issue) setError(issue);
    else setFile(files[0]);
  }
  async function run(confirm: boolean) {
    if (
      !file ||
      !open ||
      busy ||
      (confirm && (!dialog || !approved || !preview || validatePreview(preview, c)))
    )
      return;
    setBusy(true);
    onBusy(true);
    setError("");
    setApproved(false);
    try {
      if (!confirm) {
        setPreview(undefined);
        const data = await requests[c.mode][0](file);
        setPreview(data);
        const problem = validatePreview(data, c);
        if (problem) throw Error(problem);
        if (c.mode === "annual") await checkSection(file, c.classSectionId);
        setApproved(true);
      } else {
        const data = await requests[c.mode][1](file);
        if (
          !data?.summary ||
          ("valid" in data && data.valid === false) ||
          ("errors" in data && Array.isArray(data.errors) && data.errors.length)
        )
          throw Error(data?.message || "Import was not confirmed by the server.");
        setReceipt(data);
        setPreview(undefined);
        toast.success(data.message || "Marks imported.");
        await client.invalidateQueries({ queryKey: ["exams"] });
      }
    } catch (e) {
      const details = e instanceof ApiError ? (e.details as Preview) : undefined;
      if (
        details &&
        typeof details === "object" &&
        ("terms" in details || Array.isArray(details.errors))
      )
        setPreview(details);
      setError((e as Error).message);
    } finally {
      setDialog(false);
      setBusy(false);
      onBusy(false);
    }
  }
  if (receipt)
    return (
      <Card className="space-y-4 p-5">
        <h3 className="font-semibold text-emerald-700">{receipt.message || "Marks imported"}</h3>
        {"terms" in receipt.summary ? (
          annualTerms(receipt.summary.terms).map(({ label, data }) => (
            <div key={label}>
              <strong>{label}</strong>
              <Counts value={data.summary ?? data} />
            </div>
          ))
        ) : (
          <Counts value={receipt.summary} />
        )}
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link
              to="/exams/marks-entry"
              search={{ examId: c.examId, classId: c.classId, subjectId: c.subjectId || undefined }}
            >
              View Marks
            </Link>
          </Button>
          {c.mode === "annual" && (
            <Button asChild variant="outline">
              <Link to="/exams/marks-entry" search={{ examId: c.term2ExamId, classId: c.classId }}>
                View Term 2 Marks
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={reset}>
            Import Another File
          </Button>
        </div>
      </Card>
    );
  return (
    <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card className="student-table-card flex min-w-0 flex-col items-start justify-center gap-4 bg-gradient-to-br from-white to-emerald-50/60 p-5">
        <div>
          <h3 className="mb-2 flex items-center gap-2 font-semibold">
            <span className="student-initials avatar-0 text-sm">1</span>Download Template
          </h3>
          <p className="text-sm text-muted-foreground">
            Use the official workbook for the selected examination and class.
          </p>
        </div>
        <TemplateButton context={c} disabled={!download || busy} />
      </Card>
      <Card className="student-table-card min-w-0 space-y-3 p-4">
        <h3 className="flex items-center gap-2 font-semibold">
          <span className="student-initials avatar-1 text-sm">2</span>Upload and Validate
        </h3>
        <input
          ref={input}
          className="hidden"
          type="file"
          accept=".xlsx"
          onChange={(e) => {
            if (e.target.files?.length) choose(Array.from(e.target.files));
            e.target.value = "";
          }}
        />
        <div
          className={
            "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed p-5 text-center text-sm " +
            (drag
              ? "border-primary bg-emerald-50"
              : "border-slate-200 bg-slate-50 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40")
          }
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            choose(Array.from(e.dataTransfer.files));
          }}
        >
          <span className="grid size-11 place-items-center rounded-2xl bg-emerald-100 text-primary">
            <UploadCloud className="size-6" />
          </span>
          <strong>Drag and drop an Excel workbook here</strong>
          <span className="text-xs text-muted-foreground">One .xlsx file · 10 MB maximum</span>
          <Button
            size="sm"
            disabled={!open || busy}
            variant="outline"
            onClick={() => input.current?.click()}
          >
            Browse File
          </Button>
        </div>
        {file && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="break-all">
              {file.name} · {(file.size / 1024).toFixed(1)} KB
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Remove file"
              disabled={busy}
              onClick={reset}
            >
              <X />
            </Button>
            <Button className="ml-auto" disabled={busy || !open} onClick={() => void run(false)}>
              {busy && !dialog ? "Validating…" : "Validate File"}
            </Button>
          </div>
        )}
        {error && <Notice error>{error}</Notice>}
      </Card>
      <Card className="student-table-card min-w-0 space-y-4 p-4 lg:col-span-2">
        <h3 className="flex items-center gap-2 border-b pb-3 font-semibold">
          <span className="student-initials avatar-2 text-sm">3</span>Review and Confirm
        </h3>
        {preview ? (
          <ImportPreview preview={preview} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Validate your workbook to review marks and errors.
          </p>
        )}
        <Button disabled={!open || !approved || busy} onClick={() => setDialog(true)}>
          Confirm Import
        </Button>
      </Card>
      <Dialog
        open={dialog}
        onOpenChange={(v) => {
          if (!busy) setDialog(v);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Import official marks?</DialogTitle>
            <DialogDescription>{names}</DialogDescription>
          </DialogHeader>
          {preview && <PreviewCounts preview={preview} />}
          <p className="text-sm text-amber-800">
            Existing marks may be updated. Confirm that you have reviewed the workbook.
          </p>
          <DialogFooter>
            <Button disabled={busy} variant="outline" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button disabled={busy || !open || !approved} onClick={() => void run(true)}>
              {busy ? "Importing…" : "Import Marks"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
