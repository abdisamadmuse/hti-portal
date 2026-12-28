import { apiRequest } from "./api";
import type { ApiListResponse, Department, User } from "./types";

export interface UserForm {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: string;
  teacherId: number | null;
  departmentIds: string[];
  attendanceShift: "Morning" | "Afternoon" | "All";
  isActive: boolean;
}
export const roleNeedsDepartment = (role: string) =>
  role === "HeadDepartment" || role === "AttendanceTaker";
export const roleNeedsShift = (role: string) => role === "AttendanceTaker";
export function linkedTeacherId(user: User) {
  const ref = user.teacherId ?? user.teacher;
  return Number(typeof ref === "object" ? ref?.id : ref) || null;
}
export function assignedTeachers(users: User[], editingId: number | null) {
  return new Set(users.filter((u) => u.id !== editingId).map(linkedTeacherId));
}
export function assignedDepartmentIds(user: Pick<User, "departmentId" | "departmentIds">) {
  const refs = user.departmentIds?.length
    ? user.departmentIds
    : user.departmentId
      ? [user.departmentId]
      : [];
  return [...new Set(refs.map((value) => (typeof value === "number" ? value : value.id)))];
}
export function userFormError(form: UserForm, editing = false) {
  if (!form.fullName.trim()) return "Enter the user's full name.";
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
    return "Enter a valid email address.";
  if (!form.phone.trim()) return "Enter a phone number.";
  if (!form.role) return "Select a role.";
  if ((!editing || form.password) && form.password.length < 6)
    return "Use a password with at least 6 characters.";
  if (form.role === "Teacher")
    return Number.isSafeInteger(form.teacherId) && Number(form.teacherId) > 0
      ? ""
      : "Select a teacher profile.";
  if (roleNeedsDepartment(form.role) && !form.departmentIds.length)
    return "Select at least one assigned department.";
  if (form.departmentIds.some((id) => !/^[1-9]\d*$/.test(id))) return "Select valid departments.";
  if (!["Morning", "Afternoon", "All"].includes(form.attendanceShift))
    return "Select a valid attendance shift.";
  return "";
}
export function userPayload(form: UserForm, editing = false) {
  const error = userFormError(form, editing);
  if (error) throw new Error(error);
  const account = {
    fullName: form.fullName.trim(),
    ...(form.email.trim() ? { email: form.email.trim() } : {}),
    phone: form.phone.trim(),
    ...(form.password ? { password: form.password } : {}),
    role: form.role,
    isActive: form.isActive,
  };
  if (form.role === "Teacher") return { ...account, teacherId: form.teacherId };
  const departmentIds = [...new Set(form.departmentIds.map(Number))];
  return {
    ...account,
    departmentIds,
    departmentId: departmentIds[0] ?? null,
    attendanceShift: form.attendanceShift,
  };
}
export const getUsers = () => apiRequest<ApiListResponse<User>>("/users");
export async function getUserDepartments() {
  const response = await apiRequest<ApiListResponse<Department> | Department[]>("/departments");
  return Array.isArray(response) ? response : response.data;
}
export const saveUser = ({ id, user }: { id: number | null; user: UserForm }) =>
  apiRequest<{ message: string; data: User }>(id ? `/users/${id}` : "/users", {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(userPayload(user, id != null)),
  });
export const setUserStatus = ({ id, enable }: { id: number; enable: boolean }) =>
  apiRequest<{ message: string; data: User }>(`/users/${id}`, {
    method: "PUT",
    body: JSON.stringify({ isActive: enable }),
  });
export const removeUser = (id: number) =>
  apiRequest<{ message: string }>(`/users/${id}`, { method: "DELETE" });
