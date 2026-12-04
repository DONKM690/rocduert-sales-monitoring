"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  LayoutDashboard,
  Users,
  BriefcaseBusiness,
  Activity,
  Target,
  Menu,
  X,
  Bell,
  Search,
  ChevronDown,
  ChevronRight,
  LogOut,
  Building2,
  UserRound,
  Settings,
} from "lucide-react";

import { account } from "@/lib/appwrite";

interface EmployeeDashboardLayoutProps {
  children: React.ReactNode;
}

interface EmployeeProfile {
  full_name?: string;
  name?: string;
  username?: string;
  designation?: string;
  position?: string;
  role?: string;
  is_active?: boolean;
  [key: string]: unknown;
}

const navigation = [
  {
    title: "MAIN MENU",
    items: [
      { label: "Dashboard", href: "/employee", icon: LayoutDashboard },
      { label: "My Clients", href: "/employee/clients", icon: Users },
      { label: "My Sales", href: "/employee/deals", icon: BriefcaseBusiness },
    ],
  },
  {
    title: "WORK MANAGEMENT",
    items: [
      { label: "Activities & Tasks", href: "/employee/activities", icon: Activity },
      { label: "My Targets", href: "/employee/targets", icon: Target },
    ],
  },
  {
    title: "PERSONAL",
    items: [
      { label: "Notifications", href: "/employee/notifications", icon: Bell },
      { label: "Settings", href: "/employee/settings", icon: Settings },
    ],
  },
];

function getPageTitle(pathname: string) {
  if (pathname === "/employee") return "Employee Dashboard";
  if (pathname.startsWith("/employee/clients")) return "My Clients";
  if (pathname.startsWith("/employee/deals")) return "My Sales Pipeline";
  if (pathname.startsWith("/employee/activities")) return "Activities & Tasks";
  if (pathname.startsWith("/employee/targets")) return "My Targets";
  if (pathname.startsWith("/employee/notifications")) return "Notifications";
  if (pathname.startsWith("/employee/settings")) return "Settings";

  return "Employee Workspace";
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) return "EM";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export default function EmployeeDashboardLayout({
  children,
}: EmployeeDashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Authentication and employee profile states
  const [authorized, setAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [employeeName, setEmployeeName] = useState("Employee");
  const [employeeDesignation, setEmployeeDesignation] = useState("Employee");

  // ==========================================
  // EMPLOYEE AUTHENTICATION & PROFILE
  // ==========================================

  useEffect(() => {
    let isMounted = true;

    const verifyEmployeeAccess = async () => {
      try {
        // 1. Check Appwrite session
        await account.get();

        // 2. Generate JWT
        const jwtResponse = await account.createJWT();

        // 3. Verify user and retrieve the logged-in employee profile
        const response = await fetch("/api/auth/profile", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${jwtResponse.jwt}`,
          },
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Authentication failed");
        }

        const data = await response.json();
        const profile = data?.profile as EmployeeProfile | undefined;

        // 4. Check account status
        if (!data?.success || !profile || profile.is_active !== true) {
          throw new Error("Invalid or inactive account");
        }

        const role = String(profile.role || "").toLowerCase();

        // 5. Admin cannot access Employee dashboard
        if (role === "admin") {
          router.replace("/admin");
          return;
        }

        // 6. Only Employee can access this dashboard
        if (role !== "employee") {
          throw new Error("Unauthorized access");
        }

        if (isMounted) {
          const name =
            profile.full_name ||
            profile.name ||
            profile.username ||
            "Employee";

          const designation =
            profile.designation ||
            profile.position ||
            "Employee";

          setEmployeeName(String(name));
          setEmployeeDesignation(String(designation));
          setAuthorized(true);
        }
      } catch {
        // No valid session or unauthorized user
        router.replace("/login");
      } finally {
        if (isMounted) {
          setCheckingAuth(false);
        }
      }
    };

    verifyEmployeeAccess();

    return () => {
      isMounted = false;
    };
  }, [router]);

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = async () => {
    setProfileOpen(false);
    setSidebarOpen(false);
    setAuthorized(false);

    try {
      await account.deleteSession("current");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      router.replace("/login");
    }
  };

  // ==========================================
  // LOADING / AUTHENTICATION SCREEN
  // ==========================================

  if (checkingAuth || !authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F5EF]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#5478C8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-medium text-[#393B32]">
            Verifying access...
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // PAGE DETAILS
  // ==========================================

  const pageTitle = getPageTitle(pathname);
  const employeeInitials = getInitials(employeeName);

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#393B32]">
      {/* MOBILE OVERLAY */}
      {sidebarOpen && (
        <button
          aria-label="Close navigation menu"
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[270px] flex-col border-r border-[#DCE3F0] bg-[#EDF1FA] shadow-sm transition-transform duration-300 ease-in-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        {/* BRAND */}
        <div className="flex h-[84px] shrink-0 items-center justify-between border-b border-[#DCE3F0] px-5">
          <Link
            href="/employee"
            onClick={closeSidebar}
            className="flex items-center gap-3"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5478C8] text-white shadow-sm">
              <Building2 size={24} />
            </div>

            <div>
              <h1 className="text-[21px] font-bold tracking-tight text-[#393B32]">
                Rocduert
              </h1>
              <p className="mt-0.5 text-[9px] font-bold tracking-[2px] text-[#77796C]">
                SALES MANAGEMENT
              </p>
            </div>
          </Link>

          <button
            onClick={closeSidebar}
            className="rounded-lg p-2 text-[#6F7FA1] transition hover:bg-[#DCE6FA] lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* NAVIGATION */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          {navigation.map((section) => (
            <div key={section.title} className="mb-8 last:mb-0">
              <p className="mb-4 px-3 text-[10px] font-bold tracking-[1.8px] text-[#7D89A0]">
                {section.title}
              </p>

              <div className="space-y-1.5">
                {section.items.map((item) => {
                  const Icon = item.icon;

                  const active =
                    pathname === item.href ||
                    (item.href !== "/employee" &&
                      pathname.startsWith(item.href + "/"));

                  const isNotification =
                    item.href === "/employee/notifications";

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeSidebar}
                      aria-current={active ? "page" : undefined}
                      className={`group flex items-center justify-between rounded-xl px-3 py-3 text-[13px] font-semibold transition-all duration-200 ${
                        active
                          ? "bg-[#5478C8] text-white shadow-sm shadow-[#5478C8]/20"
                          : "text-[#55574C] hover:bg-[#DCE6FA] hover:text-[#3F5F9F]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          size={19}
                          strokeWidth={active ? 2.3 : 1.9}
                          className={
                            active
                              ? "text-white"
                              : "text-[#7B8FB8] group-hover:text-[#5478C8]"
                          }
                        />
                        <span>{item.label}</span>
                      </span>

                      {isNotification && !active && (
                        <span
                          className="h-2 w-2 rounded-full bg-[#D96B55]"
                          aria-label="Unread notifications"
                        />
                      )}

                      {active && (
                        <ChevronRight
                          size={16}
                          className="text-white/80"
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* EMPLOYEE PROFILE */}
        <div className="shrink-0 border-t border-[#DCE3F0] p-4">
          <Link
            href="/employee/settings"
            onClick={closeSidebar}
            className="flex items-center gap-3 rounded-2xl border border-[#DCE3F0] bg-[#F7F9FD] p-3 transition hover:border-[#C5D3EB] hover:bg-white"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DCE6FA] text-sm font-bold text-[#5478C8]">
              {employeeInitials}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#393B32]">
                {employeeName}
              </p>
              <p className="mt-0.5 truncate text-xs text-[#77796C]">
                {employeeDesignation}
              </p>
            </div>

            <ChevronRight
              size={16}
              className="shrink-0 text-[#8B96AA]"
            />
          </Link>

          <button
            onClick={handleLogout}
            className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#77796C] transition hover:bg-[#DCE6FA] hover:text-[#3F5F9F]"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN AREA */}
      <div className="min-h-screen lg:pl-[270px]">
        {/* TOPBAR */}
        <header className="sticky top-0 z-30 flex h-[84px] items-center justify-between border-b border-[#E8E2D6] bg-[#FFFCF5]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          {/* LEFT */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-[#E8E2D6] bg-white p-2.5 text-[#625D50] transition hover:bg-[#F5F0E6] lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>

            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-[#393B32] sm:text-xl">
                {pageTitle}
              </h2>
              <p className="hidden text-xs text-[#77796C] sm:block">
                Welcome back! Here&apos;s your workspace overview.
              </p>
            </div>
          </div>

          {/* RIGHT */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* SEARCH */}
            <div className="hidden items-center gap-2 rounded-xl border border-[#E8E2D6] bg-white px-3 py-2.5 xl:flex">
              <Search size={17} className="text-[#999184]" />
              <input
                type="text"
                placeholder="Search..."
                aria-label="Search"
                className="w-32 bg-transparent text-sm outline-none placeholder:text-[#999184]"
              />
              <span className="rounded border border-[#E8E2D6] px-1.5 py-0.5 text-[10px] text-[#999184]">
                /
              </span>
            </div>

            {/* NOTIFICATIONS */}
            <Link
              href="/employee/notifications"
              aria-label="Notifications"
              className={`relative rounded-xl p-2.5 transition ${
                pathname.startsWith("/employee/notifications")
                  ? "bg-[#EAF0FF] text-[#5478C8]"
                  : "text-[#77796C] hover:bg-[#EAF0FF] hover:text-[#5478C8]"
              }`}
            >
              <Bell size={20} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-[#FFFCF5] bg-[#D96B55]" />
            </Link>

            {/* PROFILE */}
            <div className="relative">
              <button
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-expanded={profileOpen}
                aria-haspopup="true"
                className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition hover:bg-[#EAF0FF] sm:gap-3 sm:px-3"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E5EAF5] text-xs font-bold text-[#5478C8]">
                  {employeeInitials}
                </div>

                <div className="hidden text-left sm:block">
                  <p className="text-sm font-semibold text-[#393B32]">
                    {employeeName}
                  </p>
                  <p className="text-xs text-[#77796C]">
                    {employeeDesignation}
                  </p>
                </div>

                <ChevronDown
                  size={15}
                  className={`hidden text-[#77796C] transition-transform sm:block ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* PROFILE DROPDOWN */}
              {profileOpen && (
                <>
                  <button
                    className="fixed inset-0 z-40 cursor-default"
                    aria-label="Close profile menu"
                    onClick={() => setProfileOpen(false)}
                  />

                  <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-[#E8E2D6] bg-white p-2 shadow-xl">
                    <div className="border-b border-[#F0EEE9] px-3 py-3">
                      <p className="text-sm font-semibold text-[#393B32]">
                        {employeeName}
                      </p>
                      <p className="mt-1 text-xs text-[#77796C]">
                        {employeeDesignation}
                      </p>
                    </div>

                    <div className="p-1">
                      <Link
                        href="/employee"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#625D50] transition hover:bg-[#EAF0FF] hover:text-[#5478C8]"
                      >
                        <UserRound size={17} />
                        My Dashboard
                      </Link>

                      <Link
                        href="/employee/settings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#625D50] transition hover:bg-[#EAF0FF] hover:text-[#5478C8]"
                      >
                        <Settings size={17} />
                        Settings
                      </Link>

                      <Link
                        href="/employee/notifications"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#625D50] transition hover:bg-[#EAF0FF] hover:text-[#5478C8]"
                      >
                        <Bell size={17} />
                        Notifications
                      </Link>

                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-500 transition hover:bg-red-50"
                      >
                        <LogOut size={17} />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="min-h-[calc(100vh-84px)]">{children}</main>
      </div>
    </div>
  );
}