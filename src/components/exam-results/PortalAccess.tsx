import { useState } from "react";
import { KeyRound, Copy } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/dialog";
import { toast } from "sonner";

export function PortalAccess({
  student,
}: {
  student: { key: number; name: string; admission: string };
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<{ code: string; expiresAt: string }>();
  const [action, setAction] = useState<"issue" | "revoke">();
  async function change() {
    if (!action || busy) return;
    setBusy(true);
    try {
      const path = "/student-portal/access/" + student.key;
      if (action === "issue")
        setIssued(await apiRequest<{ code: string; expiresAt: string }>(path, { method: "POST" }));
      else {
        await apiRequest(path, { method: "DELETE" });
        toast.success("Student access revoked.");
        setOpen(false);
      }
      setAction(undefined);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setIssued(undefined);
          setAction(undefined);
          setOpen(true);
        }}
      >
        <KeyRound />
        Portal Code
      </Button>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!busy) {
            setOpen(v);
            setIssued(undefined);
            setAction(undefined);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Student portal access</DialogTitle>
            <DialogDescription>
              {student.name} · {student.admission}
            </DialogDescription>
          </DialogHeader>
          {issued ? (
            <>
              <p className="text-sm">
                Share this code privately with the student. It is shown once and expires on{" "}
                {new Date(issued.expiresAt).toLocaleDateString()}.
              </p>
              <strong className="select-all rounded-xl bg-emerald-50 p-4 text-center font-mono text-lg text-emerald-900">
                {issued.code}
              </strong>
              <Button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(issued.code);
                    toast.success("Code copied.");
                  } catch {
                    toast.error("Select the code to copy it manually.");
                  }
                }}
              >
                <Copy />
                Copy Code
              </Button>
            </>
          ) : action ? (
            <>
              <p>
                {action === "issue"
                  ? "Issue a new 90-day code? Any previous code will stop working."
                  : "Revoke this student’s code? They will need a new code to view results."}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" disabled={busy} onClick={() => setAction(undefined)}>
                  Cancel
                </Button>
                <Button
                  variant={action === "issue" ? "default" : "destructive"}
                  disabled={busy}
                  onClick={change}
                >
                  {busy ? "Saving…" : "Confirm"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm">
                A private code and admission number give this student access to their published
                results.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setAction("issue")}>Issue New Code</Button>
                <Button variant="outline" onClick={() => setAction("revoke")}>
                  Revoke Code
                </Button>
              </div>
            </>
          )}
          <a
            className="text-sm font-medium text-primary underline"
            target="_blank"
            rel="noopener noreferrer"
            href="/student-results"
          >
            Open student portal
          </a>
        </DialogContent>
      </Dialog>
    </>
  );
}
