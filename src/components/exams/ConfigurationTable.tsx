import { AssessmentFields } from "@/components/AssessmentFields";
import { differentMode, modeMismatch } from "@/lib/exam-configuration";
import { DataTablePagination, DataTableToolbar } from "@/components/DataTableControls";
import { Card } from "@/components/ui/card";
import { classLabel, subjectInfo } from "@/lib/exam-configuration";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { MoreHorizontal, Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
  TableFooter,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { id, label } from "@/lib/exam-api";
import { marksColumns } from "@/lib/exam-assessment";
import {
  payload,
  validate,
  display,
  percentage,
  totals,
  type Settings,
} from "@/lib/exam-configuration";
import {
  getExamSubjectById,
  updateExamSubject,
  deleteExamSubject,
} from "@/services/examSubjectService";
import type { SchoolClass } from "@/lib/types";
import type { ExamSubject } from "@/types/exam-results";
import { Modal, Stats, type Workspace } from "./ConfigurationFields";
import { Notice } from "./shared";

type RowAction =
  "View Details" | "Edit Configuration" | "Activate" | "Deactivate" | "Remove Subject";
type Selection = { record: ExamSubject; action: RowAction };
export function ConfigurationTable({
  w,
  target,
  add,
  copy,
}: {
  w: Workspace;
  target: SchoolClass;
  add: () => void;
  copy: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selection, select] = useState<Selection>();
  const list = w.list.filter((a) => id(a.classId) === id(target));
  const filtered = list.filter((a) => {
    const s = subjectInfo(a, w.subjects);
    return (s.name + " " + s.code).toLowerCase().includes(search.toLowerCase().trim());
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const editable = w.exam.status === "Draft";
  const sums = totals(list);
  const columns = marksColumns(list);
  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">{classLabel(target)}</h3>
          <p className="text-xs text-muted-foreground">
            {label(target.departmentId, w.departments)} · {list.length}{" "}
            {list.length === 1 ? "assignment" : "assignments"}
          </p>
        </div>
        {editable && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!list.length} onClick={copy}>
              <Copy />
              Copy Configuration
            </Button>
            <Button size="sm" onClick={add} disabled={!target.isActive}>
              <Plus />
              Add Subjects
            </Button>
          </div>
        )}
      </div>
      <Stats
        values={{
          "Total subjects": new Set(list.map((a) => id(a.subjectId))).size,
          [columns.first]: sums[0],
          ...(columns.separate ? { Practical: sums[1] } : {}),
          "Monthly max": sums[2],
          "Total max": sums[3],
        }}
      />
      <Card className="student-table-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
          <h3 className="font-semibold">
            Subjects <span className="text-muted-foreground">({filtered.length})</span>
          </h3>
          <p className="text-xs text-muted-foreground">Totals include active assignments only.</p>
        </div>
        <DataTableToolbar
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search subject name or code"
        >
          <Button
            variant="ghost"
            className="text-muted-foreground"
            disabled={!search}
            onClick={() => {
              setSearch("");
              setPage(1);
            }}
          >
            Reset
          </Button>
        </DataTableToolbar>
        {!filtered.length ? (
          <Notice>
            {list.length ? "No matching subjects." : "No subjects configured for this class."}
          </Notice>
        ) : (
          <Table className="student-directory assignment-directory whitespace-nowrap text-xs tabular-nums [&_td]:px-2 [&_th]:px-2">
            <TableHeader>
              <TableRow>
                {[
                  "Code",
                  "Subject",
                  "Type",
                  columns.first,
                  ...(columns.separate ? ["Practical"] : []),
                  "Monthly",
                  "Total",
                  "Pass Mark",
                  "Pass %",
                  "Status",
                  "Actions",
                ].map((h, i) => (
                  <TableHead
                    key={h}
                    className={
                      h === "Actions"
                        ? "sticky right-0 bg-muted"
                        : i > 2 && h !== "Status"
                          ? "text-right"
                          : ""
                    }
                  >
                    {h.includes(" ") ? (
                      <>
                        {h.split(" ")[0]}
                        <br />
                        {h.split(" ")[1]}
                      </>
                    ) : (
                      h
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice((current - 1) * pageSize, current * pageSize).map((a) => {
                const s = subjectInfo(a, w.subjects);
                const actions: RowAction[] = ["View Details"];
                if (editable)
                  actions.push(
                    "Edit Configuration",
                    a.isActive ? "Deactivate" : "Activate",
                    "Remove Subject",
                  );
                return (
                  <TableRow key={id(a)}>
                    <TableCell>{s.code}</TableCell>
                    <TableCell className="min-w-28 max-w-48 whitespace-normal font-medium">
                      <button
                        className="text-left font-semibold hover:text-primary hover:underline"
                        onClick={() => select({ record: a, action: "View Details" })}
                      >
                        {s.name}
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={
                          s.subjectType === "Core"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-violet-50 text-violet-700"
                        }
                      >
                        {s.subjectType}
                      </Badge>
                    </TableCell>
                    {columns.components.map(([flag, key, , , title]) => (
                      <TableCell
                        data-label={
                          flag === "hasTheory"
                            ? a.hasPractical
                              ? "Theory"
                              : "Exam Marks"
                            : title === "Monthly Assessment"
                              ? "Monthly"
                              : title
                        }
                        key={key}
                        className="text-right"
                      >
                        {a[flag] ? display(a[key]) : "—"}
                      </TableCell>
                    ))}
                    <TableCell data-label="Total max" className="text-right font-semibold">
                      {display(a.totalMaxMarks)}
                    </TableCell>
                    <TableCell data-label="Pass mark" className="text-right">
                      {display(a.passMark)}
                    </TableCell>
                    <TableCell data-label="Pass %" className="text-right">
                      {percentage(a, Number(a.totalMaxMarks))}
                    </TableCell>
                    <TableCell className="configuration-status">
                      <Badge
                        variant="secondary"
                        className={a.isActive ? "bg-emerald-50 text-emerald-700" : ""}
                      >
                        {a.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="sticky right-0 bg-card">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={"Actions for " + s.name}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {actions.map((action) => (
                            <DropdownMenuItem
                              key={action}
                              className={action === "Remove Subject" ? "text-destructive" : ""}
                              onSelect={() => select({ record: a, action })}
                            >
                              {action}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Active class totals</TableCell>
                {sums
                  .filter((_, index) => index !== 1 || columns.separate)
                  .map((n, i) => (
                    <TableCell className="text-right" key={i}>
                      {n}
                    </TableCell>
                  ))}
                <TableCell colSpan={4} />
              </TableRow>
            </TableFooter>
          </Table>
        )}
        {filtered.length > 0 && (
          <DataTablePagination
            page={current}
            pageSize={pageSize}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
          />
        )}
      </Card>
      {selection && (editable || selection.action === "View Details") && (
        <RecordDialog
          w={{ ...w, close: () => select(undefined) }}
          target={target}
          selection={selection}
        />
      )}
    </div>
  );
}
function RecordDialog({
  w,
  target,
  selection: { record, action },
}: {
  w: Workspace;
  target: SchoolClass;
  selection: Selection;
}) {
  const key = id(record);
  const view = action === "View Details",
    edit = action === "Edit Configuration",
    remove = action === "Remove Subject";
  const [draft, setDraft] = useState<Settings>();
  const q = useQuery({
    queryKey: ["exams", "configuration", key],
    queryFn: () => getExamSubjectById(key),
    enabled: view || edit,
    retry: false,
  });
  const current = q.data && ("data" in q.data ? q.data.data : q.data);
  const v = draft ?? current;
  const s = subjectInfo(current || record, w.subjects);
  const mutation = useMutation({
    mutationFn: async () => {
      if (view || w.exam.status !== "Draft" || !key) throw Error("Configuration locked.");
      if (remove) return deleteExamSubject(key);
      return updateExamSubject(key, edit && v ? payload(v) : { isActive: action === "Activate" });
    },
    onSuccess: async (r) => {
      if (edit && v && "data" in r && differentMode(r.data, v)) toast.warning(modeMismatch);
      else toast.success(r.message || "Configuration saved.");
      await w.refresh();
      w.close();
    },
    onError: (e) => {
      toast.error(e.message);
      if (/draft|locked|not found/i.test(e.message)) void w.refresh();
    },
  });
  return (
    <Modal title={action} target={target} w={w} busy={mutation.isPending}>
      <section className="space-y-4">
        <h3 className="font-semibold">
          {s.code} · {s.name} · {s.subjectType}
        </h3>
        {edit || view ? (
          q.error ? (
            <Notice error>{q.error.message}</Notice>
          ) : !v || q.isFetching ? (
            <Notice>Loading saved settings…</Notice>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Saved exam configuration. Changes here do not affect subject defaults.
              </p>
              <AssessmentFields
                core={s.subjectType === "Core"}
                value={v}
                readonly={view}
                onChange={setDraft}
              />
            </>
          )
        ) : (
          <p className="text-sm">
            {remove
              ? "Remove this assignment from the class? The original subject will be kept."
              : action + " this subject for the selected class?"}
          </p>
        )}
        {mutation.error && <Notice error>{mutation.error.message}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={mutation.isPending} onClick={w.close}>
            {view ? "Close" : "Cancel"}
          </Button>
          {!view && (
            <Button
              variant={remove ? "destructive" : "default"}
              disabled={
                mutation.isPending ||
                (edit && (!v || !!q.error || q.isFetching || !validate(v).valid))
              }
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? "Saving…" : edit ? "Save Changes" : action}
            </Button>
          )}
        </div>
      </section>
    </Modal>
  );
}
