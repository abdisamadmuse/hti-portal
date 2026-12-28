import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableHead, TableHeader, TableRow, TableBody } from "@/components/ui/table";

import { colors } from "@/lib/exam-api";
import type { ExamStatus } from "@/types/exam-results";

import type { LucideIcon } from "lucide-react";

export function ExamHeading({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="hidden size-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-primary ring-1 ring-inset ring-emerald-100 sm:grid">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="tracking-tight">{title}</h2>
        <p className="max-w-xl text-sm text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

export function Status({ status }: { status: ExamStatus }) {
  return (
    <span
      className="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ color: colors[status], backgroundColor: colors[status] + "18" }}
    >
      {status}
    </span>
  );
}
export function Grid({
  heads,
  children,
  className = "",
}: {
  className?: string;
  heads: string[];
  children: ReactNode;
}) {
  return (
    <Table className={"whitespace-nowrap " + className}>
      <TableHeader>
        <TableRow className="bg-muted/50">
          {heads.map((h) => (
            <TableHead key={h}>{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <p
      role={error ? "alert" : "status"}
      className={
        error
          ? "rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          : "py-6 text-center text-sm text-muted-foreground"
      }
    >
      {children}
    </p>
  );
}
export function PickField({
  title,
  value,
  onChange,
  items,
  all,
  disabled,
}: {
  title: string;
  value: string;
  onChange: (v: string) => void;
  items: Record<string, string>;
  all?: string;
  disabled?: boolean;
}) {
  const field = (
    <Select disabled={disabled} value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full min-w-0 [&>span]:truncate" aria-label={title}>
        <SelectValue placeholder={"Select " + title.toLowerCase()} />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72 max-w-[90vw]">
        {all && <SelectItem value="all">{all}</SelectItem>}
        {Object.entries(items).map(([key, name]) => (
          <SelectItem key={key} value={key}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  return all ? (
    field
  ) : (
    <div className="min-w-0 space-y-1.5">
      <div className="text-sm font-medium">{title}</div>
      {field}
    </div>
  );
}
