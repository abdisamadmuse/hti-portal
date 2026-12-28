import { CalendarCheck, CheckCircle2, CircleX, Clock3, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttendanceStatus } from "@/lib/types";

export function AttendanceMetrics({
  counts,
  loading = false,
  draft = false,
  showFree = false,
}: {
  counts: Record<Exclude<AttendanceStatus, "Free">, number> & { Free?: number };
  showFree?: boolean;
  loading?: boolean;
  draft?: boolean;
}) {
  const metrics = [
    { label: "Total Students", icon: Users, tone: "blue", description: "Selected class" },
    {
      label: "Present",
      icon: CheckCircle2,
      tone: "emerald",
      description: "Recorded present marks",
    },
    { label: "Absent", icon: CircleX, tone: "rose", description: "Recorded absence marks" },
    { label: "Late", icon: Clock3, tone: "amber", description: "Recorded late arrivals" },
    { label: "Permission", icon: ShieldCheck, tone: "blue", description: "Recorded permissions" },
    ...(showFree
      ? [
          {
            label: "Free" as const,
            icon: ShieldCheck,
            tone: "violet",
            description: "Released students",
          },
        ]
      : []),
  ] as const;
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
      aria-label="Selected class and session attendance summary"
    >
      {metrics.map(({ label, icon: Icon, tone, description }) => (
        <Card key={label} className={"attendance-metric attendance-metric-" + tone}>
          <CardContent className="relative flex items-center gap-4 overflow-hidden p-4">
            <span className="attendance-metric-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {label === "Free" ? "Free (F)" : label}
              </p>
              {loading ? (
                <Skeleton className="my-1 h-7 w-14" />
              ) : (
                <p className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums">
                  {(label === "Total Students"
                    ? Object.values(counts).reduce((total, count) => total + (count ?? 0), 0)
                    : (counts[label] ?? 0)
                  ).toLocaleString()}
                </p>
              )}
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {label === "Total Students"
                  ? "Selected class"
                  : draft
                    ? "Not saved yet"
                    : "Saved this session"}
              </p>
            </div>
            <CalendarCheck aria-hidden="true" className="attendance-metric-watermark" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
