"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import EmployeeDashboardLayout from "@/components/layout/EmployeeDashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Activity,
  Phone,
  Mail,
  CalendarDays,
  MessageSquare,
  CheckSquare,
  FileText,
  Search,
  Plus,
  Clock,
  CheckCircle2,
  Circle,
  Edit3,
  Trash2,
  X,
  Filter,
  Building2,
  AlertCircle,
  Loader2,
} from "lucide-react";

/* =====================================================
   TYPES
===================================================== */

type ActivityType =
  | "Call"
  | "Email"
  | "Meeting"
  | "Message"
  | "Task"
  | "Document";

type ActivityStatus = "Completed" | "Pending" | "Scheduled";

type TaskPriority = "Low" | "Medium" | "High";

type TaskStatus = "Pending" | "In Progress" | "Completed";

type EmployeeClient = {
  id: string;
  name: string;
  company: string;
};

type ClientApiRow = {
  $id?: string;
  id?: string;
  name?: unknown;
  company?: unknown;
};

type ActivityItem = {
  id: string;
  title: string;
  description: string;
  type: ActivityType;
  client: string;
  date: string;
  time: string;
  status: ActivityStatus;
};

type TaskItem = {
  id: string;
  title: string;
  description: string;
  client: string;
  clientId?: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  isAssignedByAdmin?: boolean;
};

type ActivityFormData = Omit<ActivityItem, "id">;
type TaskFormData = Omit<TaskItem, "id" | "clientId" | "isAssignedByAdmin">;

type ApiResult = {
  success?: boolean;
  message?: string;
  error?: string;
  activities?: ActivityItem[];
  tasks?: TaskItem[];
  clients?: unknown[];
};

/* =====================================================
   COLORS
===================================================== */

const activityTypeStyles: Record<ActivityType, string> = {
  Call: "bg-blue-50 text-blue-600",
  Email: "bg-purple-50 text-purple-600",
  Meeting: "bg-orange-50 text-orange-600",
  Message: "bg-pink-50 text-pink-600",
  Task: "bg-emerald-50 text-emerald-600",
  Document: "bg-indigo-50 text-indigo-600",
};

const activityStatusStyles: Record<ActivityStatus, string> = {
  Completed: "bg-emerald-50 text-emerald-700",
  Pending: "bg-amber-50 text-amber-700",
  Scheduled: "bg-blue-50 text-blue-700",
};

const priorityStyles: Record<TaskPriority, string> = {
  Low: "bg-slate-100 text-slate-600",
  Medium: "bg-amber-50 text-amber-700",
  High: "bg-red-50 text-red-600",
};

const taskStatusStyles: Record<TaskStatus, string> = {
  Pending: "bg-amber-50 text-amber-700",
  "In Progress": "bg-blue-50 text-blue-700",
  Completed: "bg-emerald-50 text-emerald-700",
};

/* =====================================================
   HELPERS
===================================================== */

function renderActivityIcon(type: ActivityType, size = 16) {
  switch (type) {
    case "Call":
      return <Phone size={size} />;
    case "Email":
      return <Mail size={size} />;
    case "Meeting":
      return <CalendarDays size={size} />;
    case "Message":
      return <MessageSquare size={size} />;
    case "Task":
      return <CheckSquare size={size} />;
    case "Document":
      return <FileText size={size} />;
    default:
      return <Activity size={size} />;
  }
}

function formatDate(date: string) {
  if (!date) return "-";

  const parsedDate = new Date(`${date.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) return "-";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isOverdue(task: TaskItem) {
  return task.status !== "Completed" && task.dueDate < getToday();
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeClients(rows: unknown[]): EmployeeClient[] {
  return rows
    .filter(isRecord)
    .map((row) => {
      const clientRow = row as ClientApiRow;

      const name =
        typeof clientRow.name === "string" ? clientRow.name.trim() : "";

      const company =
        typeof clientRow.company === "string"
          ? clientRow.company.trim()
          : "";

      return {
        id: String(clientRow.$id || clientRow.id || ""),
        name,
        company,
      };
    })
    .filter((client) => client.id && (client.name || client.company));
}

/* =====================================================
   BADGES
===================================================== */

function ActivityTypeBadge({ type }: { type: ActivityType }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${activityTypeStyles[type]}`}
    >
      {renderActivityIcon(type, 13)}
      {type}
    </span>
  );
}

function ActivityStatusBadge({ status }: { status: ActivityStatus }) {
  return (
    <span
      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${activityStatusStyles[status]}`}
    >
      {status}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${priorityStyles[priority]}`}
    >
      {priority}
    </span>
  );
}

/* =====================================================
   SUMMARY CARD
===================================================== */

function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-[#687386]">{title}</p>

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

      <p className="mt-3 text-xs text-[#939BAB]">{subtitle}</p>
    </div>
  );
}

/* =====================================================
   EMPTY STATE
===================================================== */

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF2FB] text-[#5478C8]">
        <Activity size={24} />
      </div>

      <h3 className="mt-4 text-base font-semibold text-[#202C40]">{title}</h3>

      <p className="mt-1 max-w-sm text-sm text-[#939BAB]">{description}</p>
    </div>
  );
}

/* =====================================================
   MAIN PAGE
===================================================== */

export default function EmployeeActivitiesPage() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [clients, setClients] = useState<EmployeeClient[]>([]);

  const [activeTab, setActiveTab] = useState<"activities" | "tasks">(
    "activities"
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [typeFilter, setTypeFilter] = useState("All Types");

  const [showModal, setShowModal] = useState(false);
  const [editingActivity, setEditingActivity] =
    useState<ActivityItem | null>(null);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");

  /* =====================================================
     API REQUEST HELPER
  ====================================================== */

  const apiRequest = useCallback(
    async (
      url: string,
      method = "GET",
      body?: Record<string, unknown>
    ): Promise<ApiResult> => {
      const jwt = await account.createJWT();

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwt.jwt}`,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

      const result: ApiResult = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.message || result.error || "API request failed."
        );
      }

      return result;
    },
    []
  );

  /* =====================================================
     LOAD ACTIVITIES, TASKS AND CLIENTS
  ====================================================== */

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setApiError("");

      const [activityResult, taskResult, clientResult] = await Promise.all([
        apiRequest("/api/employee/activities"),
        apiRequest("/api/employee/tasks"),
        apiRequest("/api/clients"),
      ]);

      setActivities(activityResult.activities || []);
      setTasks(taskResult.tasks || []);
      setClients(normalizeClients(clientResult.clients || []));
    } catch (error) {
      setApiError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadData]);

  /* =====================================================
     FILTER ACTIVITIES
  ====================================================== */

  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        item.title.toLowerCase().includes(searchText) ||
        item.client.toLowerCase().includes(searchText) ||
        item.description.toLowerCase().includes(searchText);

      const matchesType =
        typeFilter === "All Types" || item.type === typeFilter;

      const matchesStatus =
        statusFilter === "All Status" || item.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [activities, search, typeFilter, statusFilter]);

  /* =====================================================
     FILTER TASKS
  ====================================================== */

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        task.title.toLowerCase().includes(searchText) ||
        task.client.toLowerCase().includes(searchText) ||
        task.description.toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "All Status" || task.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tasks, search, statusFilter]);

  /* =====================================================
     COUNTS
  ====================================================== */

  const completedActivities = activities.filter(
    (item) => item.status === "Completed"
  ).length;

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const pendingTasks = tasks.filter(
    (task) => task.status === "Pending"
  ).length;

  const overdueTasks = tasks.filter(isOverdue).length;

  /* =====================================================
     ACTIVITY CRUD
  ====================================================== */

  const saveActivity = async (data: ActivityFormData) => {
    try {
      setSaving(true);
      setApiError("");

      if (editingActivity) {
        await apiRequest("/api/employee/activities", "PATCH", {
          activityId: editingActivity.id,
          ...data,
        });
      } else {
        await apiRequest("/api/employee/activities", "POST", data);
      }

      await loadData();

      setEditingActivity(null);
      setEditingTask(null);
      setShowModal(false);
    } catch (error) {
      setApiError(getErrorMessage(error));
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const deleteActivity = async (id: string) => {
    if (!confirm("Are you sure you want to delete this activity?")) return;

    try {
      setApiError("");

      await apiRequest("/api/employee/activities", "DELETE", {
        activityId: id,
      });

      setActivities((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      setApiError(getErrorMessage(error));
    }
  };

  /* =====================================================
     TASK CRUD
  ====================================================== */

  const saveTask = async (data: TaskFormData) => {
    try {
      setSaving(true);
      setApiError("");

      if (editingTask) {
        await apiRequest("/api/employee/tasks", "PATCH", {
          taskId: editingTask.id,
          ...data,
        });
      } else {
        await apiRequest("/api/employee/tasks", "POST", data);
      }

      await loadData();

      setEditingTask(null);
      setEditingActivity(null);
      setShowModal(false);
    } catch (error) {
      setApiError(getErrorMessage(error));
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const deleteTask = async (id: string) => {
    if (!confirm("Are you sure you want to delete this task?")) return;

    try {
      setApiError("");

      await apiRequest("/api/employee/tasks", "DELETE", {
        taskId: id,
      });

      setTasks((prev) => prev.filter((task) => task.id !== id));
    } catch (error) {
      setApiError(getErrorMessage(error));
    }
  };

  /* =====================================================
     UPDATE TASK STATUS
  ====================================================== */

  const updateTaskStatus = async (
    task: TaskItem,
    updatedStatus: TaskStatus
  ) => {
    if (task.status === updatedStatus) return;

    const previousStatus = task.status;

    try {
      setApiError("");

      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? { ...item, status: updatedStatus }
            : item
        )
      );

      await apiRequest("/api/employee/tasks", "PATCH", {
        taskId: task.id,
        status: updatedStatus,
      });

      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? { ...item, status: updatedStatus }
            : item
        )
      );

      setApiError("");
    } catch (error) {
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? { ...item, status: previousStatus }
            : item
        )
      );

      setApiError(getErrorMessage(error));
    }
  };

  /* =====================================================
     OPEN MODALS
  ====================================================== */

  const openNewActivity = () => {
    setEditingActivity(null);
    setEditingTask(null);
    setShowModal(true);
  };

  const openEditActivity = (activity: ActivityItem) => {
    setEditingActivity(activity);
    setEditingTask(null);
    setShowModal(true);
  };

  const openEditTask = (task: TaskItem) => {
    setEditingTask(task);
    setEditingActivity(null);
    setShowModal(true);
  };

  /* =====================================================
     RESET FILTERS
  ====================================================== */

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("All Status");
    setTypeFilter("All Types");
  };

  /* =====================================================
     UI
  ====================================================== */

  return (
    <EmployeeDashboardLayout>
      <div className="min-h-screen space-y-6 bg-[#F7F5EF] p-4 sm:p-6 lg:p-8">
        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#939BAB]">
              <span>Employee</span>
              <span>/</span>
              <span className="text-[#5478C8]">Activities & Tasks</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#202C40] sm:text-3xl">
              Activities & Tasks
            </h1>

            <p className="mt-1 text-sm text-[#687386]">
              Manage your daily activities, client interactions and follow-ups.
            </p>
          </div>

          <button
            onClick={openNewActivity}
            disabled={loading || saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4166B5] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus size={18} />
            {activeTab === "activities" ? "Add Activity" : "Add Task"}
          </button>
        </div>

        {/* API ERROR */}

        {apiError && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            <span>{apiError}</span>

            <button
              onClick={() => setApiError("")}
              className="shrink-0"
              title="Dismiss"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Activities"
            value={activities.length}
            subtitle="All recorded activities"
            icon={Activity}
            color="bg-blue-50 text-blue-600"
          />

          <SummaryCard
            title="Completed Activities"
            value={completedActivities}
            subtitle="Successfully completed"
            icon={CheckCircle2}
            color="bg-emerald-50 text-emerald-600"
          />

          <SummaryCard
            title="Pending Tasks"
            value={pendingTasks}
            subtitle="Tasks awaiting completion"
            icon={Clock}
            color="bg-amber-50 text-amber-600"
          />

          <SummaryCard
            title="Overdue Tasks"
            value={overdueTasks}
            subtitle="Tasks past their due date"
            icon={AlertCircle}
            color="bg-red-50 text-red-600"
          />
        </div>

        {/* MAIN CONTENT */}

        <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
          {/* TABS */}

          <div className="flex flex-col justify-between gap-4 border-b border-[#E9E5DC] pb-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#202C40]">
                Work Overview
              </h2>

              <p className="mt-1 text-sm text-[#939BAB]">
                Track your work and stay organized.
              </p>
            </div>

            <div className="flex rounded-xl bg-[#F7F5EF] p-1">
              <button
                onClick={() => {
                  setActiveTab("activities");
                  resetFilters();
                }}
                className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === "activities"
                    ? "bg-white text-[#5478C8] shadow-sm"
                    : "text-[#687386] hover:text-[#202C40]"
                }`}
              >
                <Activity size={16} />
                Activities
                <span className="rounded-full bg-[#EEF2FB] px-2 py-0.5 text-xs text-[#5478C8]">
                  {activities.length}
                </span>
              </button>

              <button
                onClick={() => {
                  setActiveTab("tasks");
                  resetFilters();
                }}
                className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === "tasks"
                    ? "bg-white text-[#5478C8] shadow-sm"
                    : "text-[#687386] hover:text-[#202C40]"
                }`}
              >
                <CheckSquare size={16} />
                Tasks
                <span className="rounded-full bg-[#EEF2FB] px-2 py-0.5 text-xs text-[#5478C8]">
                  {tasks.length}
                </span>
              </button>
            </div>
          </div>

          {/* FILTERS */}

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
              />

              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeTab === "activities"
                    ? "Search activities..."
                    : "Search tasks..."
                }
                className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] py-2.5 pl-10 pr-4 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
              />
            </div>

            {activeTab === "activities" && (
              <div className="relative">
                <Filter
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
                />

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-9 py-2.5 text-sm text-[#687386] outline-none transition focus:border-[#5478C8]"
                >
                  <option>All Types</option>
                  <option>Call</option>
                  <option>Email</option>
                  <option>Meeting</option>
                  <option>Message</option>
                  <option>Task</option>
                  <option>Document</option>
                </select>
              </div>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-3 py-2.5 text-sm text-[#687386] outline-none transition focus:border-[#5478C8]"
            >
              <option>All Status</option>
              <option>Completed</option>
              <option>Pending</option>

              {activeTab === "activities" ? (
                <option>Scheduled</option>
              ) : (
                <option>In Progress</option>
              )}
            </select>
          </div>

          {/* LOADING */}

          {loading && (
            <div className="flex items-center justify-center gap-3 py-16 text-sm font-medium text-[#687386]">
              <Loader2 className="animate-spin text-[#5478C8]" size={22} />
              Loading activities and tasks...
            </div>
          )}

          {!loading && (
            <>
              {/* ACTIVITIES */}

              {activeTab === "activities" && (
                <div className="mt-6">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-sm font-medium text-[#687386]">
                      {filteredActivities.length} activities found
                    </p>

                    <button
                      onClick={resetFilters}
                      className="text-xs font-semibold text-[#5478C8] transition hover:text-[#4166B5]"
                    >
                      Clear filters
                    </button>
                  </div>

                  <div className="space-y-3">
                    {filteredActivities.map((item) => (
                      <div
                        key={item.id}
                        className="group rounded-xl border border-[#E9E5DC] bg-white p-4 transition hover:border-[#D3DDF4] hover:bg-[#FCFCFE] sm:p-5"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${activityTypeStyles[item.type]}`}
                          >
                            {renderActivityIcon(item.type, 19)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                              <div>
                                <h3 className="text-sm font-semibold text-[#202C40] sm:text-base">
                                  {item.title}
                                </h3>

                                <p className="mt-1 text-sm leading-6 text-[#687386]">
                                  {item.description}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 self-start">
                                <button
                                  onClick={() => openEditActivity(item)}
                                  title="Edit activity"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:border-[#5478C8] hover:bg-[#EEF2FB] hover:text-[#5478C8]"
                                >
                                  <Edit3 size={15} />
                                </button>

                                <button
                                  onClick={() => deleteActivity(item.id)}
                                  title="Delete activity"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:border-red-200 hover:bg-red-50 hover:text-red-500"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <ActivityTypeBadge type={item.type} />

                              <ActivityStatusBadge status={item.status} />

                              <span className="inline-flex items-center gap-1.5 text-xs text-[#687386]">
                                <Building2 size={13} />
                                {item.client || "No client"}
                              </span>

                              <span className="inline-flex items-center gap-1.5 text-xs text-[#939BAB]">
                                <CalendarDays size={13} />
                                {formatDate(item.date)}
                              </span>

                              <span className="inline-flex items-center gap-1.5 text-xs text-[#939BAB]">
                                <Clock size={13} />
                                {item.time}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {filteredActivities.length === 0 && (
                      <EmptyState
                        title="No activities found"
                        description="Try changing your search or filters."
                      />
                    )}
                  </div>
                </div>
              )}

              {/* TASKS */}

              {activeTab === "tasks" && (
                <div className="mt-6">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-sm font-medium text-[#687386]">
                      {filteredTasks.length} tasks found
                    </p>

                    <button
                      onClick={resetFilters}
                      className="text-xs font-semibold text-[#5478C8] transition hover:text-[#4166B5]"
                    >
                      Clear filters
                    </button>
                  </div>

                  <div className="space-y-3">
                    {filteredTasks.map((task) => (
                      <div
                        key={task.id}
                        className={`rounded-xl border border-[#E9E5DC] p-4 transition hover:border-[#D3DDF4] sm:p-5 ${
                          task.status === "Completed"
                            ? "bg-[#FCFCFC]"
                            : "bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`mt-0.5 shrink-0 ${
                              task.status === "Completed"
                                ? "text-emerald-500"
                                : task.status === "In Progress"
                                  ? "text-blue-500"
                                  : "text-[#A8AFBC]"
                            }`}
                          >
                            {task.status === "Completed" ? (
                              <CheckCircle2 size={22} />
                            ) : (
                              <Circle size={22} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3
                                    className={`text-sm font-semibold sm:text-base ${
                                      task.status === "Completed"
                                        ? "text-[#939BAB] line-through"
                                        : "text-[#202C40]"
                                    }`}
                                  >
                                    {task.title}
                                  </h3>

                                  {task.isAssignedByAdmin && (
                                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold text-indigo-600">
                                      Assigned by Admin
                                    </span>
                                  )}
                                </div>

                                <p className="mt-1 text-sm leading-6 text-[#687386]">
                                  {task.description}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 self-start">
                                <button
                                  onClick={() => openEditTask(task)}
                                  title="Edit task"
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:border-[#5478C8] hover:bg-[#EEF2FB] hover:text-[#5478C8]"
                                >
                                  <Edit3 size={15} />
                                </button>

                                {!task.isAssignedByAdmin && (
                                  <button
                                    onClick={() => deleteTask(task.id)}
                                    title="Delete task"
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:border-red-200 hover:bg-red-50 hover:text-red-500"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <PriorityBadge priority={task.priority} />

                              <select
                                value={task.status}
                                onChange={(e) =>
                                  updateTaskStatus(
                                    task,
                                    e.target.value as TaskStatus
                                  )
                                }
                                className={`rounded-full border-0 px-3 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#5478C8]/20 ${taskStatusStyles[task.status]}`}
                                title="Update task status"
                              >
                                <option value="Pending">Pending</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Completed">Completed</option>
                              </select>

                              {isOverdue(task) && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600">
                                  <AlertCircle size={12} />
                                  Overdue
                                </span>
                              )}

                              <span className="inline-flex items-center gap-1.5 text-xs text-[#687386]">
                                <Building2 size={13} />
                                {task.client || "No client"}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1.5 text-xs ${
                                  isOverdue(task)
                                    ? "font-semibold text-red-500"
                                    : "text-[#939BAB]"
                                }`}
                              >
                                <CalendarDays size={13} />
                                Due {formatDate(task.dueDate)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {filteredTasks.length === 0 && (
                      <EmptyState
                        title="No tasks found"
                        description="Try changing your search or filters."
                      />
                    )}
                  </div>
                </div>
              )}

              {/* FOOTER */}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9E5DC] pt-4">
                <div className="flex items-center gap-2 text-xs text-[#939BAB]">
                  <Activity size={14} />

                  {activeTab === "activities" ? (
                    <span>
                      Showing {filteredActivities.length} of{" "}
                      {activities.length} activities
                    </span>
                  ) : (
                    <span>
                      Showing {filteredTasks.length} of {tasks.length} tasks
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs">
                  {activeTab === "tasks" && (
                    <>
                      <span className="text-emerald-600">
                        {completedTasks} Completed
                      </span>

                      <span className="text-amber-600">
                        {pendingTasks} Pending
                      </span>

                      <span className="text-blue-600">
                        {
                          tasks.filter(
                            (task) => task.status === "In Progress"
                          ).length
                        }{" "}
                        In Progress
                      </span>
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* CREATE / EDIT MODAL */}

      {showModal && (
        <ActivityFormModal
          activeTab={activeTab}
          editingActivity={editingActivity}
          editingTask={editingTask}
          clients={clients}
          saving={saving}
          onClose={() => {
            if (saving) return;

            setShowModal(false);
            setEditingActivity(null);
            setEditingTask(null);
          }}
          onSaveActivity={saveActivity}
          onSaveTask={saveTask}
        />
      )}
    </EmployeeDashboardLayout>
  );
}

/* =====================================================
   FORM MODAL
===================================================== */

function ActivityFormModal({
  activeTab,
  editingActivity,
  editingTask,
  clients,
  saving,
  onClose,
  onSaveActivity,
  onSaveTask,
}: {
  activeTab: "activities" | "tasks";
  editingActivity: ActivityItem | null;
  editingTask: TaskItem | null;
  clients: EmployeeClient[];
  saving: boolean;
  onClose: () => void;
  onSaveActivity: (data: ActivityFormData) => Promise<void>;
  onSaveTask: (data: TaskFormData) => Promise<void>;
}) {
  const isActivity = activeTab === "activities";

  const [title, setTitle] = useState(
    editingActivity?.title || editingTask?.title || ""
  );

  const [description, setDescription] = useState(
    editingActivity?.description || editingTask?.description || ""
  );

  const [client, setClient] = useState(
    editingActivity?.client || editingTask?.client || ""
  );

  const [date, setDate] = useState(
    editingActivity?.date || editingTask?.dueDate || getToday()
  );

  const [time, setTime] = useState(editingActivity?.time || "10:00 AM");

  const [type, setType] = useState<ActivityType>(
    editingActivity?.type || "Call"
  );

  const [status, setStatus] = useState<ActivityStatus>(
    editingActivity?.status || "Pending"
  );

  const [priority, setPriority] = useState<TaskPriority>(
    editingTask?.priority || "Medium"
  );

  const [taskStatus, setTaskStatus] = useState<TaskStatus>(
    editingTask?.status || "Pending"
  );

  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!title.trim() || !client.trim() || !date) {
      setError("Please fill in all required fields.");
      return;
    }

    try {
      if (isActivity) {
        await onSaveActivity({
          title: title.trim(),
          description: description.trim(),
          client: client.trim(),
          type,
          date,
          time: time.trim(),
          status,
        });
      } else {
        await onSaveTask({
          title: title.trim(),
          description: description.trim(),
          client: client.trim(),
          dueDate: date,
          priority,
          status: taskStatus,
        });
      }
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#182235]/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}

        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex rounded-lg bg-[#EEF2FB] p-2 text-[#5478C8]">
              {isActivity ? <Activity size={19} /> : <CheckSquare size={19} />}
            </div>

            <h2 className="text-xl font-bold text-[#202C40]">
              {isActivity
                ? editingActivity
                  ? "Edit Activity"
                  : "Create Activity"
                : editingTask
                  ? "Edit Task"
                  : "Create Task"}
            </h2>

            <p className="mt-1 text-sm text-[#939BAB]">
              {isActivity
                ? "Record your client interaction."
                : "Add and manage your follow-up task."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-2 text-[#939BAB] transition hover:bg-[#F7F5EF] hover:text-[#202C40] disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* FORM */}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {/* Title */}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
              Title <span className="text-red-500">*</span>
            </label>

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isActivity ? "Enter activity title" : "Enter task title"
              }
              disabled={saving}
              className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
            />
          </div>

          {/* Client Dropdown */}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
              Client <span className="text-red-500">*</span>
            </label>

            <select
              value={client}
              onChange={(e) => setClient(e.target.value)}
              disabled={saving || clients.length === 0}
              required
              className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#687386] outline-none transition focus:border-[#5478C8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">
                {clients.length === 0
                  ? "No clients available"
                  : "Select a client"}
              </option>

              {clients.map((item) => {
                const clientValue = item.name || item.company;

                return (
                  <option key={item.id} value={clientValue}>
                    {item.name && item.company
                      ? `${item.name} — ${item.company}`
                      : item.name || item.company}
                  </option>
                );
              })}
            </select>

            {clients.length === 0 && (
              <p className="mt-1.5 text-xs text-amber-600">
                Please add a client first from your Clients page.
              </p>
            )}
          </div>

          {/* Description */}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
              Description
            </label>

            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add more details..."
              disabled={saving}
              className="w-full resize-none rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
            />
          </div>

          {/* DATE */}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
              {isActivity ? "Activity Date" : "Due Date"}
            </label>

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={saving}
              className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#687386] outline-none transition focus:border-[#5478C8]"
            />
          </div>

          {/* ACTIVITY FIELDS */}

          {isActivity && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
                  Activity Type
                </label>

                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as ActivityType)}
                  disabled={saving}
                  className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#687386] outline-none transition focus:border-[#5478C8]"
                >
                  <option>Call</option>
                  <option>Email</option>
                  <option>Meeting</option>
                  <option>Message</option>
                  <option>Task</option>
                  <option>Document</option>
                </select>
              </div>

              {/* Time */}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
                  Time
                </label>

                <input
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="10:00 AM"
                  disabled={saving}
                  className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                />
              </div>

              {/* Status */}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
                  Status
                </label>

                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ActivityStatus)}
                  disabled={saving}
                  className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#687386] outline-none transition focus:border-[#5478C8]"
                >
                  <option>Pending</option>
                  <option>Scheduled</option>
                  <option>Completed</option>
                </select>
              </div>
            </>
          )}

          {/* TASK FIELDS */}

          {!isActivity && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
                  Priority
                </label>

                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  disabled={saving}
                  className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#687386] outline-none transition focus:border-[#5478C8]"
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </div>

              {/* Task Status */}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-[#202C40]">
                  Status
                </label>

                <select
                  value={taskStatus}
                  onChange={(e) =>
                    setTaskStatus(e.target.value as TaskStatus)
                  }
                  disabled={saving}
                  className="w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#687386] outline-none transition focus:border-[#5478C8]"
                >
                  <option>Pending</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>
              </div>
            </>
          )}

          {/* ERROR */}

          {error && (
            <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          )}

          {/* BUTTONS */}

          <div className="flex flex-col-reverse gap-3 border-t border-[#E9E5DC] pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-[#E9E5DC] bg-white px-5 py-3 text-sm font-semibold text-[#687386] transition hover:bg-[#F7F5EF] disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || clients.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4166B5] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <CheckSquare size={16} />
              )}

              {saving
                ? "Saving..."
                : editingActivity || editingTask
                  ? "Save Changes"
                  : isActivity
                    ? "Create Activity"
                    : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}