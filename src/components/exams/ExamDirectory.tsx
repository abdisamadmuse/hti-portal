import { useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { DataTablePagination, DataTableToolbar } from "@/components/DataTableControls";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Notice } from "./shared";
import type { ReactNode } from "react";

type DirectoryItem = {
  key: number;
  name: string;
  context: string;
  detail: ReactNode;
  search: string;
};
export function ExamDirectory({
  kind,
  items,
  select,
}: {
  kind: "Exam" | "Class";
  items: DirectoryItem[];
  select: (key: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const filtered = items.filter((item) =>
    (item.name + " " + item.context + " " + item.search)
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / size)));
  const start = (current - 1) * size;
  const exam = kind === "Exam";
  const update = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  return (
    <Card className="student-table-card min-w-0 self-start overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <h3 className="font-semibold">
          {exam ? "Examinations" : "Classes"}{" "}
          <span className="text-muted-foreground">({filtered.length})</span>
        </h3>
        <span className="text-xs text-muted-foreground">
          {exam ? "Select an exam" : "Select a class"} to view subjects
        </span>
      </div>
      <DataTableToolbar
        search={search}
        onSearchChange={update}
        placeholder={exam ? "Search exams, terms or years" : "Search classes or departments"}
      >
        <Button
          variant="ghost"
          className="text-muted-foreground"
          disabled={!search}
          onClick={() => update("")}
        >
          <X />
          Reset
        </Button>
      </DataTableToolbar>
      {!filtered.length ? (
        <Notice>
          {search
            ? "No matching records."
            : exam
              ? "No exams match this year and term."
              : "No classes available for this selection."}
        </Notice>
      ) : (
        <>
          <Table className="student-directory exam-picker">
            <TableHeader>
              <TableRow>
                <TableHead>{kind}</TableHead>
                <TableHead className="hidden sm:table-cell">
                  {exam ? "Year and term" : "Department"}
                </TableHead>
                <TableHead>{exam ? "Status" : "Active subjects"}</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Select</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.slice(start, start + size).map((item, i) => (
                <TableRow
                  key={item.key}
                  className="cursor-pointer"
                  onClick={() => select(item.key)}
                >
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden
                        className={"student-initials hidden sm:flex avatar-" + (i % 5)}
                      >
                        {item.name
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((s) => s[0])
                          .join("")
                          .toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="text-left font-semibold hover:text-primary hover:underline [overflow-wrap:anywhere]"
                          onClick={(e) => {
                            e.stopPropagation();
                            select(item.key);
                          }}
                        >
                          {item.name}
                        </button>
                        <div className="text-xs text-muted-foreground sm:hidden">
                          {item.context}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{item.context}</TableCell>
                  <TableCell>{item.detail}</TableCell>
                  <TableCell>
                    <ChevronRight className="ml-auto size-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataTablePagination
            page={current}
            pageSize={size}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setSize(n);
              setPage(1);
            }}
          />
        </>
      )}
    </Card>
  );
}
