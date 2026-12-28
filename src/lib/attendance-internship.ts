type ClassContext = { className?: string; departmentName?: string };
const normalize = (value = "") =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Schedule annotation only. Never creates a mark or changes expected counts. */
function internshipWeekdays(context: ClassContext): number[] {
  const className = normalize(context.className);
  if (
    !/\b(?:form|class)\s+(?:four|4|iv)\b/.test(className) &&
    !["four", "4", "iv"].includes(className)
  )
    return [];
  const department = normalize(context.departmentName)
    .replace(/^department (?:of )?/, "")
    .replace(/ department$/, "");
  if (["energy", "renewable energy"].includes(department)) return [2];
  if (department === "auto mechanic") return [6, 0];
  return [];
}
export function isInternshipVisit(context: ClassContext, date: string): boolean {
  return internshipWeekdays(context).includes(
    new Date(`${date.slice(0, 10)}T12:00:00Z`).getUTCDay(),
  );
}
export function internshipScheduleLabel(context: ClassContext): string | null {
  const days = internshipWeekdays(context);
  return days.length
    ? `Internship Visit: ${days.map((day) => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][day]).join(" and ")}`
    : null;
}
