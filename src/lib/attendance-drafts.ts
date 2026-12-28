import type { AttendanceContext, AttendanceRosterRow } from "./attendance-v2-api";
import type { EditableAttendanceRow } from "./attendance-entry";

export interface AttendanceDraft {
  context: AttendanceContext;
  rows: EditableAttendanceRow[];
  reason: string;
  offline: boolean;
  needsReview: boolean;
}

const storageKey = (owner: string, key: string) => `hti-attendance-v1:${owner}:${key}`;
export function readAttendanceCache<T>(owner: string, key: string): T | undefined {
  if (typeof window === "undefined") return;
  try {
    const value = localStorage.getItem(storageKey(owner, key));
    return value ? JSON.parse(value) as T : undefined;
  } catch { return; }
}
export function writeAttendanceCache(owner: string, key: string, value: unknown) {
  // Let callers report storage failures; an unsaved offline draft must never appear saved.
  localStorage.setItem(storageKey(owner, key), JSON.stringify(value));
}
export function removeAttendanceCache(owner: string, key: string) {
  localStorage.removeItem(storageKey(owner, key));
}
export async function cachedAttendanceRequest<T>(owner: string, key: string, request: () => Promise<T>) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const cached = readAttendanceCache<T>(owner, key);
    if (cached !== undefined) return cached;
    throw new Error("No offline cache is available. Load this selection while online first.");
  }
  const result = await request();
  try { writeAttendanceCache(owner, key, result); } catch { /* Online use is still available. */ }
  return result;
}

export function pendingAttendanceRows(rows: EditableAttendanceRow[]) {
  return rows.filter((r) => !r.attendance || r.status !== r.attendance.status ||
    r.remarks !== (r.attendance.remarks ?? ""));
}

/** Compare to the draft's baseline; never silently adopt newer record revisions. */
export function attendanceDraftConflicts(rows: EditableAttendanceRow[], latest: AttendanceRosterRow[]) {
  return pendingAttendanceRows(rows).some((row) => {
    const current = latest.find((r) => r.id === row.id);
    if (!current) return true;
    const before = row.attendance;
    const after = current.attendance;
    return before?.id !== after?.id || before?.revision !== after?.revision ||
      before?.status !== after?.status || (before?.remarks ?? "") !== (after?.remarks ?? "");
  });
}

/** Called only after the user reviews the fresh roster and explicitly accepts its revisions. */
export function reconcileAttendanceDraft(rows: EditableAttendanceRow[], latest: AttendanceRosterRow[]) {
  const pending = new Map(pendingAttendanceRows(rows).map((row) => [row.id, row]));
  return latest.map((row) => ({
    ...row,
    status: pending.get(row.id)?.status ?? row.attendance?.status ?? "Present",
    remarks: pending.get(row.id)?.remarks ?? row.attendance?.remarks ?? "",
  }));
}
