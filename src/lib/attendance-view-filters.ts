export const emptyAttendanceViewFilters = {
  termId: "",
  departmentId: "",
  classId: "",
  classSectionId: "",
  subjectId: "",
  teacherId: "",
};
export function changeAttendanceViewFilter(
  current: typeof emptyAttendanceViewFilters,
  name: keyof typeof emptyAttendanceViewFilters,
  value: string,
) {
  if (name === "departmentId") return { ...emptyAttendanceViewFilters, departmentId: value };
  if (name === "classId")
    return {
      ...current,
      classId: value,
      classSectionId: "",
      termId: "",
      subjectId: "",
      teacherId: "",
    };
  return { ...current, [name]: value };
}
