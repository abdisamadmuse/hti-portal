import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { parts, type Preview } from "@/lib/marks-import";
import { Notice } from "../shared";
import { display } from "@/lib/exam-configuration";

const title = (v: string) => v.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
export function Counts({ value }: { value: unknown }) {
  if (!value || typeof value !== "object") return null;
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(value).map(([key, n]) =>
        typeof n === "number" || typeof n === "string" ? (
          <span key={key} className="rounded-md bg-muted px-2 py-1 text-xs">
            {title(key)} <strong>{n}</strong>
          </span>
        ) : null,
      )}
    </div>
  );
}
export function PreviewCounts({ preview }: { preview: Preview }) {
  return (
    <div className="space-y-3">
      {parts(preview).map(({ label, data }, i) => (
        <div key={i}>
          <h4 className="mb-1 text-sm font-semibold">{label}</h4>
          <Counts value={data.summary ?? data} />
        </div>
      ))}
    </div>
  );
}
const fields = [
  "sheet",
  "row",
  "rowNumber",
  "column",
  "admissionNo",
  "studentName",
  "studentId",
  "subject",
  "subjectCode",
  "subjectName",
  "subjectId",
  "theoryMark",
  "practicalMark",
  "monthlyAssessmentMark",
  "totalMark",
  "percentage",
  "resultStatus",
  "action",
  "message",
];
function Records({ items }: { items: object[] }) {
  if (!items.length) return <Notice>No records returned for this section.</Notice>;
  const values = items.map((x) =>
    typeof x === "string" ? { message: x } : (x as Record<string, unknown>),
  );
  const keys = fields.filter((k) => values.some((r) => r[k] != null));
  const practical = keys.includes("practicalMark");
  return (
    <div className="max-h-96 overflow-auto rounded-lg border">
      <Table className="whitespace-nowrap text-xs">
        <TableHeader>
          <TableRow>
            {keys.map((k) => (
              <TableHead key={k}>
                {k === "theoryMark" ? (practical ? "Exam/Theory" : "Exam Marks") : title(k)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {values.map((r, i) => (
            <TableRow key={i}>
              {keys.map((k) => (
                <TableCell
                  className={k === "message" ? "min-w-60 whitespace-normal text-destructive" : ""}
                  key={k}
                >
                  {String(r[k] ?? "—")}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
export function ImportPreview({ preview }: { preview: Preview }) {
  const [tab, setTab] = useState("Summary");
  return (
    <section className="min-w-0 space-y-3">
      <div className="flex flex-wrap gap-1">
        {["Summary", "Preview Data", "Errors", "Existing Marks"].map((t) => (
          <Button
            key={t}
            size="sm"
            variant={tab === t ? "default" : "outline"}
            onClick={() => setTab(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      {tab === "Errors" && "terms" in preview && !!preview.errors?.length && (
        <Records items={preview.errors} />
      )}
      {parts(preview).map(({ label, data }, i) => {
        const rows = data.rows ?? [];
        const subjects = "subjects" in data && Array.isArray(data.subjects) ? data.subjects : [];
        return (
          <div className="min-w-0 space-y-2" key={i}>
            <h4 className="text-sm font-semibold">
              {[
                label,
                data.exam?.name !== label ? data.exam?.name : "",
                "class" in data && data.class?.name,
              ]
                .filter(Boolean)
                .join(" · ")}
            </h4>
            {tab === "Summary" ? (
              <>
                <Counts value={data.summary ?? data} />
                {data.valid === false && (
                  <p className="text-sm text-destructive">Validation failed</p>
                )}
                {subjects.length > 0 && (
                  <ul className="divide-y rounded-lg border px-3">
                    {subjects.map((s) => (
                      <li
                        key={s.examSubjectId}
                        className="flex flex-wrap justify-between gap-2 py-2 text-xs"
                      >
                        <strong>
                          {s.code} · {s.name}
                        </strong>
                        <span>
                          {[
                            s.hasTheory &&
                              (s.hasPractical ? "Theory " : "Exam Marks ") +
                                display(s.theoryMaxMarks),
                            s.hasPractical && "Practical " + display(s.practicalMaxMarks),
                            s.hasMonthlyAssessment &&
                              "Monthly " + display(s.monthlyAssessmentMaxMarks),
                            "Total " + display(s.totalMaxMarks),
                            "Pass " + display(s.passMark),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <Records
                items={
                  tab === "Errors"
                    ? (data.errors ?? [])
                    : tab === "Existing Marks"
                      ? rows.filter((r) => r.action === "Update" || r.action === "Unchanged")
                      : rows
                }
              />
            )}
          </div>
        );
      })}
    </section>
  );
}
