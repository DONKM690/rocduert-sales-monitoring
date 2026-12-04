"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { account } from "@/lib/appwrite";

import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  User,
  Settings,
  LogOut,
  X,
  LayoutDashboard,
  Users,
  UserRound,
  BriefcaseBusiness,
  Activity,
  Target,
  ChartNoAxesCombined,
} from "lucide-react";

interface TopbarProps {
  onMenuClick: () => void;
}

const searchPages = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Employees", href: "/admin/employees", icon: Users },
  { name: "Clients", href: "/admin/clients", icon: UserRound },
  { name: "Sales Pipeline", href: "/admin/pipeline", icon: BriefcaseBusiness },
  { name: "Activities", href: "/admin/activities", icon: Activity },
  { name: "Targets", href: "/admin/targets", icon: Target },
  { name: "Analytics", href: "/admin/analytics", icon: ChartNoAxesCombined },
  { name: "Notifications", href: "/admin/notifications", icon: Bell },
  { name: "Settings", href: "/admin/settings", icon: Settings },
];

export default function Topbar({ onMenuClick }: TopbarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [profileOpen, setProfileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const filteredPages = searchPages.filter((page) =>
    page.name.toLowerCase().includes(searchValue.trim().toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;

      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }

      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setSearchOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // APPWRITE LOGOUT
  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setProfileOpen(false);

    try {
      await account.deleteSession("current");
    } catch {
      // Continue to login even if the session is already unavailable.
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (filteredPages.length > 0 && searchValue.trim()) {
      router.push(filteredPages[0].href);
      setSearchValue("");
      setSearchOpen(false);
    }
  };

  const handlePageSelect = () => {
    setSearchValue("");
    setSearchOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#E5E1D6] bg-[#FFFCF5]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* LEFT SECTION */}

      <div className="flex min-w-0 items-center gap-4">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="rounded-xl p-2 text-[#625D50] transition hover:bg-[#F0EDE4] lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold text-[#393B32]">
            Admin Dashboard
          </h2>

          <p className="hidden text-xs text-[#999184] sm:block">
            Welcome back! Here&apos;s your business overview.
          </p>
        </div>
      </div>

      {/* RIGHT SECTION */}

      <div className="flex items-center gap-2 sm:gap-4">
        {/* SEARCH */}

        <div ref={searchRef} className="relative hidden md:block">
          <form
            onSubmit={handleSearch}
            className="flex items-center gap-2 rounded-xl border border-[#E5E1D6] bg-white px-3 py-2.5 transition focus-within:border-[#B58A6C] focus-within:ring-2 focus-within:ring-[#A66F4E]/10"
          >
            <Search size={17} className="shrink-0 text-[#999184]" />

            <input
              type="text"
              value={searchValue}
              onChange={(event) => {
                setSearchValue(event.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search pages..."
              aria-label="Search admin pages"
              className="w-28 bg-transparent text-sm text-[#393B32] outline-none placeholder:text-[#999184] lg:w-40"
            />

            {searchValue ? (
              <button
                type="button"
                onClick={() => {
                  setSearchValue("");
                  setSearchOpen(false);
                }}
                aria-label="Clear search"
                className="rounded p-0.5 text-[#999184] hover:bg-[#F0EDE4] hover:text-[#393B32]"
              >
                <X size={14} />
              </button>
            ) : (
              <span className="rounded border border-[#E5E1D6] bg-[#FAF9F5] px-1.5 py-0.5 text-[10px] text-[#999184]">
                /
              </span>
            )}
          </form>

          {/* SEARCH RESULTS */}

          {searchOpen && searchValue.trim() && (
            <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-[#E5E1D6] bg-white p-2 shadow-xl">
              <p className="px-3 py-2 text-[10px] font-bold tracking-wider text-[#999184]">
                SEARCH RESULTS
              </p>

              {filteredPages.length > 0 ? (
                <div className="space-y-1">
                  {filteredPages.map((page) => {
                    const Icon = page.icon;

                    return (
                      <Link
                        key={page.href}
                        href={page.href}
                        onClick={handlePageSelect}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#55574C] transition hover:bg-[#F4F0E8] hover:text-[#A66F4E]"
                      >
                        <Icon size={17} className="text-[#A66F4E]" />
                        {page.name}
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="px-3 py-4 text-center text-sm text-[#999184]">
                  No matching pages found.
                </p>
              )}

              <p className="border-t border-[#F0EEE9] px-3 pt-2 text-[10px] text-[#999184]">
                Select a result to navigate.
              </p>
            </div>
          )}
        </div>

        {/* NOTIFICATIONS */}

        <Link
          href="/admin/notifications"
          aria-label="Open notifications"
          className={`relative rounded-xl p-2.5 transition ${
            pathname.startsWith("/admin/notifications")
              ? "bg-[#F2E7DE] text-[#A66F4E]"
              : "text-[#77796C] hover:bg-[#F0EDE4] hover:text-[#A66F4E]"
          }`}
        >
          <Bell size={20} />

          <span className="absolute right-2 top-2 h-2 w-2 rounded-full border-2 border-[#FFFCF5] bg-red-500" />
        </Link>

        {/* PROFILE DROPDOWN */}

        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-label="Open admin profile menu"
            aria-expanded={profileOpen}
            aria-haspopup="true"
            className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-[#F0EDE4] sm:gap-3 sm:px-2"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D9C5AE] text-sm font-bold text-[#514538]">
              AD
            </div>

            <div className="hidden text-left sm:block">
              <p className="text-sm font-semibold text-[#393B32]">Admin</p>

              <p className="text-[11px] text-[#999184]">
                Administrator
              </p>
            </div>

            <ChevronDown
              size={15}
              className={`hidden text-[#999184] transition-transform sm:block ${
                profileOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* DROPDOWN MENU */}

          {profileOpen && (
            <div className="absolute right-0 top-full z-50 mt-3 w-60 overflow-hidden rounded-2xl border border-[#E5E1D6] bg-white p-2 shadow-xl">
              {/* PROFILE DETAILS */}

              <div className="flex items-center gap-3 border-b border-[#F0EEE9] px-3 py-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D9C5AE] text-sm font-bold text-[#514538]">
                  AD
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#393B32]">
                    Admin
                  </p>

                  <p className="mt-0.5 text-xs text-[#999184]">
                    Administrator
                  </p>
                </div>
              </div>

              {/* MENU ITEMS */}

              <div className="space-y-1 py-2">
                <Link
                  href="/admin/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#625D50] transition hover:bg-[#F4F0E8] hover:text-[#A66F4E]"
                >
                  <User size={17} />
                  My Profile
                </Link>

                <Link
                  href="/admin/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#625D50] transition hover:bg-[#F4F0E8] hover:text-[#A66F4E]"
                >
                  <Settings size={17} />
                  Settings
                </Link>

                <Link
                  href="/admin/notifications"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#625D50] transition hover:bg-[#F4F0E8] hover:text-[#A66F4E]"
                >
                  <Bell size={17} />
                  Notifications
                </Link>
              </div>

              {/* SIGN OUT */}

              <div className="border-t border-[#F0EEE9] pt-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogOut size={17} />
                  {isLoggingOut ? "Signing Out..." : "Sign Out"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}