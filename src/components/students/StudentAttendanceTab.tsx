import type { Student } from "@/lib/types";
import { AttendanceWorkspace } from "@/components/attendance/AttendanceWorkspace";

export function StudentAttendanceTab({ student }: { student: Student }) {
  return <AttendanceWorkspace studentId={student.id} studentName={student.fullName} reportsOnly />;
}
