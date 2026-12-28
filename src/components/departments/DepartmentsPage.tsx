import { PageHeading } from "@/components/PageHeading";
import { Building2 as ModuleIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  CircleOff,
  Pencil,
  Plus,
  RefreshCw,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { apiRequest } from "@/lib/api";
import type { ApiListResponse, Department } from "@/lib/types";
import { DataTableToolbar, DataTablePagination } from "@/components/DataTableControls";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

async function getDepartments() {
  const response = await apiRequest<ApiListResponse<Department> | Department[]>("/departments");
  return Array.isArray(response) ? response : response.data;
}

interface NewDepartment {
  name: string;
  code: string;
  description: string;
  isActive: boolean;
  defaultPassMark: number;
}

const initialDepartment: NewDepartment = {
  name: "",
  code: "",
  description: "",
  isActive: true,
  defaultPassMark: 50,
};

async function createDepartment(department: NewDepartment) {
  return apiRequest<{ data: Department }>("/departments", {
    method: "POST",
    body: JSON.stringify(department),
  });
}

async function updateDepartmentPassMark({
  id,
  defaultPassMark,
}: {
  id: number;
  defaultPassMark: number;
}) {
  return apiRequest<{ data: Department; message?: string }>(`/departments/${id}`, {
    method: "PUT",
    body: JSON.stringify({ defaultPassMark }),
  });
}

export function DepartmentsPage() {
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("name-asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setSort("name-asc");
    setPage(1);
  };
  const [newDepartment, setNewDepartment] = useState(initialDepartment);
  const [editingPassMark, setEditingPassMark] = useState<Department | null>(null);
  const [passMarkValue, setPassMarkValue] = useState("50");
  const departmentsQuery = useQuery({
    queryKey: ["departments"],
    queryFn: getDepartments,
  });
  const createMutation = useMutation({
    mutationFn: createDepartment,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Department created successfully");
      setNewDepartment(initialDepartment);
      setIsCreateOpen(false);
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to create department"),
  });
  const passMarkMutation = useMutation({
    mutationFn: updateDepartmentPassMark,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success(result.message || "Department pass mark updated");
      setEditingPassMark(null);
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Unable to update pass mark"),
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({
      ...newDepartment,
      name: newDepartment.name.trim(),
      code: newDepartment.code.trim(),
      description: newDepartment.description.trim(),
    });
  }

  function handleOpenChange(open: boolean) {
    if (createMutation.isPending) return;
    setIsCreateOpen(open);
    if (!open) {
      setNewDepartment(initialDepartment);
      createMutation.reset();
    }
  }

  const departments = departmentsQuery.data ?? [];
  const activeCount = departments.filter((department) => department.isActive).length;
  const inactiveCount = departments.length - activeCount;
  const query = search.trim().toLocaleLowerCase();
  const hasFilters = !!query || statusFilter !== "all" || sort !== "name-asc";
  const filteredDepartments = departments
    .filter((department) => {
      const matchesSearch = [department.name, department.code, department.description ?? ""].some(
        (value) => value.toLocaleLowerCase().includes(query),
      );
      return (
        matchesSearch &&
        (statusFilter === "all" || department.isActive === (statusFilter === "active"))
      );
    })
    .sort((a, b) => {
      if (sort === "pass-asc" || sort === "pass-desc") {
        const difference = (a.defaultPassMark ?? 50) - (b.defaultPassMark ?? 50);
        return (sort === "pass-asc" ? difference : -difference) || a.name.localeCompare(b.name);
      }
      return sort === "name-desc" ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name);
    });
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filteredDepartments.length / pageSize)));
  const pagedDepartments = filteredDepartments.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <PageHeading
          icon={ModuleIcon}
          title={<>Departments</>}
          description={
            <>
              Organize academic and vocational departments, availability, and assessment standards.
            </>
          }
        />

        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Department
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Departments"
          value={departments.length}
          icon={Building2}
          tone="emerald"
          description="Academic and vocational departments"
          loading={departmentsQuery.isPending}
          unavailable={departmentsQuery.isError}
        />

        <StatCard
          title="Active Departments"
          value={activeCount}
          icon={CheckCircle2}
          tone="blue"
          description="Available for enrollment"
          loading={departmentsQuery.isPending}
          unavailable={departmentsQuery.isError}
        />

        <StatCard
          title="Inactive Departments"
          value={inactiveCount}
          icon={CircleOff}
          tone="violet"
          description="Currently unavailable"
          loading={departmentsQuery.isPending}
          unavailable={departmentsQuery.isError}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <Building2 className="h-4 w-4" />
            </span>
            <h3 className="font-semibold">Department Directory</h3>
            <span
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
              aria-live="polite"
            >
              {departmentsQuery.isPending || departmentsQuery.isError
                ? "--"
                : filteredDepartments.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">Manage departments and default pass marks</p>
        </div>
        <DataTableToolbar
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search department name, code, or description..."
        >
          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter departments by status" className="w-40">
              <SlidersHorizontal className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active only</SelectItem>
              <SelectItem value="inactive">Inactive only</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={sort}
            onValueChange={(value) => {
              setSort(value);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Sort departments" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name-asc">Name: A to Z</SelectItem>
              <SelectItem value="name-desc">Name: Z to A</SelectItem>
              <SelectItem value="pass-asc">Pass mark: low to high</SelectItem>
              <SelectItem value="pass-desc">Pass mark: high to low</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="ghost" onClick={resetFilters} disabled={!hasFilters}>
            <X className="h-4 w-4" />
            Reset
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh departments"
            disabled={departmentsQuery.isFetching}
            onClick={() => void departmentsQuery.refetch()}
          >
            <RefreshCw
              className={
                "h-4 w-4 " +
                (departmentsQuery.isFetching ? "animate-spin motion-reduce:animate-none" : "")
              }
            />
          </Button>
        </DataTableToolbar>
        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-2 text-xs text-muted-foreground">
            <span>
              Showing {filteredDepartments.length} of {departments.length} departments
            </span>
            {statusFilter !== "all" && (
              <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-700">
                {statusFilter === "active" ? "Active" : "Inactive"}
              </span>
            )}
            {query && (
              <span className="max-w-xs truncate rounded-md bg-slate-100 px-2 py-1">
                Search: {search.trim()}
              </span>
            )}
          </div>
        )}
        <CardContent className="p-0">
          {departmentsQuery.isPending ? (
            <div className="space-y-3 p-5" role="status" aria-label="Loading departments">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-14 rounded-xl" />
              ))}
            </div>
          ) : departmentsQuery.isError ? (
            <div className="flex flex-col items-center gap-3 p-8 text-center">
              <p className="text-sm text-destructive">
                {departmentsQuery.error instanceof Error
                  ? departmentsQuery.error.message
                  : "Unable to load departments"}
              </p>

              <Button variant="outline" onClick={() => departmentsQuery.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </div>
          ) : filteredDepartments.length === 0 ? (
            <div className="p-8 text-center">
              <SearchX className="mx-auto mb-3 h-10 w-10 text-emerald-600" />
              <p className="font-medium">
                {departments.length ? "No matching departments" : "No departments yet"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {departments.length
                  ? "Try a different search or clear your filters."
                  : "Create your first department to get started."}
              </p>
              {hasFilters && (
                <Button className="mt-4" variant="outline" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Default pass mark</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {pagedDepartments.map((department, index) => (
                  <TableRow key={department.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {(currentPage - 1) * pageSize + index + 1}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <span
                          className={
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl " +
                            (index % 3 === 0
                              ? "bg-emerald-50 text-emerald-600"
                              : index % 3 === 1
                                ? "bg-blue-50 text-blue-600"
                                : "bg-violet-50 text-violet-600")
                          }
                        >
                          <Building2 className="h-5 w-5" />
                        </span>
                        <span className="max-w-56 font-semibold text-slate-800">
                          {department.name}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs font-medium text-slate-600">
                        {department.code || "--"}
                      </span>
                    </TableCell>

                    <TableCell className="max-w-xs text-xs leading-5 text-muted-foreground">
                      {department.description || "No description provided"}
                    </TableCell>

                    <TableCell>
                      <div className="w-28">
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700">
                            {department.defaultPassMark ?? 50}%
                          </span>
                          <span className="text-[10px] text-muted-foreground">Pass mark</span>
                        </div>
                        <div
                          className="h-1.5 overflow-hidden rounded-full bg-emerald-50"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{
                              width:
                                Math.min(100, Math.max(0, department.defaultPassMark ?? 50)) + "%",
                            }}
                          />
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <span
                        className={
                          department.isActive
                            ? "inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200/70"
                            : "inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200"
                        }
                      >
                        <span
                          className={
                            "h-1.5 w-1.5 rounded-full " +
                            (department.isActive ? "bg-emerald-500" : "bg-slate-400")
                          }
                        />
                        {department.isActive ? "Active" : "Inactive"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-emerald-100 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-100"
                        aria-label={"Edit pass mark for " + department.name}
                        onClick={() => {
                          setEditingPassMark(department);
                          setPassMarkValue(String(department.defaultPassMark ?? 50));
                        }}
                      >
                        <Pencil className="mr-1 h-3.5 w-3.5" /> Edit pass mark
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!departmentsQuery.isPending &&
            !departmentsQuery.isError &&
            filteredDepartments.length > 0 && (
              <DataTablePagination
                page={currentPage}
                pageSize={pageSize}
                total={filteredDepartments.length}
                onPageChange={setPage}
                onPageSizeChange={(value) => {
                  setPageSize(value);
                  setPage(1);
                }}
              />
            )}
        </CardContent>
      </Card>

      <Dialog open={isCreateOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <form onSubmit={handleCreate} className="space-y-5">
            <DialogHeader>
              <DialogTitle>New Department</DialogTitle>
              <DialogDescription>Add a new academic or vocational department.</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="department-name">Name</Label>
                <Input
                  id="department-name"
                  value={newDepartment.name}
                  onChange={(event) =>
                    setNewDepartment((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="e.g. Information Technology"
                  required
                  autoFocus
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="department-code">Code</Label>
                <Input
                  id="department-code"
                  value={newDepartment.code}
                  onChange={(event) =>
                    setNewDepartment((current) => ({
                      ...current,
                      code: event.target.value,
                    }))
                  }
                  placeholder="e.g. ICT"
                  required
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="department-description">Description</Label>
                <Textarea
                  id="department-description"
                  value={newDepartment.description}
                  onChange={(event) =>
                    setNewDepartment((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Briefly describe this department"
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="department-pass-mark">Default pass mark (%)</Label>
                <Input
                  id="department-pass-mark"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={newDepartment.defaultPassMark}
                  onChange={(event) =>
                    setNewDepartment((current) => ({
                      ...current,
                      defaultPassMark: Number(event.target.value),
                    }))
                  }
                  required
                />
                <p className="text-xs text-muted-foreground">
                  New temporary annual-result imports can use this department default.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="department-active">Active</Label>
                  <p className="text-xs text-muted-foreground">
                    Make this department available immediately.
                  </p>
                </div>
                <Switch
                  id="department-active"
                  checked={newDepartment.isActive}
                  onCheckedChange={(isActive) =>
                    setNewDepartment((current) => ({ ...current, isActive }))
                  }
                />
              </div>
            </div>

            {createMutation.isError && (
              <p className="text-sm text-destructive" role="alert">
                {createMutation.error instanceof Error
                  ? createMutation.error.message
                  : "Unable to create department"}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  createMutation.isPending ||
                  !newDepartment.name.trim() ||
                  !newDepartment.code.trim()
                }
              >
                {createMutation.isPending ? "Creating..." : "Create Department"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(editingPassMark)}
        onOpenChange={(open) => {
          if (!open && !passMarkMutation.isPending) setEditingPassMark(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit default pass mark</DialogTitle>
            <DialogDescription>
              {editingPassMark?.name}: this default applies to future imports; existing batches keep
              their stored pass mark.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="edit-department-pass-mark">Pass mark (%)</Label>
            <Input
              id="edit-department-pass-mark"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={passMarkValue}
              onChange={(event) => setPassMarkValue(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={passMarkMutation.isPending}
              onClick={() => setEditingPassMark(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={
                passMarkMutation.isPending ||
                passMarkValue.trim() === "" ||
                Number(passMarkValue) < 0 ||
                Number(passMarkValue) > 100
              }
              onClick={() =>
                editingPassMark &&
                passMarkMutation.mutate({
                  id: editingPassMark.id,
                  defaultPassMark: Number(passMarkValue),
                })
              }
            >
              {passMarkMutation.isPending ? "Saving..." : "Save pass mark"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  tone,
  description,
  loading,
  unavailable,
}: {
  title: string;
  value: number;
  icon: typeof Building2;
  tone: "emerald" | "blue" | "violet";
  description: string;
  loading: boolean;
  unavailable: boolean;
}) {
  const colors = {
    emerald: "border-emerald-100 bg-emerald-50 text-emerald-600",
    blue: "border-blue-100 bg-blue-50 text-blue-600",
    violet: "border-violet-100 bg-violet-50 text-violet-600",
  };
  return (
    <Card>
      <CardContent className="relative flex items-center gap-4 overflow-hidden p-5">
        <span
          className={
            "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border " + colors[tone]
          }
        >
          <Icon className="h-6 w-6" />
        </span>
        <div>
          <p className="text-sm font-medium text-slate-600">{title}</p>
          {unavailable ? (
            <p className="my-2 text-sm text-muted-foreground">Unavailable</p>
          ) : loading ? (
            <Skeleton className="my-2 h-8 w-16" />
          ) : (
            <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {value.toLocaleString()}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}
