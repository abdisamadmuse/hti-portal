import { PageHeading } from "@/components/PageHeading";
import { CalendarRange as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  activateAcademicYear,
  createAcademicYear,
  deleteAcademicYear,
  getAcademicYears,
  updateAcademicYear,
} from "@/lib/academic-years-api";
import type { AcademicYear, AcademicYearInput } from "@/lib/types";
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
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type YearForm = AcademicYearInput;
const emptyForm: YearForm = {
  name: "",
  startDate: "",
  endDate: "",
  isActive: false,
  status: "ACTIVE",
};

export function AcademicYearsPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleting, setDeleting] = useState<AcademicYear | null>(null);
  const yearsQuery = useQuery({ queryKey: ["academic-years"], queryFn: getAcademicYears });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["academic-years"] });
  const saveMutation = useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: AcademicYearInput }) =>
      id ? updateAcademicYear({ id, data }) : createAcademicYear(data),
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
      close();
    },
    onError: showError,
  });
  const activateMutation = useMutation({
    mutationFn: activateAcademicYear,
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
    },
    onError: showError,
  });
  const deleteMutation = useMutation({
    mutationFn: deleteAcademicYear,
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
      setDeleting(null);
    },
    onError: showError,
  });
  const years = yearsQuery.data?.data ?? [];

  function close() {
    setOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    saveMutation.reset();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveMutation.mutate({ id: editingId, data: form });
  }
  function edit(year: AcademicYear) {
    setEditingId(year.id);
    setForm({
      name: year.name,
      startDate: year.startDate.slice(0, 10),
      endDate: year.endDate.slice(0, 10),
      isActive: year.isActive,
      status: year.status,
    });
    setOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <PageHeading
          icon={ModuleIcon}
          title={<>Academic Years</>}
          description={<>Manage academic periods and select the current year.</>}
        />
        <Button
          onClick={() => {
            setForm(emptyForm);
            setEditingId(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Academic Year
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total Years" value={years.length} icon={CalendarDays} />
        <Stat
          label="Active Year"
          value={years.filter((year) => year.isActive).length}
          icon={CheckCircle2}
        />
        <Stat
          label="Available"
          value={years.filter((year) => year.status === "ACTIVE").length}
          icon={CalendarDays}
        />
      </div>
      <Card>
        <CardContent className="p-0">
          {yearsQuery.isPending ? (
            <State text="Loading academic years..." />
          ) : yearsQuery.isError ? (
            <div className="flex flex-col items-center gap-3 p-8">
              <p className="text-sm text-destructive">{message(yearsQuery.error)}</p>
              <Button variant="outline" onClick={() => yearsQuery.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : years.length === 0 ? (
            <State text="No academic years found. Create the first one to get started." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Start date</TableHead>
                  <TableHead>End date</TableHead>
                  <TableHead>Current</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {years.map((year) => (
                  <TableRow key={year.id}>
                    <TableCell className="font-medium">{year.name}</TableCell>
                    <TableCell>{formatDate(year.startDate)}</TableCell>
                    <TableCell>{formatDate(year.endDate)}</TableCell>
                    <TableCell>{year.isActive ? <Badge active>Current</Badge> : "—"}</TableCell>
                    <TableCell>
                      <Badge active={year.status === "ACTIVE"}>{year.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        {!year.isActive && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={activateMutation.isPending}
                            onClick={() => activateMutation.mutate(year.id)}
                          >
                            Activate
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" onClick={() => edit(year)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(year)}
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
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>{editingId ? "Edit Academic Year" : "New Academic Year"}</DialogTitle>
              <DialogDescription>
                Set the academic year dates and whether it is the current year.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Field label="Name" id="year-name">
                <Input
                  id="year-name"
                  required
                  autoFocus
                  placeholder="2026-2027"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start date" id="year-start">
                  <Input
                    id="year-start"
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(event) => setForm({ ...form, startDate: event.target.value })}
                  />
                </Field>
                <Field label="End date" id="year-end">
                  <Input
                    id="year-end"
                    type="date"
                    required
                    min={form.startDate}
                    value={form.endDate}
                    onChange={(event) => setForm({ ...form, endDate: event.target.value })}
                  />
                </Field>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="year-active">Current academic year</Label>
                  <p className="text-xs text-muted-foreground">
                    Activating this year deactivates the previous current year.
                  </p>
                </div>
                <Switch
                  id="year-active"
                  checked={form.isActive}
                  onCheckedChange={(isActive) => setForm({ ...form, isActive })}
                />
              </div>
            </div>
            {saveMutation.isError && (
              <p className="text-sm text-destructive">{message(saveMutation.error)}</p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={close}
                disabled={saveMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  saveMutation.isPending ||
                  !form.name.trim() ||
                  !form.startDate ||
                  !form.endDate ||
                  form.endDate < form.startDate
                }
              >
                {saveMutation.isPending ? "Saving..." : "Save Academic Year"}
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
            <AlertDialogTitle>Delete academic year?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {deleting?.name}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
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

function message(error: unknown) {
  return error instanceof Error ? error.message : "Unable to complete the request";
}
function showError(error: unknown) {
  toast.error(message(error));
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(value),
  );
}
function State({ text }: { text: string }) {
  return <div className="p-8 text-center text-sm text-muted-foreground">{text}</div>;
}
function Badge({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className={
        active
          ? "rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700"
          : "rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600"
      }
    >
      {children}
    </span>
  );
}
function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
function Stat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof CalendarDays;
}) {
  return (
    <Card data-ui="stat">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
        </div>
        <div className="rounded-full bg-primary/10 p-3">
          <Icon className="h-5 w-5 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}
