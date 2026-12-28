import { attendanceStatusLabel } from "@/lib/attendance-status";

export function AttendanceStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={
        status === "Free"
          ? "inline-flex rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700"
          : "text-sm"
      }
    >
      {attendanceStatusLabel(status)}
    </span>
  );
}
