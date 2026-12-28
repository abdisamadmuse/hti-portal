import { PageHeading } from "@/components/PageHeading";
import { CalendarDays as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarRange, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getAcademicYears } from "@/lib/academic-years-api";
import { createTerm, deleteTerm, getTerms, updateTerm } from "@/lib/terms-api";
import type { AcademicYear, Term, TermInput } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Form = Omit<TermInput, "academicYearId">;
const emptyForm: Form = { name: "Term 1", startDate: "", endDate: "", isActive: true };
const yearId = (value: Term["academicYearId"]) => (typeof value === "number" ? value : value.id);
const yearName = (value: Term["academicYearId"]) => (typeof value === "number" ? null : value.name);

export function TermsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Term | null>(null);
  const [deleting, setDeleting] = useState<Term | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const yearsQuery = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const termsQuery = useQuery({ queryKey: ["terms"], queryFn: getTerms });
  const activeYear = yearsQuery.data?.data.find((year) => year.isActive) ?? null;
  const allTerms = termsQuery.data?.data ?? [];
  const terms = activeYear
    ? allTerms.filter((term) => yearId(term.academicYearId) === activeYear.id)
    : [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["terms"] });
  const saveMutation = useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: TermInput }) =>
      id ? updateTerm({ id, data }) : createTerm(data),
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
      close();
    },
    onError: showError,
  });
  const deleteMutation = useMutation({
    mutationFn: deleteTerm,
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
      setDeleting(null);
    },
    onError: showError,
  });
  function close() {
    setOpen(false);
    setEditing(null);
    setForm(emptyForm);
    saveMutation.reset();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeYear) return;
    saveMutation.mutate({
      id: editing?.id ?? null,
      data: { ...form, academicYearId: activeYear.id },
    });
  }
  function edit(term: Term) {
    setEditing(term);
    setForm({
      name: term.name,
      startDate: term.startDate.slice(0, 10),
      endDate: term.endDate.slice(0, 10),
      isActive: term.isActive,
    });
    setOpen(true);
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <PageHeading
          icon={ModuleIcon}
          title={<>Terms</>}
          description={
            <>
              {activeYear
                ? `Managing terms for ${activeYear.name}`
                : "Activate an academic year before creating terms."}
            </>
          }
        />
        <Button
          disabled={!activeYear}
          onClick={() => {
            setEditing(null);
            setForm(emptyForm);
            setOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Term
        </Button>
      </div>
      {!activeYear && !yearsQuery.isPending && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="p-5 text-sm text-amber-800">
            No active academic year exists. Go to Academic Years and activate one first.
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Current Academic Year" value={activeYear?.name ?? "None"} />
        <Stat label="Terms" value={String(terms.length)} />
        <Stat label="Active Terms" value={String(terms.filter((term) => term.isActive).length)} />
      </div>
      <Card>
        <CardContent className="p-0">
          {termsQuery.isPending || yearsQuery.isPending ? (
            <State text="Loading terms..." />
          ) : termsQuery.isError ? (
            <div className="flex flex-col items-center gap-3 p-8">
              <p className="text-sm text-destructive">{msg(termsQuery.error)}</p>
              <Button variant="outline" onClick={() => termsQuery.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : terms.length === 0 ? (
            <State
              text={
                activeYear
                  ? `No terms found for ${activeYear.name}.`
                  : "No active academic year selected."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Term</TableHead>
                  <TableHead>Academic Year</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {terms.map((term) => (
                  <TableRow key={term.id}>
                    <TableCell className="font-medium">{term.name}</TableCell>
                    <TableCell>{yearName(term.academicYearId) ?? activeYear?.name}</TableCell>
                    <TableCell>{date(term.startDate)}</TableCell>
                    <TableCell>{date(term.endDate)}</TableCell>
                    <TableCell>
                      <span
                        className={
                          term.isActive
                            ? "rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700"
                            : "rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600"
                        }
                      >
                        {term.isActive ? "Active" : "Inactive"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button size="icon" variant="ghost" onClick={() => edit(term)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(term)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value && !saveMutation.isPending) close();
        }}
      >
        <DialogContent>
          <form className="space-y-5" onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Term" : "New Term"}</DialogTitle>
              <DialogDescription>
                {activeYear
                  ? `This term belongs to the active academic year ${activeYear.name}.`
                  : "An active academic year is required."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Academic Year</Label>
                <Input disabled value={activeYear?.name ?? "No active academic year"} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="term-name">Term</Label>
                <Select
                  value={form.name}
                  onValueChange={(name: Form["name"]) => setForm({ ...form, name })}
                >
                  <SelectTrigger id="term-name">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Term 1">Term 1</SelectItem>
                    <SelectItem value="Term 2">Term 2</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start date" id="term-start">
                  <Input
                    id="term-start"
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(event) => setForm({ ...form, startDate: event.target.value })}
                  />
                </Field>
                <Field label="End date" id="term-end">
                  <Input
                    id="term-end"
                    type="date"
                    required
                    min={form.startDate || undefined}
                    value={form.endDate}
                    onChange={(event) => setForm({ ...form, endDate: event.target.value })}
                  />
                </Field>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="term-active">Active</Label>
                <Switch
                  id="term-active"
                  checked={form.isActive}
                  onCheckedChange={(isActive) => setForm({ ...form, isActive })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  saveMutation.isPending ||
                  !activeYear ||
                  !form.startDate ||
                  !form.endDate ||
                  form.endDate < form.startDate
                }
              >
                {saveMutation.isPending ? "Saving..." : "Save Term"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => {
          if (!value && !deleteMutation.isPending) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete term?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {deleting?.name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (deleting) deleteMutation.mutate(deleting.id);
              }}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
function msg(error: unknown) {
  return error instanceof Error ? error.message : "Unable to complete the request";
}
function showError(error: unknown) {
  toast.error(msg(error));
}
function date(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(value),
  );
}
function State({ text }: { text: string }) {
  return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>;
}
function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card data-ui="stat">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-xl font-semibold">{value}</p>
        </div>
        <div className="rounded-full bg-primary/10 p-3">
          <CalendarRange className="h-5 w-5 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}
