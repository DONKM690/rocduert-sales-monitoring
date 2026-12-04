"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import DashboardLayout from "@/components/layout/DashboardLayout";
import MetricCard from "@/components/dashboard/MetricCard";
import ExportReportButton from "@/components/dashboard/ExportReportButton";

import { account } from "@/lib/appwrite";

import {
  IndianRupee,
  Users,
  UserRound,
  BriefcaseBusiness,
  ArrowUpRight,
  ArrowRight,
  Clock3,
  Video,
  CheckCircle2,
  CalendarDays,
  Phone,
  Mail,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

/* ================================
   TYPES
================================ */

type RevenueItem = {
  month: string;
  revenue: number;
};

type PipelineItem = {
  name: string;
  value: number;
  count?: number;
  color?: string;
};

type Sale = {
  name: string;
  employee: string;
  amount: string;
  status: string;
  date: string;
};

type Activity = {
  name: string;
  action: string;
  time: string;
  icon: LucideIcon;
  color: string;
};

type DashboardMetrics = {
  totalRevenue: number;
  totalEmployees: number;
  activeEmployees: number;
  totalClients: number;
  activeDeals: number;
  totalDeals: number;
  wonDeals: number;
  lostDeals: number;
  pendingTasks: number;
  meetingsToday: number;
  conversionRate: number;
};

/* ================================
   DEFAULT DATA
================================ */

const defaultMetrics: DashboardMetrics = {
  totalRevenue: 0,
  totalEmployees: 0,
  activeEmployees: 0,
  totalClients: 0,
  activeDeals: 0,
  totalDeals: 0,
  wonDeals: 0,
  lostDeals: 0,
  pendingTasks: 0,
  meetingsToday: 0,
  conversionRate: 0,
};

const pipelineColors = [
  "#3B82F6",
  "#8B5CF6",
  "#F59E0B",
  "#06B6D4",
  "#10B981",
  "#EF4444",
];

const defaultRevenueData: RevenueItem[] = [
  { month: "Jan", revenue: 0 },
  { month: "Feb", revenue: 0 },
  { month: "Mar", revenue: 0 },
  { month: "Apr", revenue: 0 },
  { month: "May", revenue: 0 },
  { month: "Jun", revenue: 0 },
  { month: "Jul", revenue: 0 },
  { month: "Aug", revenue: 0 },
  { month: "Sep", revenue: 0 },
  { month: "Oct", revenue: 0 },
  { month: "Nov", revenue: 0 },
  { month: "Dec", revenue: 0 },
];

/* ================================
   HELPERS
================================ */

function formatCurrency(value: number) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

function formatDate(date: string) {
  if (!date) return "-";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "-";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getRelativeTime(date: string) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const difference = Date.now() - parsedDate.getTime();

  if (difference < 0) {
    return "Upcoming";
  }

  const minutes = Math.floor(difference / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minutes ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours} hours ago`;

  const days = Math.floor(hours / 24);

  if (days < 7) return `${days} days ago`;

  return formatDate(date);
}

function getActivityIcon(type: string): {
  icon: LucideIcon;
  color: string;
} {
  const activityType = (type || "").toLowerCase();

  if (
    activityType.includes("meeting") ||
    activityType.includes("calendar")
  ) {
    return {
      icon: CalendarDays,
      color: "text-blue-600 bg-blue-50",
    };
  }

  if (
    activityType.includes("call") ||
    activityType.includes("phone")
  ) {
    return {
      icon: Phone,
      color: "text-violet-600 bg-violet-50",
    };
  }

  if (
    activityType.includes("email") ||
    activityType.includes("proposal")
  ) {
    return {
      icon: Mail,
      color: "text-amber-600 bg-amber-50",
    };
  }

  if (
    activityType.includes("won") ||
    activityType.includes("deal") ||
    activityType.includes("complete")
  ) {
    return {
      icon: CheckCircle2,
      color: "text-emerald-600 bg-emerald-50",
    };
  }

  return {
    icon: CheckCircle2,
    color: "text-blue-600 bg-blue-50",
  };
}

/* ================================
   STATUS STYLES
================================ */

function getStatusStyle(status: string) {
  switch (status) {
    case "Won":
      return "bg-emerald-50 text-emerald-600";

    case "Negotiation":
      return "bg-violet-50 text-violet-600";

    case "Proposal":
      return "bg-amber-50 text-amber-600";

    case "Contacted":
      return "bg-blue-50 text-blue-600";

    case "Qualified":
      return "bg-cyan-50 text-cyan-600";

    case "Lost":
      return "bg-red-50 text-red-600";

    default:
      return "bg-slate-100 text-slate-600";
  }
}

/* ================================
   ADMIN DASHBOARD
================================ */

export default function AdminDashboard() {
  const [selectedYear, setSelectedYear] = useState("2026");

  const [metrics, setMetrics] =
    useState<DashboardMetrics>(defaultMetrics);

  const [revenueData, setRevenueData] = useState<{
    2025: RevenueItem[];
    2026: RevenueItem[];
  }>({
    2025: defaultRevenueData,
    2026: defaultRevenueData,
  });

  const [pipelineData, setPipelineData] = useState<PipelineItem[]>([]);

  const [salesData, setSalesData] = useState<Sale[]>([]);

  const [activities, setActivities] = useState<Activity[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /* ================================
     FETCH DASHBOARD DATA
  ================================ */

  async function fetchDashboardData() {
    try {
      setLoading(true);
      setError("");

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/dashboard", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load dashboard data."
        );
      }

      setMetrics({
        ...defaultMetrics,
        ...result.metrics,
      });

      setRevenueData({
        2025: result.revenueData?.[2025] || defaultRevenueData,
        2026: result.revenueData?.[2026] || defaultRevenueData,
      });

      setPipelineData(
        (result.pipelineData || []).map(
          (item: PipelineItem, index: number) => ({
            ...item,
            color:
              item.color ||
              pipelineColors[index % pipelineColors.length],
          })
        )
      );

      setSalesData(
        (result.recentSales || []).map(
          (sale: Sale) => ({
            ...sale,
            amount: formatCurrency(
              Number(
                String(sale.amount || "0").replace(/[₹,]/g, "")
              )
            ),
          })
        )
      );

      setActivities(
        (result.recentActivities || []).map(
          (activity: {
            name?: string;
            title?: string;
            description?: string;
            activity_type?: string;
            date?: string;
            activity_date?: string;
          }) => {
            const activityInfo = getActivityIcon(
              activity.activity_type || ""
            );

            return {
              name: activity.name || "Team Member",
              action:
                activity.description ||
                activity.title ||
                "updated an activity",
              time: getRelativeTime(
                activity.date || activity.activity_date || ""
              ),
              icon: activityInfo.icon,
              color: activityInfo.color,
            };
          }
        )
      );
    } catch (err) {
      console.error("Dashboard API Error:", err);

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
      void fetchDashboardData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  /* ================================
     SELECTED REVENUE DATA
  ================================ */

  const activeRevenueData =
    revenueData[selectedYear as "2025" | "2026"] ||
    defaultRevenueData;

  const yearlyRevenue = activeRevenueData.reduce(
    (total, item) => total + Number(item.revenue || 0),
    0
  );

  /* ================================
     LOADING / ERROR
  ================================ */

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

          <p className="text-sm font-medium text-slate-500">
            Loading dashboard data...
          </p>
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
            <AlertCircle size={28} />
          </div>

          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Unable to Load Dashboard
            </h2>

            <p className="mt-2 max-w-md text-sm text-slate-500">
              {error}
            </p>
          </div>

          <button
            onClick={fetchDashboardData}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <RefreshCw size={15} />
            Try Again
          </button>
        </div>
      </DashboardLayout>
    );
  }

  /* ================================
     DASHBOARD UI
  ================================ */

  return (
    <DashboardLayout>
      <div className="space-y-8">

        {/* PAGE HEADING */}

        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-blue-600">
              OVERVIEW
            </p>

            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
              Dashboard Overview
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Monitor your sales performance and business activities.
            </p>
          </div>

          <ExportReportButton sales={salesData} />
        </section>

        {/* METRIC CARDS */}

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

          <MetricCard
            title="Total Revenue"
            value={formatCurrency(metrics.totalRevenue)}
            change={`${metrics.wonDeals} won deals`}
            positive={true}
            icon={IndianRupee}
            description="Total won deal revenue"
          />

          <MetricCard
            title="Total Employees"
            value={metrics.totalEmployees.toLocaleString("en-IN")}
            change={`${metrics.activeEmployees} active`}
            positive={true}
            icon={Users}
            description="Active employees"
          />

          <MetricCard
            title="Total Clients"
            value={metrics.totalClients.toLocaleString("en-IN")}
            change="Registered clients"
            positive={true}
            icon={UserRound}
            description="Total client records"
          />

          <MetricCard
            title="Active Deals"
            value={metrics.activeDeals.toLocaleString("en-IN")}
            change={`${metrics.totalDeals} total deals`}
            positive={true}
            icon={BriefcaseBusiness}
            description="Currently active deals"
          />

        </section>

        {/* REVENUE + PIPELINE */}

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">

          {/* REVENUE CHART */}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2 sm:p-6">

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

              <div>
                <h2 className="text-base font-bold text-slate-800">
                  Revenue Overview
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Monthly revenue performance
                </p>
              </div>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 outline-none transition focus:border-blue-500"
              >
                <option value="2026">2026</option>
                <option value="2025">2025</option>
              </select>

            </div>

            {/* REVENUE TOTAL */}

            <div className="mb-5">
              <h3 className="text-2xl font-bold text-slate-800">
                {formatCurrency(yearlyRevenue)}
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Total revenue for {selectedYear}
              </p>
            </div>

            {/* CHART */}

            <div className="h-[280px] w-full">

              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeRevenueData}>

                  <defs>
                    <linearGradient
                      id="revenueGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#3B82F6"
                        stopOpacity={0.25}
                      />

                      <stop
                        offset="95%"
                        stopColor="#3B82F6"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />

                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#94A3B8", fontSize: 12 }}
                    dy={10}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                    tickFormatter={(value) => `₹${value / 1000}k`}
                  />

                  <Tooltip
                    formatter={(value) => [
                      formatCurrency(Number(value)),
                      "Revenue",
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#3B82F6"
                    strokeWidth={3}
                    fill="url(#revenueGradient)"
                  />

                </AreaChart>
              </ResponsiveContainer>

            </div>
          </div>

          {/* SALES PIPELINE */}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

            <div>
              <h2 className="text-base font-bold text-slate-800">
                Sales Pipeline
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                Current deal distribution
              </p>
            </div>

            {/* PIE CHART */}

            <div className="relative mt-3 h-[220px]">

              {pipelineData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>

                    <Pie
                      data={pipelineData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={65}
                      outerRadius={90}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {pipelineData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={
                            entry.color ||
                            pipelineColors[index % pipelineColors.length]
                          }
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      formatter={(value, name) => [
                        `${Number(value).toFixed(1)}%`,
                        name,
                      ]}
                    />

                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No pipeline data available
                </div>
              )}

              {/* CENTER LABEL */}

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-2xl font-bold text-slate-800">
                  {metrics.totalDeals}
                </p>

                <p className="text-xs text-slate-400">
                  Total Deals
                </p>
              </div>

            </div>

            {/* PIPELINE LEGEND */}

            <div className="mt-3 space-y-3">
              {pipelineData.map((item, index) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor:
                          item.color ||
                          pipelineColors[index % pipelineColors.length],
                      }}
                    />

                    <span className="text-xs text-slate-500">
                      {item.name}
                    </span>
                  </div>

                  <span className="text-xs font-semibold text-slate-700">
                    {Number(item.value || 0).toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>

          </div>
        </section>

        {/* RECENT SALES + ACTIVITIES */}

        <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">

          {/* RECENT SALES */}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-2">

            <div className="flex items-center justify-between border-b border-slate-100 p-5 sm:p-6">

              <div>
                <h2 className="text-base font-bold text-slate-800">
                  Recent Sales
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Latest sales opportunities
                </p>
              </div>

              <Link
                href="/admin/pipeline"
                className="flex items-center gap-1 text-xs font-semibold text-blue-600 transition hover:text-blue-700"
              >
                View All
                <ArrowRight size={14} />
              </Link>

            </div>

            {/* SALES TABLE */}

            <div className="overflow-x-auto">

              <table className="w-full min-w-[650px] text-left">

                <thead className="bg-slate-50">
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-4">Client</th>
                    <th className="px-6 py-4">Employee</th>
                    <th className="px-6 py-4">Amount</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">

                  {salesData.length > 0 ? (
                    salesData.map((sale, index) => (
                      <tr
                        key={`${sale.name}-${index}`}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-6 py-4 text-sm font-semibold text-slate-700">
                          {sale.name}
                        </td>

                        <td className="px-6 py-4 text-sm text-slate-500">
                          {sale.employee || "-"}
                        </td>

                        <td className="px-6 py-4 text-sm font-semibold text-slate-700">
                          {sale.amount}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getStatusStyle(
                              sale.status
                            )}`}
                          >
                            {sale.status}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-xs text-slate-400">
                          {sale.date}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-10 text-center text-sm text-slate-400"
                      >
                        No sales records available.
                      </td>
                    </tr>
                  )}

                </tbody>
              </table>

            </div>

          </div>

          {/* RECENT ACTIVITIES */}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

            <div className="mb-6 flex items-center justify-between">

              <div>
                <h2 className="text-base font-bold text-slate-800">
                  Recent Activities
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Team activity updates
                </p>
              </div>

              <Link
                href="/admin/activities"
                className="text-xs font-semibold text-blue-600 transition hover:text-blue-700"
              >
                View All
              </Link>

            </div>

            {/* ACTIVITY LIST */}

            <div className="space-y-6">

              {activities.length > 0 ? (
                activities.map((activity, index) => {
                  const Icon = activity.icon;

                  return (
                    <div
                      key={index}
                      className="flex gap-3"
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activity.color}`}
                      >
                        <Icon size={17} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs leading-5 text-slate-600">
                          <span className="font-semibold text-slate-800">
                            {activity.name}
                          </span>{" "}
                          {activity.action}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-400">
                          {activity.time}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="py-8 text-center text-xs text-slate-400">
                  No recent activities available.
                </p>
              )}

            </div>

          </div>

        </section>

        {/* BOTTOM STATISTICS */}

        <section className="grid grid-cols-1 gap-5 md:grid-cols-3">

          {/* PENDING TASKS */}

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5">

            <div>
              <p className="text-xs text-slate-400">
                Pending Tasks
              </p>

              <h3 className="mt-2 text-2xl font-bold text-slate-800">
                {metrics.pendingTasks}
              </h3>

              <p className="mt-1 text-xs text-amber-600">
                Needs attention
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock3 size={22} />
            </div>

          </div>

          {/* MEETINGS TODAY */}

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5">

            <div>
              <p className="text-xs text-slate-400">
                Meetings Today
              </p>

              <h3 className="mt-2 text-2xl font-bold text-slate-800">
                {metrics.meetingsToday}
              </h3>

              <p className="mt-1 text-xs text-blue-600">
                Today&apos;s scheduled meetings
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Video size={22} />
            </div>

          </div>

          {/* CONVERSION RATE */}

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5">

            <div>
              <p className="text-xs text-slate-400">
                Conversion Rate
              </p>

              <h3 className="mt-2 text-2xl font-bold text-slate-800">
                {Number(metrics.conversionRate || 0).toFixed(1)}%
              </h3>

              <p className="mt-1 text-xs text-emerald-600">
                Won deals / Total deals
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ArrowUpRight size={22} />
            </div>

          </div>

        </section>

      </div>
    </DashboardLayout>
  );
}