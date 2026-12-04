"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  LayoutDashboard,
  Users,
  UserRound,
  BriefcaseBusiness,
  Activity,
  Target,
  ChartNoAxesCombined,
  Settings,
  Bell,
  LogOut,
  X,
  Building2,
  ChevronRight,
} from "lucide-react";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const menuItems = [
  {
    title: "MAIN MENU",
    items: [
      { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { name: "Employees", href: "/admin/employees", icon: Users },
      { name: "Clients", href: "/admin/clients", icon: UserRound },
      {
        name: "Sales Pipeline",
        href: "/admin/pipeline",
        icon: BriefcaseBusiness,
      },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { name: "Activities", href: "/admin/activities", icon: Activity },
      { name: "Targets", href: "/admin/targets", icon: Target },
      {
        name: "Analytics",
        href: "/admin/analytics",
        icon: ChartNoAxesCombined,
      },
    ],
  },
  {
    title: "PREFERENCES",
    items: [
      { name: "Notifications", href: "/admin/notifications", icon: Bell },
      { name: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

export default function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = () => {
    onClose();
    router.push("/login");
  };

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-[#DDDCCF] bg-[#EAE9DF] text-[#393B32] shadow-sm transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}

        <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-[#DAD9CC] px-5">
          <Link
            href="/admin"
            onClick={onClose}
            className="flex items-center gap-3"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#A66F4E] text-white shadow-sm">
              <Building2 size={25} strokeWidth={2.2} />
            </div>

            <div>
              <h1 className="text-xl font-extrabold tracking-wide text-[#393B32]">
                Rocduert
              </h1>

              <p className="mt-0.5 text-[9px] font-bold tracking-[1.8px] text-[#77796C]">
                SALES MANAGEMENT
              </p>
            </div>
          </Link>

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-[#55574C] transition hover:bg-[#DDDBCE] lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}

        <div className="flex-1 overflow-y-auto px-4 py-7">
          {menuItems.map((section) => (
            <div key={section.title} className="mb-8 last:mb-0">
              <p className="mb-3 px-3 text-[10px] font-extrabold tracking-[1.7px] text-[#858575]">
                {section.title}
              </p>

              <div className="space-y-1.5">
                {section.items.map((item) => {
                  const Icon = item.icon;

                  const active =
                    pathname === item.href ||
                    (item.href !== "/admin" &&
                      pathname.startsWith(item.href + "/"));

                  const isNotification = item.name === "Notifications";

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={`group flex items-center justify-between rounded-xl px-3 py-3 text-[13px] font-semibold transition-all duration-200 ${
                        active
                          ? "bg-[#A66F4E] text-white shadow-sm"
                          : "text-[#505247] hover:bg-[#DCDCCF] hover:text-[#34372C]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          size={19}
                          strokeWidth={active ? 2.3 : 1.9}
                          className={
                            active
                              ? "text-white"
                              : "text-[#77796C] group-hover:text-[#A66F4E]"
                          }
                        />

                        <span>{item.name}</span>
                      </span>

                      {isNotification && !active && (
                        <span
                          className="h-2 w-2 rounded-full bg-red-500"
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

        {/* Admin Profile */}

        <div className="shrink-0 border-t border-[#DAD9CC] p-4">
          <Link
            href="/admin/settings"
            onClick={onClose}
            className="mb-3 flex items-center gap-3 rounded-xl border border-[#D8D7C9] bg-[#F4F2E9] p-3 transition hover:border-[#C7B49F] hover:bg-[#F8F5EF]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D9C5AE] text-sm font-extrabold text-[#514538]">
              AD
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-[#393B32]">
                Administrator
              </p>

              <p className="mt-0.5 text-xs text-[#77796C]">
                Admin Account
              </p>
            </div>

            <ChevronRight size={16} className="shrink-0 text-[#999587]" />
          </Link>

          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#68695D] transition hover:bg-[#F2E4DF] hover:text-[#A34F42]"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}