"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TasksManagement from "@/components/admin/TasksManagement";
import { account } from "@/lib/appwrite";

import {
  Search,
  Download,
  Phone,
  Mail,
  CalendarDays,
  CheckSquare,
  MessageSquare,
  FileText,
  Eye,
  X,
  UserRound,
  Building2,
  Clock,
  Activity,
  Filter,
  ArrowUpRight,
  RefreshCw,
  Loader2,
  AlertCircle,
  ClipboardList,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type ActivityType =
  | "Call"
  | "Email"
  | "Meeting"
  | "Task"
  | "Message"
  | "Document";

type ActivityStatus =
  | "Completed"
  | "Pending"
  | "Scheduled";

type ActivityItem = {
  id: string;
  title: string;
  description: string;
  type: ActivityType;
  employee: string;
  client: string;
  date: string;
  time: string;
  status: ActivityStatus;
};

type ApiActivityRecord = {
  id?: unknown;
  title?: unknown;
  description?: unknown;
  type?: unknown;
  employee?: unknown;
  client?: unknown;
  date?: unknown;
  time?: unknown;
  status?: unknown;
};

type ActiveTab = "activities" | "tasks";

// ==========================================
// STYLES
// ==========================================

const typeStyles: Record<ActivityType, string> = {
  Call: "bg-[#F4E9DF] text-[#A96F4E]",
  Email: "bg-[#F8EEE4] text-[#B98256]",
  Meeting: "bg-[#FCEDE1] text-[#C47A43]",
  Task: "bg-emerald-50 text-emerald-600",
  Message: "bg-[#F6E9E2] text-[#B66E56]",
  Document: "bg-[#F1EAE3] text-[#8F7059]",
};

const statusStyles: Record<ActivityStatus, string> = {
  Completed: "bg-emerald-50 text-emerald-700",
  Pending: "bg-amber-50 text-amber-700",
  Scheduled: "bg-[#F4E9DF] text-[#A96F4E]",
};

// ==========================================
// SAFE API VALUE HELPERS
// ==========================================

function getString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function getActivityType(value: unknown): ActivityType {
  const validTypes: ActivityType[] = [
    "Call",
    "Email",
    "Meeting",
    "Task",
    "Message",
    "Document",
  ];

  return validTypes.includes(value as ActivityType)
    ? (value as ActivityType)
    : "Task";
}

function getActivityStatus(value: unknown): ActivityStatus {
  const validStatuses: ActivityStatus[] = [
    "Completed",
    "Pending",
    "Scheduled",
  ];

  return validStatuses.includes(value as ActivityStatus)
    ? (value as ActivityStatus)
    : "Pending";
}

// ==========================================
// ACTIVITY ICON
// ==========================================

function renderActivityIcon(
  type: ActivityType,
  size: number
) {
  switch (type) {
    case "Call":
      return <Phone size={size} />;

    case "Email":
      return <Mail size={size} />;

    case "Meeting":
      return <CalendarDays size={size} />;

    case "Task":
      return <CheckSquare size={size} />;

    case "Message":
      return <MessageSquare size={size} />;

    case "Document":
      return <FileText size={size} />;

    default:
      return <Activity size={size} />;
  }
}

// ==========================================
// SUMMARY CARD
// ==========================================

function SummaryCard({
  title,
  value,
  icon: Icon,
  color,
  subtitle,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
  subtitle: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-[#939BAB]">
            {title}
          </p>

          <h3 className="mt-2 text-2xl font-bold text-[#202C40]">
            {value.toString().padStart(2, "0")}
          </h3>
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}
        >
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-3 text-xs text-[#939BAB]">
        {subtitle}
      </p>
    </div>
  );
}

// ==========================================
// TYPE BADGE
// ==========================================

function TypeBadge({ type }: { type: ActivityType }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${typeStyles[type]}`}
    >
      {renderActivityIcon(type, 13)}
      {type}
    </span>
  );
}

// ==========================================
// STATUS BADGE
// ==========================================

function StatusBadge({
  status,
}: {
  status: ActivityStatus;
}) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[status]}`}
    >
      {status}
    </span>
  );
}

// ==========================================
// DETAILS ROW
// ==========================================

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 rounded-lg bg-[#F4E9DF] p-2 text-[#A96F4E]">
        <Icon size={17} />
      </div>

      <div>
        <p className="text-xs text-[#939BAB]">
          {label}
        </p>

        <p className="mt-1 text-sm font-semibold text-[#202C40]">
          {value}
        </p>
      </div>
    </div>
  );
}

// ==========================================
// MAIN PAGE
// ==========================================

export default function ActivitiesPage() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [employeeFilter, setEmployeeFilter] = useState("All Employees");
  const [statusFilter, setStatusFilter] = useState("All Status");

  const [selectedActivity, setSelectedActivity] =
    useState<ActivityItem | null>(null);

  const [activeTab, setActiveTab] =
    useState<ActiveTab>("activities");

  // ==========================================
  // FETCH ACTIVITIES FROM APPWRITE API
  // ==========================================

  const fetchActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/activities", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        cache: "no-store",
      });

      const data: {
        activities?: unknown;
        message?: string;
      } = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load activities."
        );
      }

      const rawActivities: unknown[] = Array.isArray(data.activities)
        ? data.activities
        : [];

      const formattedActivities: ActivityItem[] =
        rawActivities.map((item): ActivityItem => {
          const record = item as ApiActivityRecord;

          return {
            id: getString(record.id),
            title: getString(record.title),
            description: getString(record.description),
            type: getActivityType(record.type),
            employee: getString(
              record.employee,
              "Unknown Employee"
            ),
            client: getString(
              record.client,
              "Unknown Client"
            ),
            date: getString(record.date),
            time: getString(record.time),
            status: getActivityStatus(record.status),
          };
        });

      setActivities(formattedActivities);
    } catch (err) {
      console.error("Activities fetch error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading activities."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchActivities();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchActivities]);

  // ==========================================
  // DYNAMIC EMPLOYEE FILTER
  // ==========================================

  const employees = useMemo(() => {
    const uniqueEmployees = Array.from(
      new Set(
        activities
          .map((item) => item.employee)
          .filter(
            (employee) =>
              employee &&
              employee !== "Unknown Employee"
          )
      )
    );

    return ["All Employees", ...uniqueEmployees];
  }, [activities]);

  // ==========================================
  // FILTER ACTIVITIES
  // ==========================================

  const filteredActivities = useMemo(() => {
    return activities.filter((activity) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        activity.title.toLowerCase().includes(searchText) ||
        activity.employee.toLowerCase().includes(searchText) ||
        activity.client.toLowerCase().includes(searchText) ||
        activity.description.toLowerCase().includes(searchText);

      const matchesType =
        typeFilter === "All Types" ||
        activity.type === typeFilter;

      const matchesEmployee =
        employeeFilter === "All Employees" ||
        activity.employee === employeeFilter;

      const matchesStatus =
        statusFilter === "All Status" ||
        activity.status === statusFilter;

      return (
        matchesSearch &&
        matchesType &&
        matchesEmployee &&
        matchesStatus
      );
    });
  }, [
    activities,
    search,
    typeFilter,
    employeeFilter,
    statusFilter,
  ]);

  // ==========================================
  // SUMMARY COUNTS
  // ==========================================

  const counts = {
    total: activities.length,

    calls: activities.filter(
      (item) => item.type === "Call"
    ).length,

    emails: activities.filter(
      (item) => item.type === "Email"
    ).length,

    meetings: activities.filter(
      (item) => item.type === "Meeting"
    ).length,

    tasks: activities.filter(
      (item) => item.type === "Task"
    ).length,
  };

  // ==========================================
  // EXPORT CSV
  // ==========================================

  const exportCSV = () => {
    const headers = [
      "Title",
      "Type",
      "Employee",
      "Client",
      "Date",
      "Time",
      "Status",
      "Description",
    ];

    const rows = filteredActivities.map((item) => [
      item.title,
      item.type,
      item.employee,
      item.client,
      item.date,
      item.time,
      item.status,
      item.description,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value).replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "rocduert-activities.csv";

    link.click();

    URL.revokeObjectURL(url);
  };

  // ==========================================
  // CLEAR FILTERS
  // ==========================================

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("All Types");
    setEmployeeFilter("All Employees");
    setStatusFilter("All Status");
  };

  // ==========================================
  // FORMAT DATE
  // ==========================================

  const formatDate = (date: string) => {
    if (!date) return "Not available";

    const parsedDate = new Date(`${date}T00:00:00`);

    if (isNaN(parsedDate.getTime())) {
      return "Not available";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <DashboardLayout>
      <div className="min-h-screen space-y-6 bg-[#F7F5EF] p-4 sm:p-6 lg:p-8">

        {/* PAGE HEADER */}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#939BAB]">
              <span>Admin</span>
              <span>/</span>

              <span className="text-[#A96F4E]">
                {activeTab === "activities" ? "Activities" : "Tasks"}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#202C40] sm:text-3xl">
              {activeTab === "activities"
                ? "Activities Management"
                : "Tasks Management"}
            </h1>

            <p className="mt-1 text-sm text-[#687386]">
              {activeTab === "activities"
                ? "Monitor employee activities and client interactions."
                : "Assign tasks to employees and monitor their progress."}
            </p>
          </div>

          {activeTab === "activities" && (
            <div className="flex flex-wrap gap-3">

              <button
                onClick={fetchActivities}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E9E5DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#687386] transition hover:border-[#D8C4B3] hover:bg-[#F9F7F3] disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                  className={loading ? "animate-spin" : ""}
                />

                Refresh
              </button>

              <button
                onClick={exportCSV}
                disabled={filteredActivities.length === 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E9E5DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#687386] transition hover:border-[#D8C4B3] hover:bg-[#F9F7F3] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={17} />

                Export
              </button>
            </div>
          )}
        </div>

        {/* MAIN TABS */}

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E9E5DC] bg-white p-2 shadow-sm">

          <button
            onClick={() => {
              setActiveTab("activities");
              setSelectedActivity(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === "activities"
                ? "bg-[#A96F4E] text-white shadow-sm"
                : "text-[#687386] hover:bg-[#F7F5EF] hover:text-[#A96F4E]"
            }`}
          >
            <Activity size={17} />
            Activities
          </button>

          <button
            onClick={() => {
              setActiveTab("tasks");
              setSelectedActivity(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === "tasks"
                ? "bg-[#A96F4E] text-white shadow-sm"
                : "text-[#687386] hover:bg-[#F7F5EF] hover:text-[#A96F4E]"
            }`}
          >
            <ClipboardList size={17} />
            Tasks
          </button>

        </div>

        {/* ACTIVITIES TAB */}

        {activeTab === "activities" && (
          <div className="space-y-6">

            {/* ERROR MESSAGE */}

            {error && (
              <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <AlertCircle
                    size={20}
                    className="mt-0.5 shrink-0 text-red-600"
                  />

                  <div>
                    <p className="text-sm font-semibold text-red-700">
                      Unable to load activities
                    </p>

                    <p className="mt-1 text-sm text-red-600">
                      {error}
                    </p>
                  </div>
                </div>

                <button
                  onClick={fetchActivities}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Try Again
                </button>
              </div>
            )}

            {/* SUMMARY CARDS */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <SummaryCard
                title="Total Activities"
                value={counts.total}
                icon={Activity}
                color="bg-[#F4E9DF] text-[#A96F4E]"
                subtitle="All recorded activities"
              />

              <SummaryCard
                title="Calls"
                value={counts.calls}
                icon={Phone}
                color="bg-[#F4E9DF] text-[#A96F4E]"
                subtitle="Client phone interactions"
              />

              <SummaryCard
                title="Emails"
                value={counts.emails}
                icon={Mail}
                color="bg-[#F8EEE4] text-[#B98256]"
                subtitle="Email communications"
              />

              <SummaryCard
                title="Meetings"
                value={counts.meetings}
                icon={CalendarDays}
                color="bg-[#FCEDE1] text-[#C47A43]"
                subtitle="Client meetings"
              />

              <SummaryCard
                title="Tasks"
                value={counts.tasks}
                icon={CheckSquare}
                color="bg-emerald-50 text-emerald-600"
                subtitle="Follow-ups and tasks"
              />
            </div>

            {/* ACTIVITY OVERVIEW */}

            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">

              <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-[#202C40]">
                    Activity Overview
                  </h2>

                  <p className="mt-1 text-sm text-[#939BAB]">
                    Track calls, meetings, emails and employee tasks.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs font-medium text-[#A96F4E]">
                  <Activity size={15} />

                  {filteredActivities.length} activities found
                </div>
              </div>

              {/* FILTERS */}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
                  />

                  <input
                    type="text"
                    placeholder="Search activities..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] py-2.5 pl-10 pr-4 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#A96F4E] focus:ring-2 focus:ring-[#A96F4E]/10"
                  />
                </div>

                <div className="relative">
                  <Filter
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
                  />

                  <select
                    value={typeFilter}
                    onChange={(e) =>
                      setTypeFilter(e.target.value)
                    }
                    className="w-full appearance-none rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-9 py-2.5 text-sm text-[#687386] outline-none transition focus:border-[#A96F4E]"
                  >
                    <option>All Types</option>
                    <option>Call</option>
                    <option>Email</option>
                    <option>Meeting</option>
                    <option>Task</option>
                    <option>Message</option>
                    <option>Document</option>
                  </select>
                </div>

                <select
                  value={employeeFilter}
                  onChange={(e) =>
                    setEmployeeFilter(e.target.value)
                  }
                  className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-3 py-2.5 text-sm text-[#687386] outline-none transition focus:border-[#A96F4E]"
                >
                  {employees.map((employee) => (
                    <option key={employee} value={employee}>
                      {employee}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value)
                  }
                  className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-3 py-2.5 text-sm text-[#687386] outline-none transition focus:border-[#A96F4E]"
                >
                  <option>All Status</option>
                  <option>Completed</option>
                  <option>Pending</option>
                  <option>Scheduled</option>
                </select>
              </div>

              {/* ACTIVITY TABLE */}

              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">

                  <thead>
                    <tr className="border-b border-[#F0EEE9] bg-[#FCFBF9]">
                      <th className="rounded-l-lg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                        Activity
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                        Type
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                        Client
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                        Employee
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                        Date & Time
                      </th>

                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                        Status
                      </th>

                      <th className="rounded-r-lg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>

                    {loading && (
                      <tr>
                        <td colSpan={7} className="px-4 py-16 text-center">
                          <Loader2
                            size={30}
                            className="mx-auto animate-spin text-[#A96F4E]"
                          />

                          <p className="mt-3 text-sm font-semibold text-[#202C40]">
                            Loading activities...
                          </p>

                          <p className="mt-1 text-xs text-[#939BAB]">
                            Fetching employee activities.
                          </p>
                        </td>
                      </tr>
                    )}

                    {!loading &&
                      filteredActivities.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-[#F0EEE9] transition hover:bg-[#FCFBF9]"
                        >
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${typeStyles[item.type]}`}
                              >
                                {renderActivityIcon(item.type, 18)}
                              </div>

                              <div>
                                <p className="text-sm font-semibold text-[#202C40]">
                                  {item.title}
                                </p>

                                <p className="mt-1 max-w-[210px] truncate text-xs text-[#939BAB]">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <TypeBadge type={item.type} />
                          </td>

                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2 text-sm font-medium text-[#687386]">
                              <Building2
                                size={15}
                                className="text-[#A96F4E]"
                              />

                              {item.client}
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2 text-sm text-[#687386]">
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F4E9DF] text-xs font-bold text-[#A96F4E]">
                                {item.employee
                                  .split(" ")
                                  .map((word) => word[0])
                                  .join("")}
                              </div>

                              {item.employee}
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <p className="text-sm font-medium text-[#687386]">
                              {formatDate(item.date)}
                            </p>

                            <p className="mt-1 text-xs text-[#939BAB]">
                              {item.time}
                            </p>
                          </td>

                          <td className="px-4 py-4">
                            <StatusBadge status={item.status} />
                          </td>

                          <td className="px-4 py-4">
                            <button
                              onClick={() =>
                                setSelectedActivity(item)
                              }
                              aria-label={`View ${item.title}`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:border-[#A96F4E] hover:bg-[#F4E9DF] hover:text-[#A96F4E]"
                            >
                              <Eye size={17} />
                            </button>
                          </td>
                        </tr>
                      ))}

                    {!loading &&
                      !error &&
                      filteredActivities.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-4 py-16 text-center"
                          >
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F4E9DF] text-[#A96F4E]">
                              <Search size={21} />
                            </div>

                            <p className="mt-3 text-sm font-semibold text-[#202C40]">
                              No activities found
                            </p>

                            <p className="mt-1 text-xs text-[#939BAB]">
                              Employee activities will appear here.
                            </p>
                          </td>
                        </tr>
                      )}

                  </tbody>
                </table>
              </div>

              {/* TABLE FOOTER */}

              <div className="mt-4 flex flex-col justify-between gap-2 border-t border-[#F0EEE9] pt-4 text-xs text-[#939BAB] sm:flex-row sm:items-center">
                <p>
                  Showing{" "}
                  <span className="font-semibold text-[#202C40]">
                    {filteredActivities.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#202C40]">
                    {activities.length}
                  </span>{" "}
                  activities
                </p>

                <button
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 self-start font-semibold text-[#A96F4E] transition hover:text-[#925D40] sm:self-auto"
                >
                  Clear all filters

                  <ArrowUpRight size={14} />
                </button>
              </div>
            </div>

            {/* ACTIVITY DETAILS MODAL */}

            {selectedActivity && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#182235]/40 p-4 backdrop-blur-sm"
                onClick={() => setSelectedActivity(null)}
              >
                <div
                  className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
                  onClick={(e) => e.stopPropagation()}
                >

                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="mb-3">
                        <TypeBadge type={selectedActivity.type} />
                      </div>

                      <h2 className="text-xl font-bold text-[#202C40]">
                        Activity Details
                      </h2>

                      <p className="mt-1 text-sm text-[#939BAB]">
                        Complete information about this activity.
                      </p>
                    </div>

                    <button
                      onClick={() => setSelectedActivity(null)}
                      aria-label="Close modal"
                      className="rounded-lg p-2 text-[#939BAB] transition hover:bg-[#F4E9DF] hover:text-[#A96F4E]"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="mt-6 rounded-xl bg-[#F7F5EF] p-4">
                    <h3 className="text-base font-bold text-[#202C40]">
                      {selectedActivity.title}
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-[#687386]">
                      {selectedActivity.description}
                    </p>

                    <div className="mt-4">
                      <StatusBadge status={selectedActivity.status} />
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <DetailRow
                      icon={UserRound}
                      label="Assigned Employee"
                      value={selectedActivity.employee}
                    />

                    <DetailRow
                      icon={Building2}
                      label="Client"
                      value={selectedActivity.client}
                    />

                    <DetailRow
                      icon={CalendarDays}
                      label="Activity Date"
                      value={
                        selectedActivity.date
                          ? new Date(
                              `${selectedActivity.date}T00:00:00`
                            ).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            })
                          : "Not available"
                      }
                    />

                    <DetailRow
                      icon={Clock}
                      label="Activity Time"
                      value={
                        selectedActivity.time || "Not available"
                      }
                    />
                  </div>

                  <div className="mt-7 flex justify-end border-t border-[#F0EEE9] pt-5">
                    <button
                      onClick={() => setSelectedActivity(null)}
                      className="rounded-xl bg-[#A96F4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#925D40] active:scale-[0.98]"
                    >
                      Close
                    </button>
                  </div>

                </div>
              </div>
            )}

          </div>
        )}

        {/* TASKS TAB */}

        {activeTab === "tasks" && (
          <TasksManagement />
        )}

      </div>
    </DashboardLayout>
  );
}