import { Building2, School, BookOpen, CheckCircle2, PauseCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { classLabel } from "@/lib/exam-configuration";
import { type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import type { Exam, ExamSubject } from "@/types/exam-results";
import type { SchoolClass, Subject, Department } from "@/lib/types";
import { label, type Catalog } from "@/lib/exam-api";

export type Workspace = Catalog & {
  exam: Exam;
  classes: SchoolClass[];
  departments: Department[];
  subjects: Subject[];
  list: ExamSubject[];
  refresh: () => Promise<void>;
  close: () => void;
};
export function Modal({
  title,
  w,
  target,
  children,
  busy = false,
}: {
  title: string;
  w: Workspace;
  target?: SchoolClass;
  children: ReactNode;
  busy?: boolean;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) w.close();
      }}
    >
      <DialogContent className="max-h-[92dvh] min-w-0 overflow-y-auto sm:max-w-3xl lg:max-w-4xl [&>section]:min-w-0">
        <DialogHeader className="border-b pb-4 text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {[
              w.exam.name,
              label(w.exam.academicYearId, w.years),
              label(w.exam.termId, w.terms),
              ...(target ? [label(target.departmentId, w.departments), classLabel(target)] : []),
            ].join(" · ")}
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
const styles = {
  Departments: [Building2, "blue"],
  Classes: [School, "violet"],
  "Subject assignments": [BookOpen, "amber"],
  Active: [CheckCircle2, "emerald"],
  Inactive: [PauseCircle, "slate"],
} as const;
export function Stats({
  values,
  directory = false,
}: {
  values: Record<string, number>;
  directory?: boolean;
}) {
  if (directory)
    return (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {Object.entries(styles).map(([key, [Icon, tone]]) => (
          <Card
            key={key}
            className={
              "student-stat stat-" +
              tone +
              (key === "Subject assignments" ? " col-span-2 sm:col-span-1" : "")
            }
          >
            <div className="relative flex items-center gap-3 overflow-hidden px-3 py-3">
              <span className="stat-icon grid size-9 shrink-0 place-items-center rounded-xl">
                <Icon className="size-5" />
              </span>
              <div className="relative z-10">
                <p className="text-sm font-medium">{key}</p>
                <p className="text-xl font-semibold tabular-nums">{values[key].toLocaleString()}</p>
              </div>
              <div className="stat-decoration" aria-hidden>
                <Icon />
              </div>
            </div>
          </Card>
        ))}
      </div>
    );

  return (
    <div
      className={
        "grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border " +
        (Object.keys(values).length === 4
          ? "sm:grid-cols-4"
          : "sm:grid-cols-5 [&>div:last-child]:max-sm:col-span-2")
      }
    >
      {Object.entries(values).map(([name, n]) => (
        <div key={name} className="bg-card px-3 py-2 last:bg-emerald-50 last:text-emerald-800">
          <p className="text-xs text-muted-foreground">{name}</p>
          <strong className="text-lg font-semibold tabular-nums">
            {n.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </strong>
        </div>
      ))}
    </div>
  );
}
