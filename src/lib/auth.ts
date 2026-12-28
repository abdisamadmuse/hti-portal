import { apiRequest } from "@/lib/api";
import type { AuthUser, LoginInput, LoginResponse } from "@/lib/types";

const AUTHORIZED_ROLES: AuthUser["role"][] = [
  "SuperAdmin",
  "Director",
  "DeputyDirector",
  "HeadDepartment",
  "StudentAffairs",
  "AttendanceTaker",
  "Teacher",
  "ExamManager",
];

export async function login(input: LoginInput) {
  const identifier = input.identifier.trim();
  const response = await apiRequest<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: identifier,
      password: input.password,
    }),
  });

  if (!AUTHORIZED_ROLES.includes(response.user.role)) {
    throw new Error("This account is not authorized to access the dashboard");
  }

  if (typeof window !== "undefined") {
    localStorage.setItem("hti_token", response.token);
    localStorage.setItem("hti_user", JSON.stringify(response.user));
  }
  return response;
}

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("hti_token");
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const token = getToken();
  const value = localStorage.getItem("hti_user");
  if (!token || !value) return null;

  try {
    const payload = JSON.parse(atob(token.split(".")[1])) as { exp?: number };
    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      logout();
      return null;
    }
    const user = JSON.parse(value) as AuthUser;
    return AUTHORIZED_ROLES.includes(user.role) ? user : null;
  } catch {
    logout();
    return null;
  }
}

export function logout() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("hti_token");
  localStorage.removeItem("hti_user");
}

export function logoutAndRedirect() {
  logout();
  // Replace the protected document so stale layout/router state cannot redirect back.
  if (typeof window !== "undefined") window.location.replace("/login");
}
