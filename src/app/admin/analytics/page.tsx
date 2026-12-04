"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { account } from "@/lib/appwrite";

import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Users,
  Target,
  IndianRupee,
  Download,
  Search,
  FileText,
  BriefcaseBusiness,
  Activity,
  CalendarDays,
  Award,
  CheckCircle2,
  X,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type ReportType = "employee" | "sales" | "clients" | "targets";

type EmployeeData = {
  id: string;
  userId: string;
  name: string;
  role: string;
  revenue: number;
  target: number;
  deals: number;
  clients: number;
  activities: number;
  achievement: number;
};

type ApiEmployee = {
  $id: string;
  user_id?: string;
  full_name?: string;
  name?: string;
  username?: string;
  designation?: string;
  department?: string;
  role?: string;
  is_active?: boolean;
};

type ApiSale = {
  $id?: string;
  id?: string;
  created_by?: string;
  user_id?: string;
  amount?: number | string;
  stage?: string;
  won_at?: string | null;
  $createdAt?: string;
};

type ApiClient = {
  $id?: string;
  created_by?: string;
  user_id?: string;
  employee?: string;
  status?: string;
  $createdAt?: string;
};

type ApiActivity = {
  id?: string;
  $id?: string;
  created_by?: string;
  user_id?: string;
  status?: string;
  activity_date?: string;
  date?: string;
  created_at?: string;
  $createdAt?: string;
};

type ApiTarget = {
  $id?: string;
  id?: string;
  user_id?: string;
  employee_id?: string;
  employee_name?: string;
  target_value?: number | string;
  start_date?: string;
  end_date?: string;
  status?: string;
};

type ApiResponse<T> = {
  success?: boolean;
  message?: string;
  employees?: T[];
  deals?: T[];
  clients?: T[];
  activities?: T[];
  targets?: T[];
};

// ==========================================
// CONSTANTS
// ==========================================

const reportLabels: Record<ReportType, string> = {
  employee: "Employee Performance",
  sales: "Sales Report",
  clients: "Client Report",
  targets: "Target Achievement",
};

const reportDescriptions: Record<ReportType, string> = {
  employee:
    "Monitor employee productivity, revenue, deals and overall performance.",
  sales:
    "Analyze revenue generated, sales volume and average deal value.",
  clients:
    "Understand client distribution, employee-wise client management and activities.",
  targets:
    "Compare assigned targets against achievements and identify performance gaps.",
};

// ==========================================
// HELPERS
// ==========================================

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-IN").format(value);

function getInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((word) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "EM"
  );
}

function downloadCSV(
  filename: string,
  rows: (string | number)[][]
) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

function getReportDateRange(period: string) {
  const now = new Date();

  const start = new Date(now);
  const end = new Date(now);

  if (period === "Weekly") {
    const day = now.getDay();
    const difference = day === 0 ? 6 : day - 1;

    start.setDate(now.getDate() - difference);
    start.setHours(0, 0, 0, 0);

    end.setHours(23, 59, 59, 999);
  } else if (period === "Monthly") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);

    end.setMonth(now.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
  } else {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);

    end.setMonth(11, 31);
    end.setHours(23, 59, 59, 999);
  }

  return {
    start: start.getTime(),
    end: end.getTime(),
  };
}

function isWithinPeriod(
  dateValue: string | null | undefined,
  range: { start: number; end: number }
) {
  if (!dateValue) return false;

  const timestamp = new Date(dateValue).getTime();

  return (
    !Number.isNaN(timestamp) &&
    timestamp >= range.start &&
    timestamp <= range.end
  );
}

function isTargetRelevant(
  target: ApiTarget,
  range: { start: number; end: number }
) {
  if (!target.start_date || !target.end_date) return false;

  const start = new Date(target.start_date).getTime();
  const end = new Date(target.end_date).getTime();

  if (Number.isNaN(start) || Number.isNaN(end)) return false;

  return start <= range.end && end >= range.start;
}

// ==========================================
// COMPONENT
// ==========================================

export default function AnalyticsPage() {
  const [reportType, setReportType] =
    useState<ReportType>("employee");

  const [period, setPeriod] = useState("Monthly");

  const [employeeFilter, setEmployeeFilter] =
    useState("All Employees");

  const [search, setSearch] = useState("");

  const [showInsights, setShowInsights] = useState(true);

  // API DATA
  const [employeeData, setEmployeeData] =
    useState<EmployeeData[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  // ==========================================
  // FETCH LIVE ANALYTICS DATA
  // ==========================================

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const jwtResponse = await account.createJWT();

      const headers = {
        Authorization: `Bearer ${jwtResponse.jwt}`,
        "Content-Type": "application/json",
      };

      const [
        employeesResponse,
        salesResponse,
        clientsResponse,
        activitiesResponse,
        targetsResponse,
      ] = await Promise.all([
        fetch("/api/employees", {
          method: "GET",
          headers,
          cache: "no-store",
        }),

        fetch("/api/sales", {
          method: "GET",
          headers,
          cache: "no-store",
        }),

        fetch("/api/clients", {
          method: "GET",
          headers,
          cache: "no-store",
        }),

        fetch("/api/activities", {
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

      const responses = [
        employeesResponse,
        salesResponse,
        clientsResponse,
        activitiesResponse,
        targetsResponse,
      ];

      const failedResponse = responses.find(
        (response) => !response.ok
      );

      if (failedResponse) {
        const failedData = await failedResponse
          .json()
          .catch(() => null);

        throw new Error(
          failedData?.message ||
            `Failed to load analytics data (${failedResponse.status}).`
        );
      }

      const [
        employeesData,
        salesData,
        clientsData,
        activitiesData,
        targetsData,
      ] = await Promise.all([
        employeesResponse.json() as Promise<
          ApiResponse<ApiEmployee>
        >,

        salesResponse.json() as Promise<
          ApiResponse<ApiSale>
        >,

        clientsResponse.json() as Promise<
          ApiResponse<ApiClient>
        >,

        activitiesResponse.json() as Promise<
          ApiResponse<ApiActivity>
        >,

        targetsResponse.json() as Promise<
          ApiResponse<ApiTarget>
        >,
      ]);

      if (
        employeesData.success === false ||
        salesData.success === false ||
        clientsData.success === false ||
        activitiesData.success === false ||
        targetsData.success === false
      ) {
        throw new Error(
          "Unable to retrieve all analytics data."
        );
      }

      const employees = employeesData.employees || [];
      const sales = salesData.deals || [];
      const clients = clientsData.clients || [];
      const activities = activitiesData.activities || [];
      const targets = targetsData.targets || [];

      // ======================================
      // PERIOD RANGE
      // ======================================

      const range = getReportDateRange(period);

      // ======================================
      // MAP EMPLOYEE PERFORMANCE
      // ======================================

      const mappedEmployees: EmployeeData[] = employees
        .filter(
          (employee) =>
            employee.role === "employee" &&
            employee.is_active !== false
        )
        .map((employee) => {
          const employeeId = employee.$id;
          const userId = employee.user_id || "";

          const employeeName =
            employee.full_name ||
            employee.name ||
            employee.username ||
            "Unknown Employee";

          const employeeRole =
            employee.designation ||
            employee.department ||
            "Employee";

          // ----------------------------------
          // EMPLOYEE SALES
          // ----------------------------------

          const employeeSales = sales.filter((sale) => {
            const isEmployeeDeal =
              sale.created_by === employeeId;

            const isWon =
              String(sale.stage).toLowerCase() === "won";

            const wonDate = sale.won_at;

            return (
              isEmployeeDeal &&
              isWon &&
              isWithinPeriod(wonDate, range)
            );
          });

          const revenue = employeeSales.reduce(
            (total, sale) =>
              total + Number(sale.amount || 0),
            0
          );

          const deals = employeeSales.length;

          // ----------------------------------
          // EMPLOYEE CLIENTS
          // ----------------------------------

          const employeeClients = clients.filter(
            (client) =>
              client.created_by === userId ||
              client.user_id === userId
          );

          // ----------------------------------
          // EMPLOYEE ACTIVITIES
          // ----------------------------------

          const employeeActivities = activities.filter(
            (activity) => {
              const belongsToEmployee =
                activity.created_by === employeeId ||
                activity.user_id === userId;

              const activityDate =
                activity.date ||
                activity.activity_date ||
                activity.created_at ||
                activity.$createdAt;

              return (
                belongsToEmployee &&
                isWithinPeriod(activityDate, range)
              );
            }
          );

          // ----------------------------------
          // EMPLOYEE TARGETS
          // ----------------------------------

          const employeeTargets = targets.filter(
            (target) =>
              target.user_id === userId &&
              isTargetRelevant(target, range) &&
              target.status !== "Cancelled"
          );

          const targetValue = employeeTargets.reduce(
            (total, target) =>
              total + Number(target.target_value || 0),
            0
          );

          const achievement =
            targetValue > 0
              ? Math.round((revenue / targetValue) * 100)
              : 0;

          return {
            id: employeeId,
            userId,
            name: employeeName,
            role: employeeRole,
            revenue,
            target: targetValue,
            deals,
            clients: employeeClients.length,
            activities: employeeActivities.length,
            achievement,
          };
        });

      setEmployeeData(mappedEmployees);
    } catch (err) {
      console.error("Analytics fetch error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to load analytics data."
      );

      setEmployeeData([]);
    } finally {
      setLoading(false);
    }
  }, [period]);

  // ==========================================
  // FETCH ON MOUNT AND PERIOD CHANGE
  // ==========================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchAnalytics();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchAnalytics]);

  // ==========================================
  // FILTER EMPLOYEES
  // ==========================================

  const filteredEmployees = useMemo(() => {
    return employeeData.filter((employee) => {
      const matchesEmployee =
        employeeFilter === "All Employees" ||
        employee.name === employeeFilter;

      const matchesSearch =
        employee.name
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        employee.role
          .toLowerCase()
          .includes(search.toLowerCase());

      return matchesEmployee && matchesSearch;
    });
  }, [employeeData, employeeFilter, search]);

  // ==========================================
  // TOTALS
  // ==========================================

  const totals = useMemo(() => {
    return filteredEmployees.reduce(
      (acc, employee) => {
        acc.revenue += employee.revenue;
        acc.target += employee.target;
        acc.deals += employee.deals;
        acc.clients += employee.clients;
        acc.activities += employee.activities;

        return acc;
      },
      {
        revenue: 0,
        target: 0,
        deals: 0,
        clients: 0,
        activities: 0,
      }
    );
  }, [filteredEmployees]);

  const achievement =
    totals.target > 0
      ? Math.round((totals.revenue / totals.target) * 100)
      : 0;

  const averageDeal =
    totals.deals > 0
      ? Math.round(totals.revenue / totals.deals)
      : 0;

  const bestPerformer = [...filteredEmployees].sort(
    (a, b) => b.revenue - a.revenue
  )[0];

  const reportRows = filteredEmployees;

  // ==========================================
  // CSV EXPORT
  // ==========================================

  const handleExport = () => {
    let rows: (string | number)[][] = [];
    let filename = "";

    if (reportType === "employee") {
      filename = "employee-performance-report.csv";

      rows = [
        [
          "Employee",
          "Role",
          "Revenue",
          "Target",
          "Achievement %",
          "Deals",
          "Clients",
          "Activities",
        ],
        ...filteredEmployees.map((employee) => [
          employee.name,
          employee.role,
          employee.revenue,
          employee.target,
          employee.achievement,
          employee.deals,
          employee.clients,
          employee.activities,
        ]),
      ];
    } else if (reportType === "sales") {
      filename = "sales-report.csv";

      rows = [
        ["Employee", "Revenue", "Deals", "Average Deal Value"],
        ...filteredEmployees.map((employee) => [
          employee.name,
          employee.revenue,
          employee.deals,
          employee.deals
            ? Math.round(employee.revenue / employee.deals)
            : 0,
        ]),
      ];
    } else if (reportType === "clients") {
      filename = "client-report.csv";

      rows = [
        ["Employee", "Clients", "Activities", "Revenue"],
        ...filteredEmployees.map((employee) => [
          employee.name,
          employee.clients,
          employee.activities,
          employee.revenue,
        ]),
      ];
    } else {
      filename = "target-achievement-report.csv";

      rows = [
        [
          "Employee",
          "Target",
          "Achieved",
          "Remaining",
          "Achievement %",
        ],
        ...filteredEmployees.map((employee) => [
          employee.name,
          employee.target,
          employee.revenue,
          Math.max(employee.target - employee.revenue, 0),
          employee.achievement,
        ]),
      ];
    }

    downloadCSV(filename, rows);
  };

  // ==========================================
  // SUMMARY CARDS
  // ==========================================

  const reportCards = useMemo(() => {
    if (reportType === "employee") {
      return [
        {
          label: "Total Employees",
          value: formatNumber(filteredEmployees.length),
          icon: Users,
          color: "bg-[#F5EDE6] text-[#A97048]",
          note: "Employees in this report",
        },
        {
          label: "Total Revenue",
          value: formatCurrency(totals.revenue),
          icon: IndianRupee,
          color: "bg-[#E8F3E9] text-[#4F8A62]",
          note: "Revenue generated",
        },
        {
          label: "Avg. Achievement",
          value: `${achievement}%`,
          icon: Target,
          color: "bg-[#F2EAFE] text-[#8562BD]",
          note: "Revenue vs target",
        },
        {
          label: "Total Activities",
          value: formatNumber(totals.activities),
          icon: Activity,
          color: "bg-[#E8F0FA] text-[#5279B7]",
          note: "Recorded activities",
        },
      ];
    }

    if (reportType === "sales") {
      return [
        {
          label: "Total Revenue",
          value: formatCurrency(totals.revenue),
          icon: IndianRupee,
          color: "bg-[#E8F3E9] text-[#4F8A62]",
          note: "Revenue generated",
        },
        {
          label: "Total Deals",
          value: formatNumber(totals.deals),
          icon: BriefcaseBusiness,
          color: "bg-[#F5EDE6] text-[#A97048]",
          note: "Won deals",
        },
        {
          label: "Average Deal Value",
          value: formatCurrency(averageDeal),
          icon: TrendingUp,
          color: "bg-[#E8F0FA] text-[#5279B7]",
          note: "Revenue per won deal",
        },
        {
          label: "Top Revenue",
          value: formatCurrency(bestPerformer?.revenue || 0),
          icon: Award,
          color: "bg-[#F2EAFE] text-[#8562BD]",
          note: bestPerformer?.name || "No data",
        },
      ];
    }

    if (reportType === "clients") {
      return [
        {
          label: "Total Clients",
          value: formatNumber(totals.clients),
          icon: Users,
          color: "bg-[#F5EDE6] text-[#A97048]",
          note: "Managed client accounts",
        },
        {
          label: "Employees",
          value: formatNumber(filteredEmployees.length),
          icon: BriefcaseBusiness,
          color: "bg-[#E8F0FA] text-[#5279B7]",
          note: "Employee distribution",
        },
        {
          label: "Total Activities",
          value: formatNumber(totals.activities),
          icon: Activity,
          color: "bg-[#E8F3E9] text-[#4F8A62]",
          note: "Client interactions",
        },
        {
          label: "Clients / Employee",
          value: filteredEmployees.length
            ? Math.round(totals.clients / filteredEmployees.length)
            : 0,
          icon: TrendingUp,
          color: "bg-[#F2EAFE] text-[#8562BD]",
          note: "Average client count",
        },
      ];
    }

    return [
      {
        label: "Total Target",
        value: formatCurrency(totals.target),
        icon: Target,
        color: "bg-[#F5EDE6] text-[#A97048]",
        note: "Assigned targets",
      },
      {
        label: "Total Achieved",
        value: formatCurrency(totals.revenue),
        icon: IndianRupee,
        color: "bg-[#E8F3E9] text-[#4F8A62]",
        note: "Revenue achieved",
      },
      {
        label: "Remaining",
        value: formatCurrency(
          Math.max(totals.target - totals.revenue, 0)
        ),
        icon: TrendingDown,
        color: "bg-[#E8F0FA] text-[#5279B7]",
        note: "Target balance",
      },
      {
        label: "Achievement",
        value: `${achievement}%`,
        icon: Award,
        color: "bg-[#F2EAFE] text-[#8562BD]",
        note: "Overall achievement",
      },
    ];
  }, [
    reportType,
    filteredEmployees,
    totals,
    achievement,
    averageDeal,
    bestPerformer,
  ]);

  // ==========================================
  // LOADING STATE
  // ==========================================

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex min-h-screen items-center justify-center bg-[#F8F5EF] px-4">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EAE1]">
              <RefreshCw
                size={25}
                className="animate-spin text-[#A97048]"
              />
            </div>

            <h2 className="mt-4 text-lg font-bold text-[#39291F]">
              Loading Analytics
            </h2>

            <p className="mt-1 text-sm text-[#8A786A]">
              Fetching live business performance data...
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ==========================================
  // ERROR STATE
  // ==========================================

  if (error) {
    return (
      <DashboardLayout>
        <div className="min-h-screen bg-[#F8F5EF] px-4 py-10 sm:px-6">
          <div className="mx-auto max-w-xl rounded-2xl border border-[#E8DDD2] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
              <AlertCircle size={27} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-[#39291F]">
              Unable to Load Analytics
            </h2>

            <p className="mt-2 text-sm text-[#8A786A]">
              {error}
            </p>

            <button
              onClick={fetchAnalytics}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#A97048] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#925D3B]"
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#F8F5EF] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1600px] space-y-6">

          {/* Header */}

          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-[#A97048]">
                <BarChart3 size={17} />
                <span className="font-semibold">
                  Business Intelligence
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#39291F]">
                Analytics & Reports
              </h1>

              <p className="mt-2 text-sm text-[#8A786A]">
                Analyze business performance, track growth and generate reports.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={fetchAnalytics}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#E5D6C8] bg-white px-4 py-3 text-sm font-semibold text-[#A97048] shadow-sm transition hover:bg-[#F5EDE6]"
              >
                <RefreshCw size={16} />
                Refresh
              </button>

              <button
                onClick={handleExport}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#A97048] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#925D3B]"
              >
                <Download size={17} />
                Export Report
              </button>
            </div>
          </div>

          {/* Filters */}

          <div className="rounded-2xl border border-[#E8DDD2] bg-white p-5 shadow-sm">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                  Report Type
                </label>

                <select
                  value={reportType}
                  onChange={(e) =>
                    setReportType(e.target.value as ReportType)
                  }
                  className="w-full rounded-xl border border-[#E7DCD0] bg-[#FFFCF8] px-4 py-3 text-sm font-medium text-[#49372A] outline-none focus:border-[#A97048]"
                >
                  <option value="employee">
                    Employee Performance
                  </option>
                  <option value="sales">
                    Sales Report
                  </option>
                  <option value="clients">
                    Client Report
                  </option>
                  <option value="targets">
                    Target Achievement
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                  Period
                </label>

                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="w-full rounded-xl border border-[#E7DCD0] bg-[#FFFCF8] px-4 py-3 text-sm font-medium text-[#49372A] outline-none focus:border-[#A97048]"
                >
                  <option>Weekly</option>
                  <option>Monthly</option>
                  <option>Yearly</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                  Employee
                </label>

                <select
                  value={employeeFilter}
                  onChange={(e) =>
                    setEmployeeFilter(e.target.value)
                  }
                  className="w-full rounded-xl border border-[#E7DCD0] bg-[#FFFCF8] px-4 py-3 text-sm font-medium text-[#49372A] outline-none focus:border-[#A97048]"
                >
                  <option>All Employees</option>

                  {employeeData.map((employee) => (
                    <option
                      key={employee.id}
                      value={employee.name}
                    >
                      {employee.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                  Search
                </label>

                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A39183]"
                  />

                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search employee..."
                    className="w-full rounded-xl border border-[#E7DCD0] bg-[#FFFCF8] py-3 pl-10 pr-4 text-sm text-[#49372A] outline-none focus:border-[#A97048]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Active Report Information */}

          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E9DCCE] bg-[#F3EAE1] p-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <FileText
                  size={18}
                  className="text-[#A97048]"
                />

                <h2 className="text-lg font-bold text-[#49372A]">
                  {reportLabels[reportType]}
                </h2>
              </div>

              <p className="mt-1 text-sm text-[#8A786A]">
                {reportDescriptions[reportType]}
              </p>
            </div>

            <div className="flex w-fit items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#A97048]">
              <CalendarDays size={14} />
              {period} Report
            </div>
          </div>

          {/* Summary Cards */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {reportCards.map((card, index) => {
              const Icon = card.icon;

              return (
                <div
                  key={`${reportType}-${index}`}
                  className="rounded-2xl border border-[#EAE0D6] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-[#8A786A]">
                        {card.label}
                      </p>

                      <h3 className="mt-2 text-2xl font-bold text-[#39291F]">
                        {card.value}
                      </h3>
                    </div>

                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}
                    >
                      <Icon size={20} />
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-[#9A887A]">
                    {card.note}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Performance Overview */}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

            {/* Chart */}

            <div className="rounded-2xl border border-[#EAE0D6] bg-white p-6 shadow-sm xl:col-span-2">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-lg font-bold text-[#49372A]">
                    {reportType === "clients"
                      ? "Client Distribution"
                      : reportType === "targets"
                        ? "Target Progress Overview"
                        : reportType === "sales"
                          ? "Sales Revenue Overview"
                          : "Employee Performance Overview"}
                  </h3>

                  <p className="mt-1 text-sm text-[#9A887A]">
                    {period} performance overview
                  </p>
                </div>

                <span className="rounded-lg bg-[#F5EDE6] px-3 py-1.5 text-xs font-semibold text-[#A97048]">
                  {period}
                </span>
              </div>

              <div className="mt-7 space-y-5">
                {reportType === "clients" ? (
                  reportRows.map((employee) => (
                    <div key={employee.id}>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-medium text-[#49372A]">
                          {employee.name}
                        </span>

                        <span className="text-sm font-semibold text-[#A97048]">
                          {employee.clients} Clients
                        </span>
                      </div>

                      <div className="h-3 overflow-hidden rounded-full bg-[#F1EAE3]">
                        <div
                          className="h-full rounded-full bg-[#A97048]"
                          style={{
                            width: `${Math.min(
                              (employee.clients /
                                Math.max(totals.clients, 1)) *
                                100,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  reportRows.map((employee) => {
                    const maxRevenue = Math.max(
                      ...reportRows.map((item) => item.revenue),
                      1
                    );

                    const value =
                      reportType === "targets"
                        ? employee.achievement
                        : (employee.revenue / maxRevenue) * 100;

                    return (
                      <div key={employee.id}>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#49372A]">
                            {employee.name}
                          </span>

                          <span className="text-sm font-semibold text-[#A97048]">
                            {reportType === "targets"
                              ? `${employee.achievement}%`
                              : formatCurrency(employee.revenue)}
                          </span>
                        </div>

                        <div className="h-3 overflow-hidden rounded-full bg-[#F1EAE3]">
                          <div
                            className={`h-full rounded-full ${
                              reportType === "targets" &&
                              employee.achievement >= 100
                                ? "bg-[#6D9B72]"
                                : "bg-[#A97048]"
                            }`}
                            style={{
                              width: `${Math.min(value, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mt-6 rounded-xl bg-[#FAF6F1] p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#8A786A]">
                    {reportType === "targets"
                      ? "Overall target achievement"
                      : reportType === "clients"
                        ? "Total clients managed"
                        : "Total revenue generated"}
                  </span>

                  <span className="font-bold text-[#A97048]">
                    {reportType === "targets"
                      ? `${achievement}%`
                      : reportType === "clients"
                        ? totals.clients
                        : formatCurrency(totals.revenue)}
                  </span>
                </div>

                {reportType === "targets" && (
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#E9DED3]">
                    <div
                      className="h-full rounded-full bg-[#A97048]"
                      style={{
                        width: `${Math.min(achievement, 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Best Performer */}

            <div className="rounded-2xl border border-[#EAE0D6] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Award
                  size={19}
                  className="text-[#A97048]"
                />

                <h3 className="text-lg font-bold text-[#49372A]">
                  Top Performer
                </h3>
              </div>

              {bestPerformer ? (
                <>
                  <div className="mt-6 rounded-2xl bg-[#F6EEE7] p-5 text-center">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E8D5C5] text-xl font-bold text-[#A97048]">
                      {getInitials(bestPerformer.name)}
                    </div>

                    <h4 className="mt-3 text-lg font-bold text-[#49372A]">
                      {bestPerformer.name}
                    </h4>

                    <p className="mt-1 text-sm text-[#8A786A]">
                      {bestPerformer.role}
                    </p>

                    <div className="mt-4 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#6D9B72]">
                      <Award size={14} />
                      Top Revenue Performer
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between rounded-xl bg-[#FAF6F1] p-3">
                      <span className="text-sm text-[#8A786A]">
                        Revenue
                      </span>

                      <span className="font-bold text-[#49372A]">
                        {formatCurrency(bestPerformer.revenue)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-[#FAF6F1] p-3">
                      <span className="text-sm text-[#8A786A]">
                        Deals
                      </span>

                      <span className="font-bold text-[#49372A]">
                        {bestPerformer.deals}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-[#FAF6F1] p-3">
                      <span className="text-sm text-[#8A786A]">
                        Achievement
                      </span>

                      <span className="font-bold text-[#6D9B72]">
                        {bestPerformer.achievement}%
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-12 text-center text-sm text-[#9A887A]">
                  No employee data found.
                </div>
              )}
            </div>
          </div>

          {/* Report Table */}

          <div className="overflow-hidden rounded-2xl border border-[#EAE0D6] bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-[#EEE5DC] p-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-lg font-bold text-[#49372A]">
                  {reportLabels[reportType]} Data
                </h3>

                <p className="mt-1 text-sm text-[#9A887A]">
                  {reportRows.length} record(s) found
                </p>
              </div>

              <button
                onClick={handleExport}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#E5D6C8] bg-[#FAF6F1] px-4 py-2.5 text-sm font-semibold text-[#A97048] transition hover:bg-[#F2E7DD]"
              >
                <Download size={16} />
                Download CSV
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-[#FAF6F1]">

                  {reportType === "employee" && (
                    <tr>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Employee
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Revenue
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Target
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Achievement
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Deals
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Clients
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Activities
                      </th>
                    </tr>
                  )}

                  {reportType === "sales" && (
                    <tr>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Employee
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Revenue
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Deals
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Average Deal Value
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Revenue Share
                      </th>
                    </tr>
                  )}

                  {reportType === "clients" && (
                    <tr>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Employee
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Role
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Total Clients
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Activities
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Revenue
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Client Share
                      </th>
                    </tr>
                  )}

                  {reportType === "targets" && (
                    <tr>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Employee
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Target
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Achieved
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Remaining
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Achievement %
                      </th>
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-[#8A786A]">
                        Progress
                      </th>
                    </tr>
                  )}
                </thead>

                <tbody className="divide-y divide-[#F0E8E0]">
                  {reportRows.map((employee) => {
                    const revenueShare =
                      totals.revenue > 0
                        ? Math.round(
                            (employee.revenue / totals.revenue) * 100
                          )
                        : 0;

                    const clientShare =
                      totals.clients > 0
                        ? Math.round(
                            (employee.clients / totals.clients) * 100
                          )
                        : 0;

                    const remaining = Math.max(
                      employee.target - employee.revenue,
                      0
                    );

                    return (
                      <tr
                        key={`${reportType}-${employee.id}`}
                        className="transition hover:bg-[#FFFCF8]"
                      >
                        {reportType === "employee" && (
                          <>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1E4D9] text-xs font-bold text-[#A97048]">
                                  {getInitials(employee.name)}
                                </div>

                                <div>
                                  <p className="font-semibold text-[#49372A]">
                                    {employee.name}
                                  </p>

                                  <p className="text-xs text-[#9A887A]">
                                    {employee.role}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4 text-sm font-semibold text-[#49372A]">
                              {formatCurrency(employee.revenue)}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {formatCurrency(employee.target)}
                            </td>

                            <td className="px-5 py-4">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  employee.achievement >= 100
                                    ? "bg-[#E8F3E9] text-[#4F8A62]"
                                    : "bg-[#F5EDE6] text-[#A97048]"
                                }`}
                              >
                                {employee.achievement}%
                              </span>
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {employee.deals}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {employee.clients}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {employee.activities}
                            </td>
                          </>
                        )}

                        {reportType === "sales" && (
                          <>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1E4D9] text-xs font-bold text-[#A97048]">
                                  {getInitials(employee.name)}
                                </div>

                                <div>
                                  <p className="font-semibold text-[#49372A]">
                                    {employee.name}
                                  </p>

                                  <p className="text-xs text-[#9A887A]">
                                    {employee.role}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4 font-semibold text-[#49372A]">
                              {formatCurrency(employee.revenue)}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {employee.deals}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {formatCurrency(
                                employee.deals
                                  ? employee.revenue / employee.deals
                                  : 0
                              )}
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-20 overflow-hidden rounded-full bg-[#F1EAE3]">
                                  <div
                                    className="h-full rounded-full bg-[#A97048]"
                                    style={{
                                      width: `${revenueShare}%`,
                                    }}
                                  />
                                </div>

                                <span className="text-xs font-semibold text-[#6E5C4E]">
                                  {revenueShare}%
                                </span>
                              </div>
                            </td>
                          </>
                        )}

                        {reportType === "clients" && (
                          <>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1E4D9] text-xs font-bold text-[#A97048]">
                                  {getInitials(employee.name)}
                                </div>

                                <div>
                                  <p className="font-semibold text-[#49372A]">
                                    {employee.name}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {employee.role}
                            </td>

                            <td className="px-5 py-4 font-semibold text-[#49372A]">
                              {employee.clients}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {employee.activities}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {formatCurrency(employee.revenue)}
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-20 overflow-hidden rounded-full bg-[#F1EAE3]">
                                  <div
                                    className="h-full rounded-full bg-[#A97048]"
                                    style={{
                                      width: `${clientShare}%`,
                                    }}
                                  />
                                </div>

                                <span className="text-xs font-semibold text-[#6E5C4E]">
                                  {clientShare}%
                                </span>
                              </div>
                            </td>
                          </>
                        )}

                        {reportType === "targets" && (
                          <>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1E4D9] text-xs font-bold text-[#A97048]">
                                  {getInitials(employee.name)}
                                </div>

                                <p className="font-semibold text-[#49372A]">
                                  {employee.name}
                                </p>
                              </div>
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {formatCurrency(employee.target)}
                            </td>

                            <td className="px-5 py-4 font-semibold text-[#49372A]">
                              {formatCurrency(employee.revenue)}
                            </td>

                            <td className="px-5 py-4 text-sm text-[#6E5C4E]">
                              {formatCurrency(remaining)}
                            </td>

                            <td className="px-5 py-4">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  employee.achievement >= 100
                                    ? "bg-[#E8F3E9] text-[#4F8A62]"
                                    : "bg-[#F5EDE6] text-[#A97048]"
                                }`}
                              >
                                {employee.achievement}%
                              </span>
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-20 overflow-hidden rounded-full bg-[#F1EAE3]">
                                  <div
                                    className={`h-full rounded-full ${
                                      employee.achievement >= 100
                                        ? "bg-[#6D9B72]"
                                        : "bg-[#A97048]"
                                    }`}
                                    style={{
                                      width: `${Math.min(
                                        employee.achievement,
                                        100
                                      )}%`,
                                    }}
                                  />
                                </div>

                                <span className="text-xs font-semibold text-[#6E5C4E]">
                                  {Math.min(employee.achievement, 100)}%
                                </span>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {reportRows.length === 0 && (
                <div className="px-6 py-16 text-center">
                  <Search
                    size={35}
                    className="mx-auto mb-3 text-[#C5B3A3]"
                  />

                  <h3 className="font-semibold text-[#49372A]">
                    No records found
                  </h3>

                  <p className="mt-1 text-sm text-[#9A887A]">
                    Try changing your search or employee filter.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between gap-3 border-t border-[#EEE5DC] bg-[#FFFCF8] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-sm text-[#9A887A]">
                Showing {reportRows.length} employee records
              </p>

              <p className="text-xs font-medium text-[#A97048]">
                {reportLabels[reportType]} · {period}
              </p>
            </div>
          </div>

          {/* Quick Insights */}

          {showInsights && (
            <div className="rounded-2xl border border-[#EAE0D6] bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-[#49372A]">
                    Quick Insights
                  </h3>

                  <p className="mt-1 text-sm text-[#9A887A]">
                    Highlights from the current report
                  </p>
                </div>

                <button
                  onClick={() => setShowInsights(false)}
                  className="rounded-lg p-2 text-[#A39183] transition hover:bg-[#F5EDE6]"
                  title="Hide insights"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl bg-[#F6EEE7] p-4">
                  <div className="flex items-center gap-2 text-[#A97048]">
                    <TrendingUp size={17} />
                    <span className="text-xs font-semibold">
                      Revenue
                    </span>
                  </div>

                  <p className="mt-2 text-lg font-bold text-[#49372A]">
                    {formatCurrency(totals.revenue)}
                  </p>

                  <p className="mt-1 text-xs text-[#9A887A]">
                    Total revenue in the report
                  </p>
                </div>

                <div className="rounded-xl bg-[#EAF3EA] p-4">
                  <div className="flex items-center gap-2 text-[#5B9069]">
                    <CheckCircle2 size={17} />
                    <span className="text-xs font-semibold">
                      Target Progress
                    </span>
                  </div>

                  <p className="mt-2 text-lg font-bold text-[#49372A]">
                    {achievement}%
                  </p>

                  <p className="mt-1 text-xs text-[#9A887A]">
                    Revenue compared with target
                  </p>
                </div>

                <div className="rounded-xl bg-[#EAF0FA] p-4">
                  <div className="flex items-center gap-2 text-[#5279B7]">
                    <Users size={17} />
                    <span className="text-xs font-semibold">
                      Clients
                    </span>
                  </div>

                  <p className="mt-2 text-lg font-bold text-[#49372A]">
                    {formatNumber(totals.clients)}
                  </p>

                  <p className="mt-1 text-xs text-[#9A887A]">
                    Clients managed by employees
                  </p>
                </div>

                <div className="rounded-xl bg-[#F2EAFE] p-4">
                  <div className="flex items-center gap-2 text-[#8562BD]">
                    <Activity size={17} />
                    <span className="text-xs font-semibold">
                      Activities
                    </span>
                  </div>

                  <p className="mt-2 text-lg font-bold text-[#49372A]">
                    {formatNumber(totals.activities)}
                  </p>

                  <p className="mt-1 text-xs text-[#9A887A]">
                    Total employee activities
                  </p>
                </div>
              </div>
            </div>
          )}

          {!showInsights && (
            <button
              onClick={() => setShowInsights(true)}
              className="flex items-center gap-2 rounded-xl border border-[#E5D6C8] bg-white px-4 py-3 text-sm font-semibold text-[#A97048] transition hover:bg-[#F5EDE6]"
            >
              <Activity size={16} />
              Show Quick Insights
            </button>
          )}

          {/* Footer */}

          <div className="flex flex-col justify-between gap-2 border-t border-[#E8DDD2] py-4 sm:flex-row sm:items-center">
            <p className="text-xs text-[#9A887A]">
              Rocduert Analytics · Business Performance Dashboard
            </p>

            <p className="text-xs text-[#9A887A]">
              Report Type:{" "}
              <span className="font-semibold text-[#A97048]">
                {reportLabels[reportType]}
              </span>
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}