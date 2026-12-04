"use client";

import { useCallback, useEffect, useState } from "react";
import EmployeeDashboardLayout from "@/components/layout/EmployeeDashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Target,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  Phone,
  Users,
  CalendarDays,
  Clock,
  Pencil,
  X,
  Trophy,
  Activity,
} from "lucide-react";

type TargetPeriod = "daily" | "weekly" | "monthly";

interface TargetItem {
  id: string;
  title: string;
  category: string;
  target: number;
  achieved: number;
  unit: string;
  icon: string;
  period: TargetPeriod;
  isAdminAssigned?: boolean;
  isSalesTarget?: boolean;
  status?: string;
  deals?: number;
}

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-IN").format(value);

const formatCurrency = (value: number) =>
  "₹" + new Intl.NumberFormat("en-IN").format(value);

const periodLabels = {
  daily: "Today",
  weekly: "This Week",
  monthly: "This Month",
};

export default function EmployeeTargetsPage() {
  const [period, setPeriod] = useState<TargetPeriod>("monthly");

  const [targets, setTargets] = useState<TargetItem[]>([]);

  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  const [editTarget, setEditTarget] = useState<TargetItem | null>(null);
  const [achievedValue, setAchievedValue] = useState("");

  // ==========================================
  // LOAD TARGETS FROM APPWRITE API
  // ==========================================

  const loadTargets = useCallback(async () => {
    try {
      setErrorMessage("");

      const jwt = await account.createJWT();

      const response = await fetch("/api/employee/targets", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwt.jwt}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load your targets."
        );
      }

      const formattedTargets: TargetItem[] = (
        result.targets || []
      ).map((item: Record<string, unknown>) => ({
        id: String(item.id || item.$id || ""),
        title: String(item.title || ""),
        category: String(item.category || "Performance"),
        target: Number(item.target || 0),
        achieved: Number(item.achieved || 0),
        unit: String(item.unit || "count"),
        icon: String(item.icon || "target"),
        period: String(
          item.period || "monthly"
        ).toLowerCase() as TargetPeriod,
        isAdminAssigned: Boolean(item.isAdminAssigned),
        isSalesTarget: Boolean(item.isSalesTarget),
        status: String(item.status || "Active"),
        deals: Number(item.deals || 0),
      }));

      setTargets(formattedTargets);
    } catch (error) {
      console.error("Load Employee Targets Error:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load your targets. Please try again."
      );
    } finally {
      setLoaded(true);
    }
  }, []);

  // ==========================================
  // LOAD TARGETS ON PAGE MOUNT
  // ==========================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTargets();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [loadTargets]);

  // ==========================================
  // FILTER TARGETS
  // ==========================================

  const filteredTargets = targets.filter(
    (item) =>
      item.period === period &&
      item.status?.toLowerCase() !== "inactive"
  );

  const totalTarget = filteredTargets.reduce(
    (sum, item) => sum + item.target,
    0
  );

  const totalAchieved = filteredTargets.reduce(
    (sum, item) => sum + item.achieved,
    0
  );

  const totalRemaining = filteredTargets.reduce(
    (sum, item) =>
      sum + Math.max(item.target - item.achieved, 0),
    0
  );

  const overallProgress =
    totalTarget > 0
      ? Math.round((totalAchieved / totalTarget) * 100)
      : 0;

  const salesTarget = filteredTargets.find(
    (item) => item.isSalesTarget
  );

  const salesProgress = salesTarget
    ? salesTarget.target > 0
      ? Math.round(
          (salesTarget.achieved / salesTarget.target) * 100
        )
      : 0
    : 0;

  // ==========================================
  // PROGRESS HELPERS
  // ==========================================

  const getProgress = (item: TargetItem) => {
    if (item.target <= 0) return 0;

    return Math.round(
      (item.achieved / item.target) * 100
    );
  };

  const getStatus = (progress: number) => {
    if (progress >= 100) {
      return {
        label: "Completed",
        color: "text-[#46966D]",
        bg: "bg-[#E8F5ED]",
      };
    }

    if (progress >= 70) {
      return {
        label: "On Track",
        color: "text-[#5478C8]",
        bg: "bg-[#EDF2FF]",
      };
    }

    return {
      label: "Needs Attention",
      color: "text-[#D28A48]",
      bg: "bg-[#FFF4E8]",
    };
  };

  // ==========================================
  // ICON HELPER
  // ==========================================

  const getIcon = (icon: string) => {
    switch (icon) {
      case "sales":
        return IndianRupee;

      case "calls":
        return Phone;

      case "clients":
        return Users;

      case "meetings":
        return CalendarDays;

      case "followups":
        return Activity;

      default:
        return Target;
    }
  };

  // ==========================================
  // OPEN EDIT MODAL
  // ==========================================

  const openEditModal = (item: TargetItem) => {
    if (item.isSalesTarget) {
      alert(
        "Sales achievement is automatically calculated from your Won Deals."
      );
      return;
    }

    setEditTarget(item);
    setAchievedValue(String(item.achieved));
  };

  // ==========================================
  // SAVE ACHIEVEMENT TO APPWRITE
  // ==========================================

  async function saveAchievement() {
    if (!editTarget || achievedValue.trim() === "") {
      return;
    }

    const newAchieved = Number(achievedValue);

    if (
      !Number.isFinite(newAchieved) ||
      newAchieved < 0
    ) {
      alert("Please enter a valid achievement amount.");
      return;
    }

    if (newAchieved > editTarget.target) {
      alert("Achievement cannot exceed the assigned target.");
      return;
    }

    if (editTarget.isSalesTarget) {
      alert(
        "Sales achievement is calculated automatically."
      );
      return;
    }

    try {
      setSaving(true);

      const jwt = await account.createJWT();

      const response = await fetch("/api/employee/targets", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${jwt.jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetId: editTarget.id,
          achieved: newAchieved,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to update achievement."
        );
      }

      setTargets((previous) =>
        previous.map((item) =>
          item.id === editTarget.id
            ? {
                ...item,
                achieved: newAchieved,
              }
            : item
        )
      );

      setEditTarget(null);
      setAchievedValue("");
    } catch (error) {
      console.error("Update Achievement Error:", error);

      alert(
        error instanceof Error
          ? error.message
          : "Unable to update achievement. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // LOADING
  // ==========================================

  if (!loaded) {
    return (
      <EmployeeDashboardLayout>
        <div className="flex min-h-screen items-center justify-center bg-[#F7F5EF]">
          <p className="text-sm font-medium text-[#687386]">
            Loading your targets...
          </p>
        </div>
      </EmployeeDashboardLayout>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <EmployeeDashboardLayout>
      <div className="min-h-screen bg-[#F7F5EF] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1500px] space-y-7">

          {/* Header */}
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-[#5478C8]">
                <Target size={17} />
                <span className="font-medium">
                  Performance Center
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#202C40] sm:text-3xl">
                My Targets
              </h1>

              <p className="mt-2 text-sm text-[#687386]">
                Track your goals, monitor progress and stay ahead of your targets.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#E9E5DC] bg-white px-4 py-3">
              <CalendarDays
                size={17}
                className="text-[#5478C8]"
              />
              <span className="text-sm font-medium text-[#202C40]">
                {periodLabels[period]}
              </span>
            </div>
          </div>

          {/* API Error */}
          {errorMessage && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
              <p className="text-sm text-red-700">
                {errorMessage}
              </p>

              <button
                onClick={loadTargets}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Admin Assignment Notice */}
          {!errorMessage && targets.length === 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <AlertCircle
                  size={20}
                  className="mt-0.5 shrink-0 text-amber-600"
                />

                <div>
                  <p className="text-sm font-semibold text-amber-800">
                    No Targets Assigned Yet
                  </p>

                  <p className="mt-1 text-sm text-amber-700">
                    Your assigned targets will appear here once Admin assigns them.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Period Tabs */}
          <div className="flex w-fit gap-1 rounded-xl border border-[#E9E5DC] bg-white p-1.5">
            {(
              ["daily", "weekly", "monthly"] as TargetPeriod[]
            ).map((item) => (
              <button
                key={item}
                onClick={() => setPeriod(item)}
                className={`rounded-lg px-5 py-2.5 text-sm font-medium capitalize transition ${
                  period === item
                    ? "bg-[#5478C8] text-white shadow-sm"
                    : "text-[#687386] hover:bg-[#F4F6FA]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            {/* Total Target */}
            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FC] text-[#5478C8]">
                  <Target size={21} />
                </div>

                <span className="rounded-lg bg-[#EEF2FC] px-2.5 py-1 text-xs font-medium text-[#5478C8]">
                  Assigned
                </span>
              </div>

              <p className="mt-5 text-sm text-[#687386]">
                Total Target
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#202C40]">
                {formatNumber(totalTarget)}
              </h2>

              <p className="mt-1 text-xs text-[#939BAB]">
                All targets combined
              </p>
            </div>

            {/* Total Achieved */}
            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF5EE] text-[#65A987]">
                  <CheckCircle2 size={21} />
                </div>

                <span className="rounded-lg bg-[#EAF5EE] px-2.5 py-1 text-xs font-medium text-[#46966D]">
                  Achieved
                </span>
              </div>

              <p className="mt-5 text-sm text-[#687386]">
                Total Completed
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#202C40]">
                {formatNumber(totalAchieved)}
              </h2>

              <p className="mt-1 text-xs text-[#939BAB]">
                Your current achievement
              </p>
            </div>

            {/* Remaining */}
            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF4E8] text-[#D28A48]">
                  <Clock size={21} />
                </div>

                <span className="rounded-lg bg-[#FFF4E8] px-2.5 py-1 text-xs font-medium text-[#D28A48]">
                  Remaining
                </span>
              </div>

              <p className="mt-5 text-sm text-[#687386]">
                Left to Complete
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#202C40]">
                {formatNumber(totalRemaining)}
              </h2>

              <p className="mt-1 text-xs text-[#939BAB]">
                Remaining for this period
              </p>
            </div>

            {/* Progress */}
            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1ECFA] text-[#9370C7]">
                  <TrendingUp size={21} />
                </div>

                <span className="rounded-lg bg-[#F1ECFA] px-2.5 py-1 text-xs font-medium text-[#9370C7]">
                  Progress
                </span>
              </div>

              <p className="mt-5 text-sm text-[#687386]">
                Overall Achievement
              </p>

              <h2 className="mt-1 text-2xl font-bold text-[#202C40]">
                {overallProgress}%
              </h2>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F0F0EB]">
                <div
                  className="h-full rounded-full bg-[#5478C8] transition-all duration-500"
                  style={{
                    width: `${Math.min(overallProgress, 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Main Progress */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">

            {/* Performance Overview */}
            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-6 xl:col-span-2">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-[#202C40]">
                    Performance Overview
                  </h2>

                  <p className="mt-1 text-sm text-[#687386]">
                    Your progress for {periodLabels[period].toLowerCase()}
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-[#EDF2FF] px-3 py-2 text-sm font-medium text-[#5478C8]">
                  <TrendingUp size={16} />
                  {overallProgress}% completed
                </div>
              </div>

              <div className="mt-7">
                <div className="mb-3 flex items-end justify-between">
                  <div>
                    <p className="text-xs text-[#939BAB]">
                      Overall Achievement
                    </p>

                    <p className="mt-1 text-3xl font-bold text-[#202C40]">
                      {formatNumber(totalAchieved)}
                    </p>
                  </div>

                  <p className="text-sm text-[#687386]">
                    of {formatNumber(totalTarget)}
                  </p>
                </div>

                <div className="h-4 w-full overflow-hidden rounded-full bg-[#F0F0EB]">
                  <div
                    className="h-full rounded-full bg-[#5478C8] transition-all duration-700"
                    style={{
                      width: `${Math.min(overallProgress, 100)}%`,
                    }}
                  />
                </div>

                <div className="mt-3 flex justify-between text-xs text-[#939BAB]">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Sales Target */}
              {salesTarget && (
                <div className="mt-8 rounded-xl bg-[#F8F9FC] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8EDFA] text-[#5478C8]">
                        <IndianRupee size={18} />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-[#202C40]">
                          Admin Assigned Sales Target
                        </p>

                        <p className="text-xs text-[#939BAB]">
                          Revenue performance
                        </p>
                      </div>
                    </div>

                    <span className="text-lg font-bold text-[#5478C8]">
                      {Math.min(salesProgress, 100)}%
                    </span>
                  </div>

                  <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#E5E8EF]">
                    <div
                      className="h-full rounded-full bg-[#5478C8] transition-all duration-500"
                      style={{
                        width: `${Math.min(salesProgress, 100)}%`,
                      }}
                    />
                  </div>

                  <div className="mt-3 flex justify-between text-sm">
                    <span className="font-medium text-[#202C40]">
                      {formatCurrency(salesTarget.achieved)}
                    </span>

                    <span className="text-[#687386]">
                      Target: {formatCurrency(salesTarget.target)}
                    </span>
                  </div>
                </div>
              )}

              {/* Motivation */}
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#E5EAF6] bg-[#F3F6FD] p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#5478C8]">
                  <Trophy size={17} />
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#202C40]">
                    Keep pushing forward!
                  </p>

                  <p className="mt-1 text-xs leading-5 text-[#687386]">
                    Consistent daily progress will help you reach your targets
                    faster. Focus on completing your remaining goals.
                  </p>
                </div>
              </div>
            </div>

            {/* Performance Status */}
            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-6">
              <h2 className="text-lg font-bold text-[#202C40]">
                Performance Status
              </h2>

              <p className="mt-1 text-sm text-[#687386]">
                Your current performance level
              </p>

              <div className="mt-7 flex flex-col items-center">
                <div className="relative flex h-40 w-40 items-center justify-center rounded-full border-[12px] border-[#E9EDF5]">
                  <div
                    className="absolute inset-[-12px] rounded-full"
                    style={{
                      background: `conic-gradient(#5478C8 ${
                        Math.min(overallProgress, 100) * 3.6
                      }deg, transparent 0deg)`,
                      mask: "radial-gradient(farthest-side, transparent calc(100% - 12px), black calc(100% - 11px))",
                      WebkitMask:
                        "radial-gradient(farthest-side, transparent calc(100% - 12px), black calc(100% - 11px))",
                    }}
                  />

                  <div className="text-center">
                    <p className="text-3xl font-bold text-[#202C40]">
                      {overallProgress}%
                    </p>

                    <p className="mt-1 text-xs text-[#939BAB]">
                      completed
                    </p>
                  </div>
                </div>

                <div className="mt-6 rounded-xl bg-[#EDF2FF] px-4 py-2">
                  <p className="text-sm font-semibold text-[#5478C8]">
                    {overallProgress >= 100
                      ? "Target Completed!"
                      : overallProgress >= 70
                      ? "Great Performance"
                      : "Keep Improving"}
                  </p>
                </div>
              </div>

              <div className="mt-7 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#687386]">
                    Completed
                  </span>

                  <span className="text-sm font-semibold text-[#65A987]">
                    {formatNumber(totalAchieved)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#687386]">
                    Remaining
                  </span>

                  <span className="text-sm font-semibold text-[#D28A48]">
                    {formatNumber(totalRemaining)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Target Breakdown */}
          <div>
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold text-[#202C40]">
                  Target Breakdown
                </h2>

                <p className="mt-1 text-sm text-[#687386]">
                  Individual goals and achievements
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#687386]">
                <Activity size={15} />
                {filteredTargets.length} targets
              </div>
            </div>

            {filteredTargets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DCD8CE] bg-white p-10 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EDF2FF] text-[#5478C8]">
                  <Target size={25} />
                </div>

                <h3 className="mt-4 text-base font-semibold text-[#202C40]">
                  No {period} targets found
                </h3>

                <p className="mt-2 text-sm text-[#687386]">
                  Targets assigned for this period will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredTargets.map((item) => {
                  const progress = getProgress(item);
                  const status = getStatus(progress);
                  const Icon = getIcon(item.icon);

                  const remaining = Math.max(
                    item.target - item.achieved,
                    0
                  );

                  return (
                    <div
                      key={item.id}
                      className="group rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDF2FF] text-[#5478C8]">
                            <Icon size={20} />
                          </div>

                          <div>
                            <h3 className="text-sm font-semibold text-[#202C40]">
                              {item.title}
                            </h3>

                            <p className="mt-0.5 text-xs text-[#939BAB]">
                              {item.category}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          {item.isAdminAssigned && (
                            <span className="rounded-lg bg-[#EDF2FF] px-2.5 py-1 text-[10px] font-semibold text-[#5478C8]">
                              ADMIN ASSIGNED
                            </span>
                          )}

                          {!item.isSalesTarget && (
                            <button
                              onClick={() => openEditModal(item)}
                              className="rounded-lg border border-[#E9E5DC] p-2 text-[#687386] transition hover:border-[#5478C8] hover:bg-[#EDF2FF] hover:text-[#5478C8]"
                              title="Update achievement"
                            >
                              <Pencil size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 flex items-center justify-between">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${status.bg} ${status.color}`}
                        >
                          {status.label}
                        </span>

                        <span className="text-xl font-bold text-[#202C40]">
                          {progress}%
                        </span>
                      </div>

                      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F0F0EB]">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            progress >= 100
                              ? "bg-[#65A987]"
                              : progress >= 70
                              ? "bg-[#5478C8]"
                              : "bg-[#D9A15C]"
                          }`}
                          style={{
                            width: `${Math.min(progress, 100)}%`,
                          }}
                        />
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-[#F8F9FC] p-3">
                          <p className="text-xs text-[#939BAB]">
                            Achieved
                          </p>

                          <p className="mt-1 text-sm font-bold text-[#202C40]">
                            {item.unit === "₹"
                              ? formatCurrency(item.achieved)
                              : formatNumber(item.achieved)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#F8F9FC] p-3">
                          <p className="text-xs text-[#939BAB]">
                            Target
                          </p>

                          <p className="mt-1 text-sm font-bold text-[#202C40]">
                            {item.unit === "₹"
                              ? formatCurrency(item.target)
                              : formatNumber(item.target)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#F0EEE8] pt-3">
                        <span className="text-xs text-[#687386]">
                          Remaining
                        </span>

                        <span className="text-sm font-semibold text-[#D28A48]">
                          {item.unit === "₹"
                            ? formatCurrency(remaining)
                            : `${formatNumber(remaining)} ${item.unit}`}
                        </span>
                      </div>

                      {item.isSalesTarget && (
                        <div className="mt-3 border-t border-[#F0EEE8] pt-3">
                          <p className="text-center text-xs text-[#939BAB]">
                            Sales achievement is automatically calculated from Won Deals.
                          </p>
                        </div>
                      )}

                      {!item.isSalesTarget && (
                        <div className="mt-3 border-t border-[#F0EEE8] pt-3">
                          <button
                            onClick={() => openEditModal(item)}
                            className="w-full rounded-lg bg-[#EDF2FF] px-3 py-2 text-xs font-semibold text-[#5478C8] transition hover:bg-[#DCE6FA]"
                          >
                            Update Achievement
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Reminder */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#E9E5DC] bg-white p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4E8] text-[#D28A48]">
              <AlertCircle size={18} />
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#202C40]">
                Target Reminder
              </h3>

              <p className="mt-1 text-sm leading-6 text-[#687386]">
                Admin assigned sales targets cannot be changed here.
                Sales achievements are automatically calculated from Won Deals.
                Update your activity achievements regularly to keep your
                performance tracking accurate.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Achievement Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4 py-6 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#202C40]">
                  Update Achievement
                </h2>

                <p className="mt-1 text-sm text-[#687386]">
                  Update your achieved value
                </p>
              </div>

              <button
                onClick={() => setEditTarget(null)}
                disabled={saving}
                className="rounded-lg p-2 text-[#687386] transition hover:bg-[#F4F4F0]"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-6 rounded-xl bg-[#F8F9FC] p-4">
              <p className="text-xs text-[#939BAB]">
                Target Name
              </p>

              <p className="mt-1 font-semibold text-[#202C40]">
                {editTarget.title}
              </p>

              <p className="mt-3 text-xs text-[#939BAB]">
                Assigned Target
              </p>

              <p className="mt-1 font-semibold text-[#5478C8]">
                {editTarget.unit === "₹"
                  ? formatCurrency(editTarget.target)
                  : `${formatNumber(editTarget.target)} ${editTarget.unit}`}
              </p>
            </div>

            <div className="mt-5">
              <label className="mb-2 block text-sm font-medium text-[#202C40]">
                Achieved Value
              </label>

              <input
                type="number"
                min="0"
                max={editTarget.target}
                value={achievedValue}
                disabled={saving}
                onChange={(e) =>
                  setAchievedValue(e.target.value)
                }
                className="w-full rounded-xl border border-[#E9E5DC] px-4 py-3 text-sm text-[#202C40] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10 disabled:bg-gray-100"
                placeholder="Enter achieved value"
              />
            </div>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setEditTarget(null)}
                disabled={saving}
                className="flex-1 rounded-xl border border-[#E9E5DC] px-4 py-3 text-sm font-medium text-[#687386] transition hover:bg-[#F8F9FC] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={saveAchievement}
                disabled={saving}
                className="flex-1 rounded-xl bg-[#5478C8] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4166B5] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </EmployeeDashboardLayout>
  );
}