"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Target,
  Users,
  IndianRupee,
  TrendingUp,
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  CalendarDays,
  CalendarRange,
  Calendar,
  Trophy,
} from "lucide-react";

type Period = "Daily" | "Weekly" | "Monthly";

type PerformanceStatus =
  | "Excellent"
  | "Good"
  | "Average"
  | "Needs Improvement";

type Employee = {
  $id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  designation?: string;
  is_active: boolean;
};

type EmployeeTarget = {
  id: string;
  employee_id: string;
  name: string;
  email: string;
  role: string;
  avatar: string;
  title: string;
  target: number;
  achieved: number;
  deals: number;
  percentage: number;
  remaining: number;
  period: Period;
  start_date: string;
  end_date: string;
  status: string;
  performance_status: PerformanceStatus;
};

type TargetForm = {
  employee_id: string;
  title: string;
  period: Period;
  target_value: string;
  start_date: string;
  end_date: string;
};

const formatCurrency = (value: number) => {
  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(2)}L`;
  }

  return `₹${value.toLocaleString("en-IN")}`;
};

function getPercentage(achieved: number, target: number) {
  if (!target) return 0;
  return Math.round((achieved / target) * 100);
}

function getPerformance(percentage: number): PerformanceStatus {
  if (percentage >= 100) return "Excellent";
  if (percentage >= 75) return "Good";
  if (percentage >= 50) return "Average";
  return "Needs Improvement";
}

function getPerformanceStyle(status: PerformanceStatus) {
  switch (status) {
    case "Excellent":
      return "bg-emerald-50 text-emerald-700";
    case "Good":
      return "bg-blue-50 text-blue-700";
    case "Average":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-rose-50 text-rose-700";
  }
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDefaultDates(period: Period) {
  const today = new Date();

  if (period === "Daily") {
    const date = getLocalDate(today);

    return {
      start_date: date,
      end_date: date,
    };
  }

  if (period === "Weekly") {
    const start = new Date(today);
    const day = start.getDay();
    const difference = day === 0 ? -6 : 1 - day;

    start.setDate(start.getDate() + difference);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    return {
      start_date: getLocalDate(start),
      end_date: getLocalDate(end),
    };
  }

  const start = new Date(today.getFullYear(), today.getMonth(), 1);
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  return {
    start_date: getLocalDate(start),
    end_date: getLocalDate(end),
  };
}

function toStartISO(date: string) {
  return new Date(`${date}T00:00:00`).toISOString();
}

function toEndISO(date: string) {
  return new Date(`${date}T23:59:59.999`).toISOString();
}

function dateToInput(value: string) {
  if (!value) return "";

  const date = new Date(value);

  return getLocalDate(date);
}

function normalizeTarget(
  item: Record<string, unknown>,
  employeeList: Employee[]
): EmployeeTarget {
  const employeeId = String(
    item.employee_id ?? item.user_id ?? ""
  );

  const employee = employeeList.find(
    (emp) =>
      emp.$id === employeeId ||
      emp.user_id === employeeId
  );

  const name = String(
    item.employee_name ??
      item.full_name ??
      employee?.full_name ??
      "Unknown Employee"
  );

  const target = Number(item.target_value ?? 0);
  const achieved = Number(
    item.achieved_value ?? item.achived_value ?? 0
  );

  const percentage = getPercentage(achieved, target);

  return {
    id: String(item.id ?? item.$id ?? ""),
    employee_id: employee?.$id ?? employeeId,
    name,
    email: String(
      item.employee_email ?? employee?.email ?? ""
    ),
    role: String(
      employee?.designation ??
        item.designation ??
        employee?.role ??
        "Employee"
    ),
    avatar: getInitials(name),
    title: String(item.title ?? "Sales Target"),
    target,
    achieved,
    deals: Number(item.deals ?? 0),
    percentage,
    remaining: Math.max(target - achieved, 0),
    period: String(item.period ?? "Monthly") as Period,
    start_date: String(item.start_date ?? ""),
    end_date: String(item.end_date ?? ""),
    status: String(item.status ?? "Active"),
    performance_status: getPerformance(percentage),
  };
}

export default function AdminTargetsPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [targets, setTargets] = useState<EmployeeTarget[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [period, setPeriod] = useState<Period>("Monthly");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTarget, setEditingTarget] =
    useState<EmployeeTarget | null>(null);

  const [form, setForm] = useState<TargetForm>({
    employee_id: "",
    title: "",
    period: "Monthly",
    target_value: "50000",
    ...getDefaultDates("Monthly"),
  });

  const [error, setError] = useState("");

  // ==========================================
  // AUTH HEADERS
  // ==========================================

  async function getHeaders() {
    const jwtResponse = await account.createJWT();

    return {
      Authorization: `Bearer ${jwtResponse.jwt}`,
      "Content-Type": "application/json",
    };
  }

  // ==========================================
  // LOAD EMPLOYEES AND TARGETS
  // ==========================================

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const headers = await getHeaders();

      const [employeeResponse, targetResponse] =
        await Promise.all([
          fetch("/api/employees", {
            method: "GET",
            headers,
            cache: "no-store",
          }),

          fetch("/api/targets", {
            method: "GET",
            headers,
            cache: "no-store",
          }),
        ]);

      const employeeData = await employeeResponse.json();
      const targetData = await targetResponse.json();

      if (!employeeResponse.ok || !employeeData.success) {
        throw new Error(
          employeeData.message || "Unable to load employees."
        );
      }

      if (!targetResponse.ok || !targetData.success) {
        throw new Error(
          targetData.message || "Unable to load targets."
        );
      }

      const activeEmployees: Employee[] = (
        employeeData.employees || []
      ).filter(
        (employee: Employee) =>
          employee.role === "employee" &&
          employee.is_active === true
      );

      setEmployees(activeEmployees);

      const normalizedTargets = (
        targetData.targets || []
      ).map((item: Record<string, unknown>) =>
        normalizeTarget(item, activeEmployees)
      );

      setTargets(normalizedTargets);
    } catch (err) {
      console.error("Targets loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading targets."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadData]);

  // ==========================================
  // FILTER TARGETS BY PERIOD
  // ==========================================

  const periodTargets = useMemo(() => {
    return targets.filter(
      (target) => target.period === period
    );
  }, [targets, period]);

  const uniqueEmployees = useMemo(() => {
    return new Set(
      periodTargets.map((target) => target.employee_id)
    );
  }, [periodTargets]);

  // ==========================================
  // SUMMARY
  // ==========================================

  const totalTarget = periodTargets.reduce(
    (sum, target) => sum + target.target,
    0
  );

  const totalAchieved = periodTargets.reduce(
    (sum, target) => sum + target.achieved,
    0
  );

  const overallPercentage = getPercentage(
    totalAchieved,
    totalTarget
  );

  const excellentCount = periodTargets.filter(
    (target) => target.percentage >= 100
  ).length;

  const topEmployee = [...periodTargets].sort(
    (a, b) => b.percentage - a.percentage
  )[0];

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredTargets = useMemo(() => {
    return periodTargets
      .filter((target) => {
        const matchesSearch =
          target.name
            .toLowerCase()
            .includes(search.toLowerCase()) ||
          target.email
            .toLowerCase()
            .includes(search.toLowerCase()) ||
          target.title
            .toLowerCase()
            .includes(search.toLowerCase());

        const matchesFilter =
          filter === "All" ||
          target.performance_status === filter;

        return matchesSearch && matchesFilter;
      })
      .sort((a, b) => b.percentage - a.percentage);
  }, [periodTargets, search, filter]);

  // ==========================================
  // MODAL
  // ==========================================

  function openAddModal() {
    if (employees.length === 0) {
      alert("No active employees available.");
      return;
    }

    setEditingTarget(null);
    setError("");

    const dates = getDefaultDates("Monthly");

    setForm({
      employee_id: employees[0].$id,
      title: "",
      period: "Monthly",
      target_value: "50000",
      ...dates,
    });

    setModalOpen(true);
  }

  function openEditModal(target: EmployeeTarget) {
    setEditingTarget(target);
    setError("");

    setForm({
      employee_id: target.employee_id,
      title: target.title,
      period: target.period,
      target_value: String(target.target),
      start_date: dateToInput(target.start_date),
      end_date: dateToInput(target.end_date),
    });

    setModalOpen(true);
  }

  function handlePeriodChange(newPeriod: Period) {
    const dates = getDefaultDates(newPeriod);

    setForm((previous) => ({
      ...previous,
      period: newPeriod,
      ...dates,
    }));
  }

  // ==========================================
  // SAVE TARGET
  // ==========================================

  async function handleSave() {
    try {
      setError("");

      const amount = Number(form.target_value);

      if (!editingTarget && !form.employee_id) {
        alert("Please select an employee.");
        return;
      }

      if (!form.title.trim()) {
        alert("Please enter a target title.");
        return;
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        alert("Target amount must be greater than zero.");
        return;
      }

      if (!form.start_date || !form.end_date) {
        alert("Please select start and end dates.");
        return;
      }

      if (form.start_date > form.end_date) {
        alert("End date must be after start date.");
        return;
      }

      setSaving(true);

      const headers = await getHeaders();

      const payload = {
        title: form.title.trim(),
        target_type: "Revenue",
        target_value: amount,
        period: form.period,
        start_date: toStartISO(form.start_date),
        end_date: toEndISO(form.end_date),
      };

      let response: Response;

      if (editingTarget) {
        response = await fetch("/api/targets", {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            id: editingTarget.id,
            ...payload,
          }),
        });
      } else {
        response = await fetch("/api/targets", {
          method: "POST",
          headers,
          body: JSON.stringify({
            employee_id: form.employee_id,
            ...payload,
          }),
        });
      }

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to save target."
        );
      }

      setModalOpen(false);

      await loadData();

      alert(
        editingTarget
          ? "Target updated successfully."
          : "Target assigned successfully."
      );
    } catch (err) {
      console.error("Target save error:", err);

      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong.";

      setError(message);
      alert(message);
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // DELETE TARGET
  // ==========================================

  async function handleDelete(target: EmployeeTarget) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${target.title}" for ${target.name}?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(target.id);

      const headers = await getHeaders();

      const response = await fetch(
        `/api/targets?id=${encodeURIComponent(target.id)}`,
        {
          method: "DELETE",
          headers,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to delete target."
        );
      }

      await loadData();

      alert("Target deleted successfully.");
    } catch (err) {
      console.error("Target delete error:", err);

      alert(
        err instanceof Error
          ? err.message
          : "Unable to delete target."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const periodLabel =
    period === "Daily"
      ? "Today's"
      : period === "Weekly"
      ? "This Week's"
      : "This Month's";

  // ==========================================
  // UI
  // ==========================================

  return (
    <DashboardLayout>
      <div className="min-h-screen space-y-6 bg-[#F5F0E6] p-4 sm:p-6 lg:p-8">

        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-[#8C8374]">
              Admin Workspace / Performance
            </p>

            <h1 className="mt-1 text-2xl font-bold text-[#38352D] sm:text-3xl">
              Targets & Performance
            </h1>

            <p className="mt-2 text-sm text-[#77796C]">
              Assign employee targets and monitor sales achievements.
            </p>
          </div>

          <button
            onClick={openAddModal}
            disabled={loading || employees.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#A56B45] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#8F5938] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Assign Target
          </button>
        </div>

        {/* ERROR */}

        {error && !modalOpen && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}

            <button
              onClick={loadData}
              className="ml-3 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* PERIOD SELECTOR */}

        <div className="flex flex-wrap gap-2">
          {([
            { label: "Daily", icon: Calendar },
            { label: "Weekly", icon: CalendarRange },
            { label: "Monthly", icon: CalendarDays },
          ] as const).map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                onClick={() => {
                  setPeriod(item.label);
                  setFilter("All");
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
                  period === item.label
                    ? "bg-[#A56B45] text-white shadow-sm"
                    : "border border-[#E8DFD0] bg-[#FFFCF5] text-[#77796C] hover:bg-[#F0E9DE]"
                }`}
              >
                <Icon size={17} />
                {item.label} Targets
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] py-20 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E8DFD0] border-t-[#A56B45]" />

            <p className="mt-4 text-sm font-medium text-[#77796C]">
              Loading targets and employees...
            </p>
          </div>
        ) : (
          <>
            {/* SUMMARY CARDS */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

              <div className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#77796C]">
                    Total Employees
                  </p>

                  <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                    <Users size={20} />
                  </div>
                </div>

                <h2 className="mt-4 text-3xl font-bold text-[#38352D]">
                  {uniqueEmployees.size}
                </h2>

                <p className="mt-2 text-xs text-[#8C8374]">
                  Assigned team members
                </p>
              </div>

              <div className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#77796C]">
                    {period} Target
                  </p>

                  <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
                    <Target size={20} />
                  </div>
                </div>

                <h2 className="mt-4 text-3xl font-bold text-[#38352D]">
                  {formatCurrency(totalTarget)}
                </h2>

                <p className="mt-2 text-xs text-[#8C8374]">
                  Combined {period.toLowerCase()} target
                </p>
              </div>

              <div className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#77796C]">
                    Total Achieved
                  </p>

                  <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                    <IndianRupee size={20} />
                  </div>
                </div>

                <h2 className="mt-4 text-3xl font-bold text-[#38352D]">
                  {formatCurrency(totalAchieved)}
                </h2>

                <p className="mt-2 text-xs text-[#8C8374]">
                  {periodLabel} revenue generated
                </p>
              </div>

              <div className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#77796C]">
                    Overall Achievement
                  </p>

                  <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
                    <TrendingUp size={20} />
                  </div>
                </div>

                <h2 className="mt-4 text-3xl font-bold text-[#38352D]">
                  {overallPercentage}%
                </h2>

                <p className="mt-2 text-xs text-[#8C8374]">
                  {period} target progress
                </p>
              </div>
            </div>

            {/* OVERALL PROGRESS */}

            <div className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] p-5 shadow-sm sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-[#38352D]">
                    Overall Team Target
                  </h2>

                  <p className="mt-1 text-sm text-[#77796C]">
                    {period} sales progress across the team
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-2xl font-bold text-[#A56B45]">
                    {overallPercentage}%
                  </p>

                  <p className="text-xs text-[#8C8374]">
                    {formatCurrency(totalAchieved)} / {formatCurrency(totalTarget)}
                  </p>
                </div>
              </div>

              <div className="mt-5 h-3 overflow-hidden rounded-full bg-[#EAE4D8]">
                <div
                  className="h-full rounded-full bg-[#A56B45] transition-all duration-500"
                  style={{
                    width: `${Math.min(overallPercentage, 100)}%`,
                  }}
                />
              </div>

              <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-[#77796C]">
                <span>{formatCurrency(totalAchieved)} achieved</span>

                <span>
                  {formatCurrency(Math.max(totalTarget - totalAchieved, 0))} remaining
                </span>
              </div>
            </div>

            {/* PERFORMANCE HIGHLIGHTS */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div className="flex items-center gap-4 rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] p-5">
                <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
                  <Trophy size={23} />
                </div>

                <div>
                  <p className="text-sm text-[#77796C]">
                    Top Performer
                  </p>

                  <p className="mt-1 font-bold text-[#38352D]">
                    {topEmployee?.name ?? "No employees"}
                  </p>

                  {topEmployee && (
                    <p className="mt-1 text-xs text-[#8C8374]">
                      {topEmployee.percentage}% achievement
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] p-5">
                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                  <CheckCircle2 size={23} />
                </div>

                <div>
                  <p className="text-sm text-[#77796C]">
                    Targets Achieved
                  </p>

                  <p className="mt-1 font-bold text-[#38352D]">
                    {excellentCount} Targets
                  </p>

                  <p className="mt-1 text-xs text-[#8C8374]">
                    {period} target reached or exceeded
                  </p>
                </div>
              </div>
            </div>

            {/* EMPLOYEE PERFORMANCE */}

            <div className="overflow-hidden rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] shadow-sm">

              <div className="flex flex-col justify-between gap-4 border-b border-[#E8DFD0] p-5 sm:flex-row sm:items-center sm:p-6">
                <div>
                  <h2 className="text-lg font-bold text-[#38352D]">
                    Employee Performance
                  </h2>

                  <p className="mt-1 text-sm text-[#77796C]">
                    {period} target achievement and employee ranking
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative">
                    <Search
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C8374]"
                    />

                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search employees..."
                      className="w-full rounded-xl border border-[#E8DFD0] bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#A56B45] sm:w-56"
                    />
                  </div>

                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="rounded-xl border border-[#E8DFD0] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#A56B45]"
                  >
                    <option value="All">All Performance</option>
                    <option value="Excellent">Excellent</option>
                    <option value="Good">Good</option>
                    <option value="Average">Average</option>
                    <option value="Needs Improvement">
                      Needs Improvement
                    </option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left">

                  <thead>
                    <tr className="bg-[#F8F4EC]">
                      {[
                        "Rank",
                        "Employee",
                        `${period} Target`,
                        "Achieved",
                        "Remaining",
                        "Progress",
                        "Deals",
                        "Performance",
                        "Action",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#77796C]"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filteredTargets.map((target, index) => {
                      const percentage = target.percentage;
                      const performance = target.performance_status;

                      return (
                        <tr
                          key={target.id}
                          className="border-b border-[#EEE7DB] transition hover:bg-[#FBF8F2]"
                        >
                          <td className="px-5 py-4 text-sm font-bold text-[#A56B45]">
                            #{index + 1}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAE9DF] text-sm font-bold text-[#55584B]">
                                {target.avatar}
                              </div>

                              <div>
                                <p className="text-sm font-semibold text-[#38352D]">
                                  {target.name}
                                </p>

                                <p className="mt-1 text-xs text-[#8C8374]">
                                  {target.role}
                                </p>

                                <p className="mt-1 text-xs text-[#A56B45]">
                                  {target.title}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 text-sm font-medium text-[#38352D]">
                            {formatCurrency(target.target)}
                          </td>

                          <td className="px-5 py-4 text-sm font-semibold text-emerald-700">
                            {formatCurrency(target.achieved)}
                          </td>

                          <td className="px-5 py-4 text-sm text-[#77796C]">
                            {formatCurrency(target.remaining)}
                          </td>

                          <td className="px-5 py-4">
                            <div className="w-36">
                              <div className="mb-2 flex justify-between">
                                <span className="text-xs font-semibold text-[#38352D]">
                                  {percentage}%
                                </span>
                              </div>

                              <div className="h-2 overflow-hidden rounded-full bg-[#EAE4D8]">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    percentage >= 100
                                      ? "bg-emerald-500"
                                      : percentage >= 75
                                      ? "bg-blue-500"
                                      : percentage >= 50
                                      ? "bg-amber-500"
                                      : "bg-rose-400"
                                  }`}
                                  style={{
                                    width: `${Math.min(percentage, 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 text-sm text-[#38352D]">
                            {target.deals}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${getPerformanceStyle(
                                performance
                              )}`}
                            >
                              {performance}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">

                              <button
                                onClick={() => openEditModal(target)}
                                title="Edit target"
                                className="inline-flex items-center gap-2 rounded-lg border border-[#E8DFD0] px-3 py-2 text-xs font-semibold text-[#77796C] transition hover:border-[#A56B45] hover:bg-[#F5F0E6] hover:text-[#A56B45]"
                              >
                                <Pencil size={14} />
                                Edit
                              </button>

                              <button
                                onClick={() => handleDelete(target)}
                                disabled={deletingId === target.id}
                                title="Delete target"
                                className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                              >
                                <Trash2 size={14} />
                                {deletingId === target.id
                                  ? "..."
                                  : "Delete"}
                              </button>

                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredTargets.length === 0 && (
                      <tr>
                        <td colSpan={9} className="px-5 py-12 text-center">
                          <div className="flex flex-col items-center gap-2 text-[#8C8374]">
                            <Search size={28} />

                            <p className="text-sm font-medium">
                              No targets found
                            </p>

                            <p className="text-xs">
                              Assign a target or change your search or filter.
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col justify-between gap-2 border-t border-[#E8DFD0] px-5 py-4 text-xs text-[#8C8374] sm:flex-row">
                <p>
                  Showing {filteredTargets.length} of {periodTargets.length} targets
                </p>

                <p>
                  Ranked by {period.toLowerCase()} achievement percentage
                </p>
              </div>
            </div>
          </>
        )}

        <div className="flex flex-col justify-between gap-2 pb-4 text-xs text-[#8C8374] sm:flex-row">
          <p>
            Recognize progress. Encourage performance. Grow together.
          </p>

          <p>Rocduert Admin Workspace</p>
        </div>
      </div>

      {/* ====================================== */}
      {/* ASSIGN / EDIT MODAL */}
      {/* ====================================== */}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm">

          <div className="my-5 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5] shadow-2xl">

            {/* MODAL HEADER */}

            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E8DFD0] bg-[#FFFCF5] p-5">
              <div>
                <h2 className="text-lg font-bold text-[#38352D]">
                  {editingTarget
                    ? "Edit Employee Target"
                    : "Assign New Target"}
                </h2>

                <p className="mt-1 text-sm text-[#77796C]">
                  Assign and monitor employee sales targets.
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-[#77796C] transition hover:bg-[#F0E9DE]"
              >
                <X size={20} />
              </button>
            </div>

            {/* MODAL BODY */}

            <div className="space-y-5 p-5">

              {/* EMPLOYEE */}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#38352D]">
                  Employee
                </label>

                <select
                  value={form.employee_id}
                  disabled={!!editingTarget}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      employee_id: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-[#E8DFD0] bg-white px-4 py-3 text-sm outline-none focus:border-[#A56B45] disabled:bg-[#F5F0E6] disabled:text-[#77796C]"
                >
                  <option value="">
                    Select an employee
                  </option>

                  {employees.map((employee) => (
                    <option
                      key={employee.$id}
                      value={employee.$id}
                    >
                      {employee.full_name} ({employee.email})
                    </option>
                  ))}
                </select>

                {editingTarget && (
                  <p className="mt-1.5 text-xs text-[#8C8374]">
                    Employee cannot be changed after assigning a target.
                  </p>
                )}
              </div>

              {/* TITLE */}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#38352D]">
                  Target Title
                </label>

                <input
                  value={form.title}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      title: e.target.value,
                    })
                  }
                  placeholder="Example: November Monthly Sales Target"
                  className="w-full rounded-xl border border-[#E8DFD0] bg-white px-4 py-3 text-sm outline-none focus:border-[#A56B45]"
                />
              </div>

              {/* PERIOD */}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#38352D]">
                  Target Period
                </label>

                <select
                  value={form.period}
                  onChange={(e) =>
                    handlePeriodChange(e.target.value as Period)
                  }
                  className="w-full rounded-xl border border-[#E8DFD0] bg-white px-4 py-3 text-sm outline-none focus:border-[#A56B45]"
                >
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                </select>
              </div>

              {/* TARGET AMOUNT */}

              <div className="rounded-xl border border-[#E8DFD0] bg-[#FBF8F2] p-4">

                <div className="mb-4 flex items-center gap-2">
                  <div className="rounded-lg bg-[#F0E4D8] p-2 text-[#A56B45]">
                    <Target size={17} />
                  </div>

                  <h3 className="font-semibold text-[#38352D]">
                    {form.period} Sales Target
                  </h3>
                </div>

                <label className="mb-1.5 block text-xs font-medium text-[#77796C]">
                  Target Amount (₹)
                </label>

                <input
                  type="number"
                  min="1"
                  value={form.target_value}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      target_value: e.target.value,
                    })
                  }
                  placeholder="Enter target amount"
                  className="w-full rounded-xl border border-[#E8DFD0] bg-white px-4 py-3 text-sm outline-none focus:border-[#A56B45]"
                />
              </div>

              {/* DATE RANGE */}

              <div className="rounded-xl border border-[#E8DFD0] bg-[#FBF8F2] p-4">

                <div className="mb-4 flex items-center gap-2">
                  <div className="rounded-lg bg-[#F0E4D8] p-2 text-[#A56B45]">
                    <CalendarDays size={17} />
                  </div>

                  <h3 className="font-semibold text-[#38352D]">
                    Target Duration
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#77796C]">
                      Start Date
                    </label>

                    <input
                      type="date"
                      value={form.start_date}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          start_date: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#E8DFD0] bg-white px-4 py-3 text-sm outline-none focus:border-[#A56B45]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#77796C]">
                      End Date
                    </label>

                    <input
                      type="date"
                      value={form.end_date}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          end_date: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#E8DFD0] bg-white px-4 py-3 text-sm outline-none focus:border-[#A56B45]"
                    />
                  </div>

                </div>
              </div>

              {/* AUTO CALCULATED INFORMATION */}

              <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    size={19}
                    className="mt-0.5 shrink-0 text-blue-600"
                  />

                  <div>
                    <p className="text-sm font-semibold text-blue-800">
                      Automatic Performance Tracking
                    </p>

                    <p className="mt-1 text-xs leading-5 text-blue-700">
                      Achieved revenue and completed deals will be
                      automatically calculated from the employee&apos;s Won
                      sales deals within the selected date range.
                      You do not need to enter these values manually.
                    </p>
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {error}
                </div>
              )}
            </div>

            {/* MODAL FOOTER */}

            <div className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-[#E8DFD0] bg-[#FFFCF5] p-5 sm:flex-row sm:justify-end">

              <button
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="rounded-xl border border-[#E8DFD0] px-4 py-3 text-sm font-semibold text-[#77796C] transition hover:bg-[#F5F0E6]"
              >
                Cancel
              </button>

              <button
                onClick={handleSave}
                disabled={saving}
                className="rounded-xl bg-[#A56B45] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8F5938] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingTarget
                  ? "Save Changes"
                  : "Assign Target"}
              </button>

            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}