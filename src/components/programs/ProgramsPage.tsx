import { PageHeading } from "@/components/PageHeading";
import { BookOpenCheck as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createProgram, deleteProgram, getPrograms, updateProgram } from "@/lib/programs-api";
import type { DurationType, Program, ProgramInput, ProgramName } from "@/lib/types";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Form {
  name: ProgramName;
  duration: string;
  durationType: DurationType;
  description: string;
  isActive: boolean;
}
const empty: Form = {
  name: "Secondary",
  duration: "",
  durationType: "Years",
  description: "",
  isActive: true,
};

export function ProgramsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Program | null>(null);
  const [deleting, setDeleting] = useState<Program | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const query = useQuery({ queryKey: ["programs"], queryFn: getPrograms });
  const programs = query.data?.data ?? [];
  const refresh = () => qc.invalidateQueries({ queryKey: ["programs"] });
  const save = useMutation({
    mutationFn: ({ id, data }: { id: number | null; data: ProgramInput }) =>
      id ? updateProgram({ id, data }) : createProgram(data),
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
      close();
    },
    onError: errorToast,
  });
  const remove = useMutation({
    mutationFn: deleteProgram,
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message);
      setDeleting(null);
    },
    onError: errorToast,
  });
  function close() {
    setOpen(false);
    setEditing(null);
    setForm(empty);
    save.reset();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate({
      id: editing?.id ?? null,
      data: {
        name: form.name,
        duration: Number(form.duration),
        durationType: form.durationType,
        description: form.description.trim() || undefined,
        isActive: form.isActive,
      },
    });
  }
  function edit(item: Program) {
    setEditing(item);
    setForm({
      name: item.name,
      duration: String(item.duration),
      durationType: item.durationType,
      description: item.description ?? "",
      isActive: item.isActive,
    });
    setOpen(true);
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <PageHeading
          icon={ModuleIcon}
          title={<>Programs</>}
          description={<>Manage Secondary and Vocational programs.</>}
        />
        <Button
          onClick={() => {
            setEditing(null);
            setForm(empty);
            setOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          New Program
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total Programs" value={programs.length} />
        <Stat label="Active" value={programs.filter((item) => item.isActive).length} />
        <Stat label="Inactive" value={programs.filter((item) => !item.isActive).length} />
      </div>
      <Card>
        <CardContent className="p-0">
          {query.isPending ? (
            <State text="Loading programs..." />
          ) : query.isError ? (
            <div className="flex flex-col items-center gap-3 p-8">
              <p className="text-sm text-destructive">{message(query.error)}</p>
              <Button variant="outline" onClick={() => query.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : programs.length === 0 ? (
            <State text="No programs found." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {programs.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>
                      {item.duration} {item.durationType}
                    </TableCell>
                    <TableCell className="max-w-md text-muted-foreground">
                      {item.description || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge active={item.isActive}>{item.isActive ? "Active" : "Inactive"}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button size="icon" variant="ghost" onClick={() => edit(item)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(item)}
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
          if (!value && !save.isPending) close();
        }}
      >
        <DialogContent>
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Program" : "New Program"}</DialogTitle>
              <DialogDescription>
                Only Secondary and Vocational program types are available.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Field label="Program name" id="program-name">
                <Select
                  value={form.name}
                  onValueChange={(name: ProgramName) => setForm({ ...form, name })}
                >
                  <SelectTrigger id="program-name">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Secondary">Secondary</SelectItem>
                    <SelectItem value="Vocational">Vocational</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Duration" id="program-duration">
                  <Input
                    id="program-duration"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.duration}
                    onChange={(event) => setForm({ ...form, duration: event.target.value })}
                  />
                </Field>
                <Field label="Duration type" id="program-duration-type">
                  <Select
                    value={form.durationType}
                    onValueChange={(durationType: DurationType) =>
                      setForm({ ...form, durationType })
                    }
                  >
                    <SelectTrigger id="program-duration-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Years">Years</SelectItem>
                      <SelectItem value="Months">Months</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <Field label="Description" id="program-description">
                <Textarea
                  id="program-description"
                  rows={3}
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </Field>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="program-active">Active</Label>
                <Switch
                  id="program-active"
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
                disabled={save.isPending || !form.duration || Number(form.duration) < 1}
              >
                {save.isPending ? "Saving..." : "Save Program"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(value) => {
          if (!value && !remove.isPending) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete program?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {deleting?.name}. Classes linked to it may prevent deletion.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (deleting) remove.mutate(deleting.id);
              }}
            >
              {remove.isPending ? "Deleting..." : "Delete"}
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
function errorToast(error: unknown) {
  toast.error(message(error));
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
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card data-ui="stat">
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold">{value}</p>
        </div>
        <div className="rounded-full bg-primary/10 p-3">
          <BookOpen className="h-5 w-5 text-primary" />
        </div>
      </CardContent>
    </Card>
  );
}
