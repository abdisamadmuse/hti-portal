import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Search,
  ChevronDown,
  LogOut,
  User,
  Settings as SettingsIcon,
  ArrowUpRight,
  Home,
  ChevronRight,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAcademicYears } from "@/lib/academic-years-api";
import { StudentYearContext } from "@/components/students/StudentYearContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { getStoredUser, logoutAndRedirect } from "@/lib/auth";
import type { AuthUser } from "@/lib/types";
import { canAccessPath, homeForRole } from "@/lib/rbac";

const TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/academic-years": "Academic Years",
  "/exams/dashboard": "Exam Dashboard",
  "/exams/review": "Review & Publish",
  "/results/term": "Term Results",
  "/results/report-cards": "Report Cards",
  "/exams/manage": "Manage Exams",
  "/exams/subjects": "Exam Subjects",
  "/exams/marks-entry": "Marks Entry",
  "/exams/import-marks": "Import Marks",
  "/terms": "Terms",
  "/students": "Students",
  "/teachers": "Teachers",
  "/teacher-assignments": "Teacher Assignments",
  "/departments": "Departments",
  "/programs": "Programs",
  "/classes": "Classes",
  "/subjects": "Subjects",
  "/grading-scales": "Grading Scales",
  "/attendance": "Attendance",
  "/attendance/reports": "Attendance Reports",
  "/attendance/follow-up": "Absence Follow-up",
  "/finance": "Finance",
  "/discipline": "Discipline",
  "/reports": "Reports",
  "/users": "Users & Roles",
  "/settings": "Settings",
};

export function DashboardLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const title = pathname.startsWith("/teachers/")
    ? "Teacher Profile"
    : pathname.startsWith("/students/")
      ? pathname === "/students/new"
        ? "New Student"
        : pathname.startsWith("/students/edit/")
          ? "Edit Student"
          : "Student Profile"
      : (TITLES[pathname] ?? "Dashboard");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [yearFilter, setYearFilter] = useState("all");
  const yearsQuery = useQuery({
    queryKey: ["academic-years"],
    queryFn: getAcademicYears,
    enabled: (pathname === "/students" || pathname === "/") && !!user,
  });
  const years = Array.isArray(yearsQuery.data) ? yearsQuery.data : (yearsQuery.data?.data ?? []);
  const [moduleSearch, setModuleSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);
  const initials = user?.fullName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  useEffect(() => {
    const storedUser = getStoredUser();
    setUser(storedUser);
    setHydrated(true);
    if (!storedUser) void navigate({ to: "/login", replace: true });
  }, [navigate]);

  useEffect(() => {
    if (user && !canAccessPath(user, pathname)) {
      void navigate({ to: homeForRole(user.role), replace: true });
    }
  }, [navigate, pathname, user]);

  if (!hydrated || !user || !canAccessPath(user, pathname)) return null;

  const attendanceReportPage = pathname === "/attendance" || pathname === "/attendance/reports";
  return (
    <StudentYearContext.Provider value={{ yearFilter, setYearFilter }}>
      <SidebarProvider>
        <div className="portal-shell flex min-h-screen w-full bg-background">
          <AppSidebar user={user} />
          <SidebarInset className="min-w-0 flex-1">
            <header className="sticky top-0 z-20 flex h-20 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur md:px-6">
              {attendanceReportPage ? (
                <nav
                  aria-label="Breadcrumb"
                  className="attendance-report-breadcrumb flex min-w-0 items-center gap-3 text-sm text-slate-500"
                >
                  <SidebarTrigger className="text-foreground lg:hidden" />
                  <Link to="/" aria-label="Dashboard">
                    <Home className="h-4 w-4" />
                  </Link>
                  <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
                  <Link className="hidden sm:inline-flex" to="/attendance">
                    Attendance
                  </Link>
                  <ChevronRight className="h-3 w-3 text-slate-300" aria-hidden="true" />
                  <span aria-current="page" className="truncate">
                    Attendance Records
                  </span>
                </nav>
              ) : (
                <>
                  <SidebarTrigger className="text-foreground" />
                  <Separator orientation="vertical" className="h-6" />
                  <div className="flex min-w-0 flex-col">
                    <h1 className="truncate text-lg font-semibold text-foreground leading-tight">
                      {title}
                    </h1>
                    <p className="hidden text-xs text-muted-foreground md:block">
                      {pathname.startsWith("/students")
                        ? "Academics / Students"
                        : pathname === "/"
                          ? "HTI Connect / Dashboard"
                          : "HTI Connect / Academic workspace"}
                    </p>
                  </div>
                </>
              )}
              <div className="ml-auto flex items-center gap-2 md:gap-3">
                <div className="relative hidden xl:block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={searchRef}
                    aria-label="Find a module"
                    placeholder="Find a module..."
                    value={moduleSearch}
                    onChange={(event) => setModuleSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setModuleSearch("");
                    }}
                    className="h-10 w-52 rounded-xl bg-muted/50 pl-9 lg:w-64"
                  />
                  {moduleSearch.trim() && (
                    <div className="absolute right-0 top-12 z-30 max-h-80 w-72 overflow-auto rounded-xl border bg-popover p-2 shadow-xl">
                      {Object.entries(TITLES)
                        .filter(
                          ([path, label]) =>
                            canAccessPath(user, path) &&
                            label.toLowerCase().includes(moduleSearch.trim().toLowerCase()),
                        )
                        .map(([path, label]) => (
                          <Link
                            key={path}
                            to={path}
                            onClick={() => setModuleSearch("")}
                            className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm hover:bg-accent focus-visible:bg-accent"
                          >
                            {label}
                            <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                          </Link>
                        ))}
                      {!Object.entries(TITLES).some(
                        ([path, label]) =>
                          canAccessPath(user, path) &&
                          label.toLowerCase().includes(moduleSearch.trim().toLowerCase()),
                      ) && (
                        <p className="px-3 py-4 text-sm text-muted-foreground">
                          No matching modules.
                        </p>
                      )}
                    </div>
                  )}
                </div>
                {pathname === "/" && <div id="academic-period" className="hidden xl:block" />}
                {pathname === "/students" && (
                  <div className="hidden xl:block">
                    <Select value={yearFilter} onValueChange={setYearFilter}>
                      <SelectTrigger aria-label="Academic year" className="h-10 w-40 rounded-xl">
                        <SelectValue placeholder="Academic year" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All academic years</SelectItem>
                        {years.map((year) => (
                          <SelectItem key={year.id} value={String(year.id)}>
                            {year.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <Badge
                  variant="outline"
                  className={
                    attendanceReportPage || pathname === "/"
                      ? "hidden"
                      : "hidden gap-2 rounded-full px-3 py-1.5 2xl:flex"
                  }
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                  Academic workspace
                </Badge>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="flex h-auto items-center gap-2 px-2 py-1.5">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="hidden max-w-44 text-left xl:block">
                        <p className="truncate text-sm font-medium leading-tight">
                          {user.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground leading-tight">
                          {user.role === "ExamManager" ? "Head of Exams" : user.role}
                        </p>
                      </div>
                      <ChevronDown className="hidden h-4 w-4 text-muted-foreground xl:block" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>My Account</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem>
                      <User className="mr-2 h-4 w-4" /> Profile
                    </DropdownMenuItem>
                    {canAccessPath(user, "/settings") && (
                      <DropdownMenuItem asChild>
                        <Link to="/settings">
                          <SettingsIcon className="mr-2 h-4 w-4" /> Settings
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => {
                        setUser(null);
                        queryClient.clear();
                        logoutAndRedirect();
                      }}
                    >
                      <LogOut className="mr-2 h-4 w-4" /> Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main className="portal-main workspace-surface w-full min-w-0 flex-1 space-y-6 p-4 md:p-7 lg:p-8">
              {children}
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </StudentYearContext.Provider>
  );
}
