import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createClassSection,
  deleteClassSection,
  getClassSections,
  sectionKeys,
  updateClassSection,
} from "@/lib/class-sections-api";
import type { ClassSection, SchoolClass } from "@/lib/types";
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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function ClassSectionsDialog({
  schoolClass,
  canManage,
  onClose,
}: {
  schoolClass: SchoolClass | null;
  canManage: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ClassSection | null>(null);
  const [deleting, setDeleting] = useState<ClassSection | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [isActive, setIsActive] = useState(true);
  const classId = schoolClass?.id ?? 0;
  const query = useQuery({
    queryKey: sectionKeys.byClass(classId),
    queryFn: () => getClassSections(classId),
    enabled: Boolean(schoolClass),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: sectionKeys.all });
  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setName("");
    setCapacity("");
    setIsActive(true);
  };
  const save = useMutation({
    mutationFn: () => {
      if (!schoolClass) throw new Error("Class is required");
      const normalized = name.trim();
      if (!normalized) throw new Error("Section name is required");
      if (
        (query.data ?? []).some(
          (item) =>
            item.id !== editing?.id && item.name.trim().toLowerCase() === normalized.toLowerCase(),
        )
      )
        throw new Error("This section already exists for the class");
      const parsedCapacity = capacity === "" ? null : Number(capacity);
      if (parsedCapacity !== null && (!Number.isInteger(parsedCapacity) || parsedCapacity <= 0))
        throw new Error("Capacity must be a positive integer");
      const data = {
        classId: schoolClass.id,
        name: normalized,
        capacity: parsedCapacity,
        isActive,
      };
      return editing ? updateClassSection({ id: editing.id, data }) : createClassSection(data);
    },
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message ?? `Section ${editing ? "updated" : "created"} successfully`);
      closeForm();
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to save section"),
  });
  const remove = useMutation({
    mutationFn: deleteClassSection,
    onSuccess: async (result) => {
      await refresh();
      toast.success(result.message ?? "Section deleted successfully");
      setDeleting(null);
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to delete section"),
  });
  const beginEdit = (item: ClassSection) => {
    setEditing(item);
    setName(item.name);
    setCapacity(item.capacity == null ? "" : String(item.capacity));
    setIsActive(item.isActive);
    setFormOpen(true);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <>
      <Dialog
        open={Boolean(schoolClass)}
        onOpenChange={(open) => {
          if (!open && !save.isPending) {
            closeForm();
            onClose();
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{schoolClass?.name} sections</DialogTitle>
            <DialogDescription>
              Sections are optional. Students may remain assigned only to the class.
            </DialogDescription>
          </DialogHeader>
          {canManage && (
            <div>
              <Button size="sm" onClick={() => setFormOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New Section
              </Button>
            </div>
          )}
          {query.isPending ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading sections...</p>
          ) : query.isError ? (
            <div className="flex flex-col items-center gap-3 py-8">
              <p className="text-sm text-destructive">
                {query.error instanceof Error ? query.error.message : "Unable to load sections"}
              </p>
              <Button variant="outline" onClick={() => query.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : !query.data?.length ? (
            <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              This class has no sections.
            </p>
          ) : (
            <div className="max-h-[50vh] space-y-2 overflow-y-auto">
              {query.data.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-md border p-3"
                >
                  <div>
                    <p className="font-medium">Section {item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.capacity ? `Capacity: ${item.capacity}` : "No capacity limit"} ·{" "}
                      {item.isActive ? "Active" : "Inactive"}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit section ${item.name}`}
                        onClick={() => beginEdit(item)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-destructive"
                        aria-label={`Delete section ${item.name}`}
                        onClick={() => setDeleting(item)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open && !save.isPending) closeForm();
        }}
      >
        <DialogContent>
          <form className="space-y-5" onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit" : "New"} section</DialogTitle>
              <DialogDescription>
                For {schoolClass?.name}. The section name must be unique in this class.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="section-name">Section name</Label>
                <Input
                  id="section-name"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="A"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="section-capacity">Capacity (optional)</Label>
                <Input
                  id="section-capacity"
                  type="number"
                  min={1}
                  step={1}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder="30"
                />
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <Label htmlFor="section-active">Active</Label>
                <Switch id="section-active" checked={isActive} onCheckedChange={setIsActive} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeForm}>
                Cancel
              </Button>
              <Button disabled={save.isPending}>
                {save.isPending ? "Saving..." : "Save Section"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && !remove.isPending && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete section {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. A section containing students cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (deleting) remove.mutate(deleting.id);
              }}
            >
              {remove.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
