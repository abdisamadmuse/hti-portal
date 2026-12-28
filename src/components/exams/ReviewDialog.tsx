import { classLabel, subjectInfo } from "@/lib/exam-configuration";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { id, label, syncExam, transition } from "@/lib/exam-api";
import { issues, summary } from "@/lib/exam-configuration";
import { Modal, Stats, type Workspace } from "./ConfigurationFields";
import { Notice } from "./shared";
export function ReviewDialog({
  w,
  opening,
  target,
}: {
  w: Workspace;
  opening: boolean;
  target?: Workspace["classes"][number];
}) {
  const [confirm, setConfirm] = useState(opening);
  const client = useQueryClient();
  const list = target ? w.list.filter((a) => id(a.classId) === id(target)) : w.list;
  const checks = list.map((a) => ({ a, errors: issues(a) }));
  const valid = checks.filter((c) => c.a.isActive && !c.errors.length);
  const invalid = checks.filter((c) => c.errors.length);
  const blocked = !valid.length;
  const draft = w.exam.status === "Draft";
  const classes = new Map(
    (target ? [target] : w.classes).map((c) => [
      id(c),
      { name: classLabel(c), dept: id(c.departmentId) },
    ]),
  );
  for (const a of list)
    if (!classes.has(id(a.classId)))
      classes.set(id(a.classId), { name: label(a.classId), dept: id(a.departmentId) });
  const groups = [...new Set([...classes.values()].map((c) => c.dept))];
  const empty = [...classes.keys()].filter(
    (key) => !checks.some((c) => id(c.a.classId) === key && c.a.isActive),
  );
  const mutation = useMutation({
    mutationFn: async () => {
      if (target || !draft || blocked)
        throw Error("At least one valid active assignment is required in Draft.");
      return transition(w.exam, "Open Exam");
    },
    onError: (e) => {
      toast.error(e.message);
      void w.refresh();
    },
    onSuccess: async (result) => {
      syncExam(client, result);
      toast.success(result.message || "Exam opened.");
      w.close();
      await w.refresh();
    },
  });
  return (
    <Modal
      w={w}
      target={target}
      title={
        target ? "Review Class" : confirm ? "Open Exam for All Classes" : "Review Configuration"
      }
      busy={mutation.isPending}
    >
      <section className="space-y-3">
        <Stats values={summary(list)} />
        {blocked && draft && !target && (
          <Notice error>Opening blocked. Configure at least one valid active subject.</Notice>
        )}
        {(!!empty.length || !!invalid.length) && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Review warnings · {empty.length} classes without active subjects · {invalid.length}{" "}
            invalid configurations. Classes without assignments do not have to participate.
          </p>
        )}
        <div className="max-h-[36vh] space-y-3 overflow-auto">
          {groups.map((d) => (
            <div key={d}>
              <h3 className="font-semibold">{label(d, w.departments)}</h3>
              {[...classes]
                .filter(([, c]) => c.dept === d)
                .map(([key, c]) => {
                  const items = checks.filter((row) => id(row.a.classId) === key);
                  return (
                    <div key={key} className="border-b py-2 text-sm">
                      <p className="flex flex-wrap justify-between gap-2">
                        <span>{c.name}</span>
                        <span
                          className={
                            empty.includes(key) ? "text-amber-700" : "text-muted-foreground"
                          }
                        >
                          {items.filter((r) => r.a.isActive).length} active ·{" "}
                          {items.filter((r) => !r.a.isActive).length} inactive
                        </span>
                      </p>
                      {items
                        .filter((r) => r.errors.length)
                        .map((r) => (
                          <p className="text-amber-800" key={id(r.a)}>
                            {subjectInfo(r.a, w.subjects).name} · {r.errors.join(" · ")}
                          </p>
                        ))}
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
        {confirm && draft && (
          <p className="rounded-xl border p-3 text-sm">
            Opening this examination will lock subject configurations and enable marks entry. Please
            confirm that the selected subjects and assessment settings are correct.
          </p>
        )}
        {mutation.error && <Notice error>{mutation.error.message}</Notice>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={mutation.isPending} onClick={w.close}>
            {target ? "Close" : "Cancel"}
          </Button>
          {draft && !target && (
            <Button
              disabled={blocked || mutation.isPending}
              onClick={() => (confirm ? mutation.mutate() : setConfirm(true))}
            >
              {mutation.isPending ? "Opening…" : confirm ? "Confirm Open Exam" : "Open Exam"}
            </Button>
          )}
        </div>
      </section>
    </Modal>
  );
}
