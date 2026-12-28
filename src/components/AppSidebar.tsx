import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ClipboardList,
  GraduationCap,
  Users,
  Building2,
  BookOpen,
  School,
  Library,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Wallet,
  ShieldAlert,
  FileBarChart,
  UserCog,
  Settings,
  Upload,
  SlidersHorizontal,
  FileText,
  BarChart3,
  Building,
  Scale,
  ScanSearch,
  History,
  ChevronRight,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { AuthUser } from "@/lib/types";
import { canAccessPath, homeForRole } from "@/lib/rbac";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const items = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Students", url: "/students", icon: GraduationCap },
  { title: "Teachers", url: "/teachers", icon: Users },
  { title: "Departments", url: "/departments", icon: Building2 },
  { title: "Attendance", url: "/attendance", icon: CalendarCheck },
  { title: "Examinations", url: "/exams", icon: ClipboardList },
  { title: "Results", url: "/results", icon: FileBarChart },
  { title: "Finance", url: "/finance", icon: Wallet },
  { title: "Discipline", url: "/discipline", icon: ShieldAlert },
  { title: "Reports", url: "/reports", icon: FileBarChart },
  { title: "Users & Roles", url: "/users", icon: UserCog },
  { title: "Settings", url: "/settings", icon: Settings },
] as const;

const configurationItems = [
  { title: "Terms", url: "/terms", icon: CalendarRange },
  { title: "Academic Years", url: "/academic-years", icon: CalendarDays },
  { title: "Classes", url: "/classes", icon: School },
  { title: "Programs", url: "/programs", icon: BookOpen },
  { title: "Subjects", url: "/subjects", icon: Library },
  { title: "Grading Scales", url: "/grading-scales", icon: Scale },
] as const;

export function AppSidebar({ user }: { user: AuthUser }) {
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const visibleConfigurationItems = configurationItems.filter((item) =>
    canAccessPath(user, item.url),
  );
  const configurationActive = visibleConfigurationItems.some(
    (item) => pathname === item.url || pathname.startsWith(`${item.url}/`),
  );
  const [configurationOpen, setConfigurationOpen] = useState(configurationActive);
  const [teachersOpen, setTeachersOpen] = useState(
    pathname === "/teachers" ||
      pathname.startsWith("/teachers/") ||
      pathname === "/teacher-assignments",
  );
  const [attendanceOpen, setAttendanceOpen] = useState(pathname.startsWith("/attendance"));
  const [resultsOpen, setResultsOpen] = useState(pathname.startsWith("/results"));
  const scope = useRouterState({ select: (s) => s.location.search }) as {
    examId?: number;
    classId?: number;
  };
  const [examsOpen, setExamsOpen] = useState(pathname.startsWith("/exams"));

  useEffect(() => {
    if (configurationActive) setConfigurationOpen(true);
  }, [configurationActive, pathname]);

  useEffect(() => {
    if (
      pathname === "/teachers" ||
      pathname.startsWith("/teachers/") ||
      pathname === "/teacher-assignments"
    )
      setTeachersOpen(true);
    if (pathname.startsWith("/attendance")) setAttendanceOpen(true);
    if (pathname.startsWith("/results")) setResultsOpen(true);
    if (pathname.startsWith("/exams")) setExamsOpen(true);
  }, [pathname]);

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border/60">
      <SidebarHeader className="border-b border-sidebar-border/60 px-2 py-4">
        <Link
          to={homeForRole(user.role)}
          className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-sidebar-accent"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-lg font-bold text-white shadow-sm ring-1 ring-white/15">
            <GraduationCap className="h-6 w-6" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight text-sidebar-foreground">
                Hargeisa Technical
              </span>
              <span className="text-xs text-sidebar-foreground/70">Institute · Somaliland</span>
            </div>
          )}
        </Link>
      </SidebarHeader>
      <SidebarContent
        className="px-1 py-2"
        onClickCapture={(event) => {
          if (isMobile && (event.target as HTMLElement).closest("a[href]")) setOpenMobile(false);
        }}
      >
        <SidebarGroup className="py-1">
          {!collapsed && (
            <SidebarGroupLabel className="text-sidebar-foreground/60">WORKSPACE</SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu>
              {items
                .filter((item) => canAccessPath(user, item.url))
                .map((item) => {
                  const active =
                    pathname === item.url ||
                    (item.url === "/students" && pathname.startsWith("/students/")) ||
                    (item.title === "Attendance" && pathname.startsWith("/attendance/"));
                  if (item.title === "Examinations" || item.title === "Results") {
                    const results = item.title === "Results";
                    const pages = results
                      ? ([
                          ["/results/term", "Term Results"],
                          ["/results/report-cards", "Report Cards"],
                        ] as const)
                      : ([
                          ["/exams/dashboard", "Exam Dashboard"],
                          ["/exams/manage", "Manage Exams"],
                          ["/exams/subjects", "Exam Subjects"],
                          ["/exams/marks-entry", "Marks Entry"],
                          ["/exams/import-marks", "Import Marks"],
                          ["/exams/review", "Review & Publish"],
                        ] as const);
                    return (
                      <Collapsible
                        key={item.title}
                        open={!collapsed && (results ? resultsOpen : examsOpen)}
                        onOpenChange={results ? setResultsOpen : setExamsOpen}
                        asChild
                      >
                        <SidebarMenuItem className="group/collapsible">
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                              tooltip={item.title}
                              isActive={pathname.startsWith(item.url)}
                              onClick={() => collapsed && toggleSidebar()}
                            >
                              <item.icon />
                              <span>{item.title}</span>
                              <ChevronRight className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {pages.map(([to, name]) => (
                                <SidebarMenuSubItem key={to}>
                                  <SidebarMenuSubButton asChild isActive={pathname === to}>
                                    <Link
                                      to={to}
                                      search={{ examId: scope.examId, classId: scope.classId }}
                                      onClick={() => isMobile && setOpenMobile(false)}
                                    >
                                      {name}
                                    </Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    );
                  }
                  if (item.title === "Teachers") {
                    return (
                      <Collapsible
                        key={item.title}
                        open={!collapsed && teachersOpen}
                        onOpenChange={setTeachersOpen}
                        asChild
                      >
                        <SidebarMenuItem className="group/collapsible">
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                              isActive={
                                pathname === "/teachers" ||
                                pathname.startsWith("/teachers/") ||
                                pathname === "/teacher-assignments"
                              }
                              tooltip={item.title}
                              onClick={() => collapsed && toggleSidebar()}
                              className="data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground"
                            >
                              <item.icon className="h-4 w-4" />
                              <span>{item.title}</span>
                              <ChevronRight className="ml-auto h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out data-[state=open]:fade-in">
                            <SidebarMenuSub className="mt-1">
                              <SidebarMenuSubItem>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={
                                    pathname === "/teachers" || pathname.startsWith("/teachers/")
                                  }
                                >
                                  <Link to="/teachers">Teachers</Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                              <SidebarMenuSubItem>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={pathname === "/teacher-assignments"}
                                >
                                  <Link to="/teacher-assignments">Assignments</Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    );
                  }
                  if (item.title === "Attendance") {
                    return (
                      <Collapsible
                        key={item.title}
                        open={!collapsed && attendanceOpen}
                        onOpenChange={setAttendanceOpen}
                        asChild
                      >
                        <SidebarMenuItem className="group/collapsible">
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                              isActive={active}
                              tooltip={item.title}
                              onClick={() => collapsed && toggleSidebar()}
                              className="data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground"
                            >
                              <item.icon className="h-4 w-4" />
                              <span>{item.title}</span>
                              <ChevronRight className="ml-auto h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out data-[state=open]:fade-in">
                            <SidebarMenuSub className="mt-1">
                              <SidebarMenuSubItem>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={
                                    pathname === "/attendance" || pathname === "/attendance/reports"
                                  }
                                >
                                  <Link to="/attendance">Reports</Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                              {canAccessPath(user, "/attendance/follow-up") && (
                                <SidebarMenuSubItem>
                                  <SidebarMenuSubButton
                                    asChild
                                    isActive={pathname === "/attendance/follow-up"}
                                  >
                                    <Link to="/attendance/follow-up">Absence follow-up</Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              )}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    );
                  }
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.title}
                        className="data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:font-medium hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      >
                        <Link to={item.url} className="flex items-center gap-3">
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              {visibleConfigurationItems.length > 0 && (
                <Collapsible
                  open={!collapsed && configurationOpen}
                  onOpenChange={setConfigurationOpen}
                  asChild
                >
                  <SidebarMenuItem className="group/collapsible">
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        isActive={configurationActive}
                        tooltip="Configuration"
                        onClick={() => {
                          if (collapsed) {
                            toggleSidebar();
                            setConfigurationOpen(true);
                          }
                        }}
                        className="data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground"
                      >
                        <Settings className="h-4 w-4" />
                        <span>Configuration</span>
                        <ChevronRight className="ml-auto h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub className="mt-1">
                        {visibleConfigurationItems.map((item) => (
                          <SidebarMenuSubItem key={item.url}>
                            <SidebarMenuSubButton
                              asChild
                              isActive={
                                pathname === item.url || pathname.startsWith(`${item.url}/`)
                              }
                            >
                              <Link to={item.url}>
                                <item.icon className="h-4 w-4" />
                                <span>{item.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {!collapsed && (
        <SidebarFooter className="m-3 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-200">
            <span className="h-2 w-2 rounded-full bg-teal-300" /> HTI CONNECT
          </div>
          <p className="mt-1 text-xs leading-relaxed text-sidebar-foreground/60">
            One workspace. Every learner.
          </p>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}
