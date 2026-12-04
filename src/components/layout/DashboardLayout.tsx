"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

import { account } from "@/lib/appwrite";

import "@/app/admin/admin-theme.css";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // ==========================================
  // ADMIN AUTHENTICATION & ROLE VERIFICATION
  // ==========================================

  useEffect(() => {
    let isMounted = true;

    const verifyAdminAccess = async () => {
      try {
        // 1. Check Appwrite session
        await account.get();

        // 2. Generate JWT
        const jwtResponse = await account.createJWT();

        // 3. Verify through backend API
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
        const profile = data?.profile;

        // 4. Check account validity
        if (!data?.success || !profile || !profile.is_active) {
          throw new Error("Invalid or inactive account");
        }

        // 5. Employee cannot access Admin Dashboard
        if (profile.role === "employee") {
          router.replace("/employee");
          return;
        }

        // 6. Only Admin can access
        if (profile.role !== "admin") {
          throw new Error("Unauthorized access");
        }

        if (isMounted) {
          setAuthorized(true);
        }
      } catch {
        // No session or unauthorized access
        router.replace("/login");
      } finally {
        if (isMounted) {
          setCheckingAuth(false);
        }
      }
    };

    verifyAdminAccess();

    return () => {
      isMounted = false;
    };
  }, [router]);

  // ==========================================
  // LOADING / AUTHENTICATION SCREEN
  // ==========================================

  if (checkingAuth || !authorized) {
    return (
      <div className="admin-theme flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#A66B45] border-t-transparent" />

          <p className="text-sm font-medium">
            Verifying admin access...
          </p>
        </div>
      </div>
    );
  }

  // ==========================================
  // ADMIN DASHBOARD
  // ==========================================

  return (
    <div className="admin-theme min-h-screen">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="min-h-screen lg:pl-[260px]">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />

        <main className="w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}