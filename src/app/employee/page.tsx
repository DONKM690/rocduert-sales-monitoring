"use client";

import { useEffect, useState } from "react";
import type { ElementType, ReactNode } from "react";
import EmployeeDashboardLayout from "@/components/layout/EmployeeDashboardLayout";
import Link from "next/link";
import { account } from "@/lib/appwrite";

import {
  Users,
  IndianRupee,
  Target,
  BriefcaseBusiness,
  Phone,
  Mail,
  CalendarDays,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  CircleDot,
  ChevronRight,
  Activity,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";

/* -------------------------------------------
   TYPES
-------------------------------------------- */

interface Metric {
  title: string;
  value: string;
  change: string;
  description: string;
  positive: boolean;
  icon: ElementType;
  color: string;
}

interface DashboardActivity {
  $id: string;
  $createdAt?: string;
  title?: string;
  description?: string;
  activity_type?: string;
  activity_date?: string;
}

interface DashboardTask {
  $id: string;
  title?: string;
  status?: string;
  priority?: string;
  due_date?: string;
}

interface DashboardDeal {
  $id: string;
  title?: string;
  amount?: number | string;
  stage?: string;
  client_id?: string;
  client_name?: string;
}

interface ClientRecord {
  $id?: string;
  id?: string;
  client_id?: string;
  name?: string;
  client_name?: string;
  full_name?: string;
  company_name?: string;
  company?: string;
}

interface DashboardData {
  employee: {
    id: string;
    user_id: string;
    name: string;
    email: string;
    designation?: string;
    department?: string;
  };

  metrics: {
    myClients: number;
    totalSales: number;
    targetAchieved: number;
    activeDeals: number;
    wonDeals: number;
    lostDeals: number;
    totalDeals: number;
  };

  target: {
    title: string;
    achieved: number;
    target: number;
    percentage: number;
    period: string | null;
  };

  monthlySales: {
    month: string;
    sales: number;
    target: number;
  }[];

  weeklyPerformance: {
    week: string;
    sales: number;
  }[];

  recentActivities: DashboardActivity[];
  recentTasks: DashboardTask[];
  recentDeals: DashboardDeal[];

  summary: {
    totalRevenue: number;
    totalClients: number;
    pendingTasks: number;
    totalActivities: number;
  };
}

/* -------------------------------------------
   HELPERS
-------------------------------------------- */

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function formatShortCurrency(amount: number) {
  const value = Number(amount) || 0;

  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }

  if (value >= 1000) {
    return `₹${(value / 1000).toFixed(1)}K`;
  }

  return `₹${value}`;
}

function formatDate(dateValue?: string) {
  if (!dateValue) return "No date";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "No date";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(dateValue?: string) {
  if (!dateValue) return "Recently";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "Recently";

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getActivityIcon(type?: string) {
  const value = (type || "").toLowerCase();

  if (value.includes("call")) {
    return {
      icon: Phone,
      color: "bg-blue-50 text-blue-600",
    };
  }

  if (value.includes("email")) {
    return {
      icon: Mail,
      color: "bg-violet-50 text-violet-600",
    };
  }

  if (value.includes("meeting")) {
    return {
      icon: CalendarDays,
      color: "bg-orange-50 text-orange-600",
    };
  }

  return {
    icon: Activity,
    color: "bg-emerald-50 text-emerald-600",
  };
}

function getStageColor(stage?: string) {
  switch ((stage || "").toLowerCase()) {
    case "negotiation":
      return "bg-violet-50 text-violet-700";
    case "proposal":
      return "bg-blue-50 text-blue-700";
    case "qualified":
      return "bg-amber-50 text-amber-700";
    case "contacted":
      return "bg-gray-100 text-gray-700";
    case "new lead":
      return "bg-cyan-50 text-cyan-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

/* -------------------------------------------
   METRIC CARD
-------------------------------------------- */

function MetricCard({ metric }: { metric: Metric }) {
  const Icon = metric.icon;

  return (
    <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-[#687386]">
            {metric.title}
          </p>

          <h3 className="mt-3 text-2xl font-bold tracking-tight text-[#202C40] sm:text-3xl">
            {metric.value}
          </h3>
        </div>

        <div className={`rounded-xl p-3 ${metric.color}`}>
          <Icon size={20} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#5478C8]">
          <ArrowUpRight size={14} />
          {metric.change}
        </span>

        <span className="text-xs text-[#939BAB]">
          {metric.description}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------
   SECTION HEADER
-------------------------------------------- */

function SectionHeader({
  title,
  subtitle,
  href,
  linkText,
}: {
  title: string;
  subtitle: string;
  href?: string;
  linkText?: string;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-lg font-bold text-[#202C40]">{title}</h2>
        <p className="mt-1 text-sm text-[#939BAB]">{subtitle}</p>
      </div>

      {href && linkText && (
        <Link
          href={href}
          className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-[#5478C8] transition hover:text-[#4166B5]"
        >
          {linkText}
          <ChevronRight size={16} />
        </Link>
      )}
    </div>
  );
}

/* -------------------------------------------
   MAIN DASHBOARD
-------------------------------------------- */

export default function EmployeeDashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchDashboard() {
    try {
      setLoading(true);
      setError("");

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/employee/dashboard", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        cache: "no-store",
      });

      const result = (await response.json()) as DashboardData & {
        success?: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load employee dashboard."
        );
      }

      // Resolve Client IDs in recent deals to their actual Client Names.
      // If the clients endpoint is temporarily unavailable, the dashboard
      // still loads and keeps the existing fallback display.
      try {
        const clientsResponse = await fetch("/api/clients", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${jwtResponse.jwt}`,
          },
          cache: "no-store",
        });

        if (clientsResponse.ok) {
          const clientsResult: unknown = await clientsResponse.json();

          let clients: ClientRecord[] = [];

          if (Array.isArray(clientsResult)) {
            clients = clientsResult as ClientRecord[];
          } else if (
            typeof clientsResult === "object" &&
            clientsResult !== null
          ) {
            const payload = clientsResult as {
              clients?: unknown;
              data?: unknown;
            };

            if (Array.isArray(payload.clients)) {
              clients = payload.clients as ClientRecord[];
            } else if (Array.isArray(payload.data)) {
              clients = payload.data as ClientRecord[];
            }
          }

          const clientNameMap = new Map<string, string>();

          clients.forEach((client) => {
            const clientId = String(
              client.$id || client.id || client.client_id || ""
            );

            const clientName =
              client.name ||
              client.client_name ||
              client.full_name ||
              client.company_name ||
              client.company ||
              "";

            if (clientId && clientName) {
              clientNameMap.set(clientId, String(clientName));
            }
          });

          result.recentDeals = (result.recentDeals || []).map((deal) => ({
            ...deal,
            client_name:
              deal.client_name ||
              clientNameMap.get(String(deal.client_id || "")) ||
              deal.client_id ||
              "Client",
          }));
        }
      } catch (clientFetchError) {
        console.error(
          "Employee Dashboard Client Name Fetch Error:",
          clientFetchError
        );
      }

      setDashboard(result);
    } catch (err) {
      console.error("Employee Dashboard Fetch Error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchDashboard();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  /* -----------------------------------------
     LOADING STATE
  ------------------------------------------ */

  if (loading) {
    return (
      <EmployeeDashboardLayout>
        <div className="flex min-h-[70vh] items-center justify-center bg-[#F7F5EF]">
          <div className="text-center">
            <Loader2
              size={38}
              className="mx-auto animate-spin text-[#5478C8]"
            />
            <p className="mt-4 text-sm font-medium text-[#687386]">
              Loading your dashboard...
            </p>
          </div>
        </div>
      </EmployeeDashboardLayout>
    );
  }

  /* -----------------------------------------
     ERROR STATE
  ------------------------------------------ */

  if (error || !dashboard) {
    return (
      <EmployeeDashboardLayout>
        <div className="flex min-h-[70vh] items-center justify-center bg-[#F7F5EF] p-5">
          <div className="w-full max-w-md rounded-2xl border border-[#E9E5DC] bg-white p-7 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
              <AlertCircle size={28} />
            </div>

            <h2 className="mt-4 text-lg font-bold text-[#202C40]">
              Unable to Load Dashboard
            </h2>

            <p className="mt-2 text-sm text-[#687386]">
              {error || "Dashboard data is not available."}
            </p>

            <button
              onClick={fetchDashboard}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#5478C8] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4166B5]"
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        </div>
      </EmployeeDashboardLayout>
    );
  }

  /* -----------------------------------------
     LIVE DATA
  ------------------------------------------ */

  const { employee, metrics, target } = dashboard;

  const metricCards: Metric[] = [
    {
      title: "My Clients",
      value: String(metrics.myClients),
      change: "Live Data",
      description: "assigned clients",
      positive: true,
      icon: Users,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Total Sales",
      value: formatShortCurrency(metrics.totalSales),
      change: "Live Data",
      description: "won sales revenue",
      positive: true,
      icon: IndianRupee,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Target Achieved",
      value: `${metrics.targetAchieved}%`,
      change: "Current Target",
      description: "achievement",
      positive: true,
      icon: Target,
      color: "bg-violet-50 text-violet-600",
    },
    {
      title: "Active Deals",
      value: String(metrics.activeDeals),
      change: "Live Data",
      description: "ongoing opportunities",
      positive: true,
      icon: BriefcaseBusiness,
      color: "bg-orange-50 text-orange-600",
    },
  ];

  const today = new Date();

  const remainingTarget = Math.max(
    0,
    target.target - target.achieved
  );

  const employeeName = employee.name || "Employee";

  return (
    <EmployeeDashboardLayout>
      <div className="min-h-screen space-y-6 bg-[#F7F5EF] p-4 sm:p-6 lg:p-8">
        {/* WELCOME HEADER */}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-[#5478C8]">
              {today.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>

            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#202C40] sm:text-3xl">
              Welcome back, {employeeName}! 👋
            </h1>

            <p className="mt-2 text-sm text-[#687386]">
              Here&apos;s what&apos;s happening with your sales performance today.
            </p>
          </div>
        </div>

        {/* METRICS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metricCards.map((metric) => (
            <MetricCard key={metric.title} metric={metric} />
          ))}
        </div>

        {/* SALES CHART + TARGET */}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* SALES PERFORMANCE */}

          <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
            <SectionHeader
              title="My Sales Performance"
              subtitle="Monthly sales compared to target"
            />

            <div className="mt-6 h-[280px] w-full">
              {dashboard.monthlySales.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={dashboard.monthlySales}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="employeeSalesGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#5478C8"
                          stopOpacity={0.2}
                        />
                        <stop
                          offset="95%"
                          stopColor="#5478C8"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#F0EEE9"
                    />

                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#939BAB", fontSize: 12 }}
                      dy={10}
                    />

                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#939BAB", fontSize: 11 }}
                      tickFormatter={(value) => formatShortCurrency(value)}
                    />

                    <Tooltip
                      formatter={(value) => [
                        formatCurrency(Number(value)),
                      ]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E9E5DC",
                        fontSize: "12px",
                      }}
                    />

                    <Area
                      type="monotone"
                      dataKey="sales"
                      name="Sales"
                      stroke="#5478C8"
                      strokeWidth={3}
                      fill="url(#employeeSalesGradient)"
                      activeDot={{ r: 5 }}
                    />

                    <Area
                      type="monotone"
                      dataKey="target"
                      name="Target"
                      stroke="#65A987"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      fill="transparent"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-[#939BAB]">
                  No monthly sales data available.
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-5">
              <div className="flex items-center gap-2 text-xs text-[#687386]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#5478C8]" />
                Actual Sales
              </div>

              <div className="flex items-center gap-2 text-xs text-[#687386]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#65A987]" />
                Target
              </div>
            </div>
          </div>

          {/* TARGET PROGRESS */}

          <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader
              title="Target Progress"
              subtitle={target.title || "Your current achievement"}
            />

            <div className="mt-8 flex flex-col items-center">
              <div
                className="relative flex h-44 w-44 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#5478C8 0% ${Math.min(
                    100,
                    Math.max(0, target.percentage)
                  )}%, #E9EDF5 ${Math.min(
                    100,
                    Math.max(0, target.percentage)
                  )}% 100%)`,
                }}
              >
                <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-4xl font-bold text-[#202C40]">
                    {target.percentage}%
                  </span>

                  <span className="mt-1 text-xs text-[#939BAB]">
                    Achieved
                  </span>
                </div>
              </div>

              <div className="mt-7 grid w-full grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F7F8FC] p-3">
                  <p className="text-xs text-[#939BAB]">Achieved</p>
                  <p className="mt-1 text-lg font-bold text-[#202C40]">
                    {formatShortCurrency(target.achieved)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#F7F8FC] p-3">
                  <p className="text-xs text-[#939BAB]">Target</p>
                  <p className="mt-1 text-lg font-bold text-[#202C40]">
                    {formatShortCurrency(target.target)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex w-full items-center justify-between gap-2 text-xs">
                <span className="text-[#939BAB]">Remaining target</span>
                <span className="font-bold text-[#5478C8]">
                  {formatShortCurrency(remainingTarget)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* WEEKLY PERFORMANCE + ACTIVITIES */}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* WEEKLY PERFORMANCE */}

          <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader
              title="Weekly Performance"
              subtitle="Won sales revenue by week"
            />

            <div className="mt-6 h-[240px] w-full">
              {dashboard.weeklyPerformance.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dashboard.weeklyPerformance}
                    barSize={35}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#F0EEE9"
                    />

                    <XAxis
                      dataKey="week"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#939BAB", fontSize: 12 }}
                    />

                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#939BAB", fontSize: 11 }}
                      tickFormatter={(value) => formatShortCurrency(value)}
                    />

                    <Tooltip
                      formatter={(value) => [
                        formatCurrency(Number(value)),
                        "Sales",
                      ]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E9E5DC",
                        fontSize: "12px",
                      }}
                    />

                    <Bar
                      dataKey="sales"
                      name="Sales"
                      fill="#5478C8"
                      radius={[7, 7, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-[#939BAB]">
                  No weekly performance data available.
                </div>
              )}
            </div>
          </div>

          {/* RECENT ACTIVITIES */}

          <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
            <SectionHeader
              title="Recent Activities"
              subtitle="Your latest interactions"
              href="/employee/activities"
              linkText="View All"
            />

            <div className="mt-6 space-y-4">
              {dashboard.recentActivities.length > 0 ? (
                dashboard.recentActivities.map((item) => {
                  const activityStyle = getActivityIcon(
                    item.activity_type
                  );

                  const Icon = activityStyle.icon;

                  return (
                    <div
                      key={item.$id}
                      className="flex items-center gap-3 border-b border-[#F0EEE9] pb-4 last:border-0 last:pb-0"
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${activityStyle.color}`}
                      >
                        <Icon size={18} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#202C40]">
                          {item.title || "Activity"}
                        </p>

                        <p className="mt-1 truncate text-xs text-[#939BAB]">
                          {item.description ||
                            item.activity_type ||
                            "No description"}
                        </p>
                      </div>

                      <span className="shrink-0 text-xs text-[#939BAB]">
                        {formatTime(
                          item.activity_date || item.$createdAt
                        )}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="py-8 text-center text-sm text-[#939BAB]">
                  No activities available yet.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* MY TASKS */}

        <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            title="My Tasks"
            subtitle="Your daily to-do list"
            href="/employee/activities"
            linkText="View Tasks"
          />

          <div className="mt-5 space-y-3">
            {dashboard.recentTasks.length > 0 ? (
              dashboard.recentTasks.map((task) => {
                const completed =
                  task.status?.toLowerCase() === "completed" ||
                  task.status?.toLowerCase() === "done";

                const priority = task.priority || "Normal";

                return (
                  <div
                    key={task.$id}
                    className="flex flex-col gap-3 rounded-xl border border-[#F0EEE9] p-4 transition hover:bg-[#FCFBF9] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          completed
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-[#F1F4FA] text-[#5478C8]"
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 size={17} />
                        ) : (
                          <Clock size={17} />
                        )}
                      </div>

                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            completed
                              ? "text-[#939BAB] line-through"
                              : "text-[#202C40]"
                          }`}
                        >
                          {task.title}
                        </p>

                        <p className="mt-1 text-xs text-[#939BAB]">
                          Due: {formatDate(task.due_date)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`w-fit rounded-full px-3 py-1 text-xs font-medium ${
                        priority.toLowerCase() === "high"
                          ? "bg-red-50 text-red-600"
                          : priority.toLowerCase() === "medium"
                          ? "bg-orange-50 text-orange-600"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {priority} Priority
                    </span>
                  </div>
                );
              })
            ) : (
              <p className="py-8 text-center text-sm text-[#939BAB]">
                No pending tasks. You&apos;re all caught up!
              </p>
            )}
          </div>
        </div>

        {/* MY ACTIVE DEALS */}

        <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            title="My Active Deals"
            subtitle="Keep track of your ongoing opportunities"
            href="/employee/deals"
            linkText="View Pipeline"
          />

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-[#F0EEE9] bg-[#FCFBF9]">
                  <th className="rounded-l-lg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Client
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Deal
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Value
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Stage
                  </th>

                  <th className="rounded-r-lg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody>
                {dashboard.recentDeals.length > 0 ? (
                  dashboard.recentDeals.map((deal) => (
                    <tr
                      key={deal.$id}
                      className="border-b border-[#F0EEE9] transition hover:bg-[#FCFBF9] last:border-0"
                    >
                      <td className="px-4 py-4 text-sm font-semibold text-[#202C40]">
                        {deal.client_name || deal.client_id || "Client"}
                      </td>

                      <td className="px-4 py-4 text-sm text-[#687386]">
                        {deal.title || "Untitled Deal"}
                      </td>

                      <td className="px-4 py-4 text-sm font-semibold text-[#202C40]">
                        {formatCurrency(Number(deal.amount || 0))}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${getStageColor(
                            deal.stage
                          )}`}
                        >
                          {deal.stage}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                          <CircleDot size={13} />
                          Active
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-[#939BAB]"
                    >
                      No active deals available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* QUICK ACTIONS */}

        <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            title="Quick Actions"
            subtitle="Access your frequently used tools"
          />

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <QuickAction
              title="My Clients"
              description="Manage client relationships"
              icon={<Users size={19} />}
              href="/employee/clients"
            />

            <QuickAction
              title="My Deals"
              description="Track sales opportunities"
              icon={<BriefcaseBusiness size={19} />}
              href="/employee/deals"
            />

            <QuickAction
              title="Activities"
              description="Manage calls and meetings"
              icon={<Activity size={19} />}
              href="/employee/activities"
            />

            <QuickAction
              title="My Targets"
              description="Track your sales goals"
              icon={<Target size={19} />}
              href="/employee/targets"
            />
          </div>
        </div>

        {/* FOOTER */}

        <div className="flex flex-col justify-between gap-2 border-t border-[#E9E5DC] pb-3 pt-4 text-xs text-[#939BAB] sm:flex-row">
          <p>Keep up the great work. Every interaction counts!</p>

          <p className="flex items-center gap-1">
            <Clock size={13} />
            Rocduert Employee Workspace
          </p>
        </div>
      </div>
    </EmployeeDashboardLayout>
  );
}

/* -------------------------------------------
   QUICK ACTION COMPONENT
-------------------------------------------- */

function QuickAction({
  title,
  description,
  icon,
  href,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] p-4 transition hover:border-[#5478C8]/30 hover:bg-[#F3F6FC]"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FB] text-[#5478C8] transition group-hover:bg-[#5478C8] group-hover:text-white">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#202C40]">{title}</p>
        <p className="mt-1 text-xs text-[#939BAB]">{description}</p>
      </div>

      <ChevronRight
        size={16}
        className="shrink-0 text-[#939BAB] transition group-hover:translate-x-1 group-hover:text-[#5478C8]"
      />
    </Link>
  );
}