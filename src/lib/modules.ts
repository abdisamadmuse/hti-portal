// First-term MVP scope. Keep deferred modules intact so they can be enabled later.
const enabledModulePaths = [
  "/exams",
  "/results",
  "/users",
  "/students",
  "/attendance",
  "/discipline",
  "/teachers",
  "/teacher-assignments",
  "/departments",
  "/subjects",
  "/grading-scales",
  "/programs",
  "/classes",
  "/terms",
  "/academic-years",
] as const;

export function isModulePathEnabled(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  return (
    path === "/" ||
    path === "/login" ||
    path === "/student-results" ||
    enabledModulePaths.some((root) => path === root || path.startsWith(`${root}/`))
  );
}
