"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ElementType } from "react";
import EmployeeDashboardLayout from "@/components/layout/EmployeeDashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  CircleAlert,
  Clock,
  Megaphone,
  Search,
  Target,
  Trash2,
  X,
  ListTodo,
  Mail,
  Filter,
  RefreshCcw,
  Loader2,
  ExternalLink,
} from "lucide-react";

type NotificationCategory =
  | "Follow-ups"
  | "Tasks"
  | "Targets"
  | "Announcements"
  | "Sales"
  | "Performance";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  time: string;
  createdAt: string;
  read: boolean;
  priority: "High" | "Medium" | "Low";
  link?: string;
};

type ApiNotification = {
  $id: string;
  $createdAt?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  link?: string;
};

const categories: ("All" | NotificationCategory)[] = [
  "All",
  "Follow-ups",
  "Tasks",
  "Targets",
  "Announcements",
  "Sales",
  "Performance",
];

function renderCategoryIcon(
  category: NotificationCategory,
  size = 20
) {
  switch (category) {
    case "Follow-ups":
      return <CalendarClock size={size} />;
    case "Tasks":
      return <ListTodo size={size} />;
    case "Targets":
      return <Target size={size} />;
    case "Announcements":
      return <Megaphone size={size} />;
    case "Sales":
      return <Target size={size} />;
    case "Performance":
      return <Target size={size} />;
    default:
      return <Bell size={size} />;
  }
}

function getCategoryColor(category: NotificationCategory) {
  switch (category) {
    case "Follow-ups":
      return {
        bg: "bg-orange-50",
        text: "text-orange-600",
        border: "border-orange-100",
      };
    case "Tasks":
      return {
        bg: "bg-blue-50",
        text: "text-blue-600",
        border: "border-blue-100",
      };
    case "Targets":
      return {
        bg: "bg-purple-50",
        text: "text-purple-600",
        border: "border-purple-100",
      };
    case "Announcements":
      return {
        bg: "bg-emerald-50",
        text: "text-emerald-600",
        border: "border-emerald-100",
      };
    case "Sales":
      return {
        bg: "bg-cyan-50",
        text: "text-cyan-600",
        border: "border-cyan-100",
      };
    case "Performance":
      return {
        bg: "bg-indigo-50",
        text: "text-indigo-600",
        border: "border-indigo-100",
      };
    default:
      return {
        bg: "bg-gray-50",
        text: "text-gray-600",
        border: "border-gray-100",
      };
  }
}

function getPriorityColor(priority: NotificationItem["priority"]) {
  switch (priority) {
    case "High":
      return "bg-red-50 text-red-600";
    case "Medium":
      return "bg-amber-50 text-amber-600";
    default:
      return "bg-green-50 text-green-600";
  }
}

function formatTime(dateString: string) {
  if (!dateString) return "Recently";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Recently";

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes} minute${minutes !== 1 ? "s" : ""} ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hour${hours !== 1 ? "s" : ""} ago`;
  }

  const days = Math.floor(hours / 24);

  if (days === 1) return "Yesterday";

  if (days < 7) return `${days} days ago`;

  return date.toLocaleDateString();
}

function mapCategory(type?: string): NotificationCategory {
  switch (type) {
    case "Targets":
      return "Targets";
    case "Follow-ups":
      return "Follow-ups";
    case "Sales":
      return "Sales";
    case "Performance":
      return "Performance";
    default:
      return "Announcements";
  }
}

export default function EmployeeNotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [selectedNotification, setSelectedNotification] =
    useState<NotificationItem | null>(null);

  const [showClearModal, setShowClearModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const getAuthHeaders = useCallback(async () => {
    const { jwt } = await account.createJWT();

    return {
      Authorization: `Bearer ${jwt}`,
      "Content-Type": "application/json",
    };
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      setError("");

      const headers = await getAuthHeaders();

      const response = await fetch("/api/employee/notifications", {
        method: "GET",
        headers,
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || result.message || "Failed to load notifications."
        );
      }

      const apiNotifications: ApiNotification[] =
        result.notifications || [];

      const formattedNotifications: NotificationItem[] =
        apiNotifications.map((item) => {
          const createdAt = item.$createdAt || "";

          return {
            id: item.$id,
            title: item.title || "Notification",
            message: item.message || "",
            category: mapCategory(item.type),
            time: formatTime(createdAt),
            createdAt,
            read: Boolean(item.is_read),
            priority: "Medium",
            link: item.link || "",
          };
        });

      setNotifications(formattedNotifications);

      setSelectedNotification((current) => {
        if (!current) return null;

        return (
          formattedNotifications.find(
            (notification) => notification.id === current.id
          ) || null
        );
      });
    } catch (err) {
      console.error("Fetch notifications error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const followUpCount = notifications.filter(
    (n) => n.category === "Follow-ups"
  ).length;

  const taskCount = notifications.filter(
    (n) => n.category === "Tasks"
  ).length;

  const targetCount = notifications.filter(
    (n) => n.category === "Targets"
  ).length;

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notification) => {
      const matchesSearch =
        notification.title.toLowerCase().includes(search.toLowerCase()) ||
        notification.message.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        categoryFilter === "All" ||
        notification.category === categoryFilter;

      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Unread" && !notification.read) ||
        (statusFilter === "Read" && notification.read);

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [notifications, search, categoryFilter, statusFilter]);

  async function updateReadStatus(id: string, isRead: boolean) {
    const previousNotifications = notifications;

    setNotifications((prev) =>
      prev.map((notification) =>
        notification.id === id
          ? { ...notification, read: isRead }
          : notification
      )
    );

    setSelectedNotification((prev) =>
      prev?.id === id ? { ...prev, read: isRead } : prev
    );

    try {
      const headers = await getAuthHeaders();

      const response = await fetch("/api/employee/notifications", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          id,
          is_read: isRead,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to update notification.");
      }
    } catch (err) {
      console.error("Update notification error:", err);
      setNotifications(previousNotifications);

      setSelectedNotification((prev) => {
        if (!prev) return null;

        const previous = previousNotifications.find(
          (notification) => notification.id === prev.id
        );

        return previous || null;
      });

      alert(
        err instanceof Error
          ? err.message
          : "Unable to update notification."
      );
    }
  }

  function toggleRead(id: string) {
    const notification = notifications.find((item) => item.id === id);

    if (!notification) return;

    updateReadStatus(id, !notification.read);
  }

  async function markAllAsRead() {
    const unreadNotifications = notifications.filter(
      (notification) => !notification.read
    );

    if (unreadNotifications.length === 0) return;

    setActionLoading(true);

    try {
      const headers = await getAuthHeaders();

      const results = await Promise.all(
        unreadNotifications.map((notification) =>
          fetch("/api/employee/notifications", {
            method: "PATCH",
            headers,
            body: JSON.stringify({
              id: notification.id,
              is_read: true,
            }),
          })
        )
      );

      const failed = results.some((response) => !response.ok);

      if (failed) {
        await fetchNotifications();
        throw new Error("Some notifications could not be updated.");
      }

      setNotifications((prev) =>
        prev.map((notification) => ({
          ...notification,
          read: true,
        }))
      );

      setSelectedNotification((prev) =>
        prev ? { ...prev, read: true } : null
      );
    } catch (err) {
      console.error("Mark all read error:", err);

      alert(
        err instanceof Error
          ? err.message
          : "Unable to mark all notifications as read."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function deleteNotification(id: string) {
    const previousNotifications = notifications;

    setNotifications((prev) =>
      prev.filter((notification) => notification.id !== id)
    );

    if (selectedNotification?.id === id) {
      setSelectedNotification(null);
    }

    try {
      const headers = await getAuthHeaders();

      const response = await fetch(
        `/api/employee/notifications?id=${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          headers,
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to delete notification.");
      }
    } catch (err) {
      console.error("Delete notification error:", err);
      setNotifications(previousNotifications);

      alert(
        err instanceof Error
          ? err.message
          : "Unable to delete notification."
      );
    }
  }

  async function clearAllNotifications() {
    if (notifications.length === 0) {
      setShowClearModal(false);
      return;
    }

    setActionLoading(true);

    try {
      const headers = await getAuthHeaders();

      const results = await Promise.all(
        notifications.map((notification) =>
          fetch(
            `/api/employee/notifications?id=${encodeURIComponent(
              notification.id
            )}`,
            {
              method: "DELETE",
              headers,
            }
          )
        )
      );

      const failed = results.some((response) => !response.ok);

      if (failed) {
        await fetchNotifications();
        throw new Error("Some notifications could not be deleted.");
      }

      setNotifications([]);
      setSelectedNotification(null);
      setShowClearModal(false);
    } catch (err) {
      console.error("Clear notifications error:", err);

      alert(
        err instanceof Error
          ? err.message
          : "Unable to clear notifications."
      );
    } finally {
      setActionLoading(false);
    }
  }

  function openNotification(notification: NotificationItem) {
    setSelectedNotification(notification);

    if (!notification.read) {
      updateReadStatus(notification.id, true);
    }
  }

  return (
    <EmployeeDashboardLayout>
      <div className="min-h-screen bg-[#F7F5EF] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5478C8]/10 text-[#5478C8]">
                  <Bell size={22} />
                </div>

                <h1 className="text-2xl font-bold text-[#292D38] sm:text-3xl">
                  Notifications
                </h1>
              </div>

              <p className="mt-2 text-sm text-gray-500">
                Stay updated with your follow-ups, tasks, targets and team
                announcements.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={fetchNotifications}
                disabled={loading || actionLoading}
                className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCcw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>

              <button
                onClick={markAllAsRead}
                disabled={unreadCount === 0 || actionLoading}
                className="flex items-center gap-2 rounded-xl border border-[#5478C8]/20 bg-white px-4 py-2.5 text-sm font-medium text-[#5478C8] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {actionLoading ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <CheckCheck size={17} />
                )}
                Mark all read
              </button>

              <button
                onClick={() => setShowClearModal(true)}
                disabled={notifications.length === 0 || actionLoading}
                className="flex items-center gap-2 rounded-xl border border-red-100 bg-white px-4 py-2.5 text-sm font-medium text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={17} />
                Clear all
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="flex flex-col gap-3 rounded-xl border border-red-100 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-red-600">{error}</p>

              <button
                onClick={fetchNotifications}
                className="w-fit rounded-lg bg-red-100 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-200"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              title="Total Notifications"
              value={notifications.length}
              subtitle="All notifications"
              icon={Bell}
              iconBg="bg-blue-50"
              iconColor="text-blue-600"
            />

            <SummaryCard
              title="Unread"
              value={unreadCount}
              subtitle="Needs your attention"
              icon={Mail}
              iconBg="bg-orange-50"
              iconColor="text-orange-600"
            />

            <SummaryCard
              title="Follow-ups"
              value={followUpCount}
              subtitle="Client reminders"
              icon={CalendarClock}
              iconBg="bg-purple-50"
              iconColor="text-purple-600"
            />

            <SummaryCard
              title="Tasks"
              value={taskCount}
              subtitle="Task notifications"
              icon={ListTodo}
              iconBg="bg-emerald-50"
              iconColor="text-emerald-600"
            />
          </div>

          {/* Target overview */}
          <div className="rounded-2xl border border-blue-100 bg-gradient-to-r from-[#5478C8]/5 to-[#5478C8]/10 p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#5478C8] shadow-sm">
                  <Target size={21} />
                </div>

                <div>
                  <h3 className="font-semibold text-[#292D38]">
                    Target Notifications
                  </h3>
                  <p className="text-sm text-gray-500">
                    Updates about your target and performance
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-white px-4 py-3">
                <div className="text-2xl font-bold text-[#5478C8]">
                  {targetCount}
                </div>

                <div className="text-xs text-gray-500">
                  Target-related
                  <br />
                  notifications
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Filter size={17} className="text-[#5478C8]" />
              <h2 className="font-semibold text-gray-800">
                Filter Notifications
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notifications..."
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 outline-none focus:border-[#5478C8]"
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category === "All" ? "All Categories" : category}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 outline-none focus:border-[#5478C8]"
              >
                <option value="All">All Notifications</option>
                <option value="Unread">Unread Only</option>
                <option value="Read">Read Only</option>
              </select>
            </div>

            {(search || categoryFilter !== "All" || statusFilter !== "All") && (
              <button
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("All");
                  setStatusFilter("All");
                }}
                className="mt-3 flex items-center gap-1 text-sm font-medium text-[#5478C8] hover:underline"
              >
                <X size={14} />
                Clear filters
              </button>
            )}
          </div>

          {/* Notification List */}
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-800">
                  All Notifications
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {filteredNotifications.length} notification
                  {filteredNotifications.length !== 1 ? "s" : ""} found
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Loader2
                    size={32}
                    className="animate-spin text-[#5478C8]"
                  />
                  <p className="mt-3 text-sm text-gray-500">
                    Loading notifications...
                  </p>
                </div>
              ) : (
                <>
                  {filteredNotifications.map((notification) => {
                    const colors = getCategoryColor(notification.category);

                    return (
                      <div
                        key={notification.id}
                        className={`group relative rounded-2xl border p-4 transition hover:shadow-md ${
                          notification.read
                            ? "border-gray-100 bg-white"
                            : "border-blue-100 bg-[#F8FAFF]"
                        }`}
                      >
                        <div className="flex gap-3">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colors.bg} ${colors.text}`}
                          >
                            {renderCategoryIcon(notification.category, 20)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-semibold text-gray-800">
                                  {notification.title}
                                </h3>

                                {!notification.read && (
                                  <span className="h-2 w-2 rounded-full bg-[#5478C8]" />
                                )}
                              </div>

                              <span
                                className={`w-fit rounded-full px-2.5 py-1 text-xs font-medium ${getPriorityColor(
                                  notification.priority
                                )}`}
                              >
                                {notification.priority} Priority
                              </span>
                            </div>

                            <p className="mt-2 line-clamp-2 text-sm leading-6 text-gray-500">
                              {notification.message}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center gap-3">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${colors.bg} ${colors.text}`}
                              >
                                {notification.category}
                              </span>

                              <span className="flex items-center gap-1 text-xs text-gray-400">
                                <Clock size={13} />
                                {notification.time}
                              </span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <button
                                onClick={() => openNotification(notification)}
                                className="rounded-lg bg-[#5478C8] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4568B5]"
                              >
                                View Details
                              </button>

                              <button
                                onClick={() => toggleRead(notification.id)}
                                className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 transition hover:bg-gray-50"
                              >
                                <Check size={14} />
                                {notification.read
                                  ? "Mark Unread"
                                  : "Mark Read"}
                              </button>

                              <button
                                onClick={() =>
                                  deleteNotification(notification.id)
                                }
                                className="flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-500 transition hover:bg-red-50"
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {filteredNotifications.length === 0 && (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 py-16 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#5478C8]">
                        <Bell size={28} />
                      </div>

                      <h3 className="mt-4 font-semibold text-gray-800">
                        No notifications found
                      </h3>

                      <p className="mt-2 max-w-sm text-sm text-gray-500">
                        There are no notifications matching your current
                        filters.
                      </p>

                      <button
                        onClick={() => {
                          setSearch("");
                          setCategoryFilter("All");
                          setStatusFilter("All");
                        }}
                        className="mt-4 rounded-xl bg-[#5478C8] px-4 py-2 text-sm font-medium text-white hover:bg-[#4568B5]"
                      >
                        Clear Filters
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Details Modal */}
      {selectedNotification && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onClick={() => setSelectedNotification(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                  getCategoryColor(selectedNotification.category).bg
                } ${getCategoryColor(selectedNotification.category).text}`}
              >
                {renderCategoryIcon(selectedNotification.category, 22)}
              </div>

              <button
                onClick={() => setSelectedNotification(null)}
                className="rounded-xl p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={20} />
              </button>
            </div>

            <h2 className="mt-5 text-xl font-bold text-gray-800">
              {selectedNotification.title}
            </h2>

            <div className="mt-3 flex flex-wrap gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  getCategoryColor(selectedNotification.category).bg
                } ${getCategoryColor(selectedNotification.category).text}`}
              >
                {selectedNotification.category}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${getPriorityColor(
                  selectedNotification.priority
                )}`}
              >
                {selectedNotification.priority} Priority
              </span>

              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                {selectedNotification.read ? "Read" : "Unread"}
              </span>
            </div>

            <div className="mt-5 rounded-2xl bg-gray-50 p-4">
              <p className="text-sm leading-7 text-gray-600">
                {selectedNotification.message}
              </p>
            </div>

            {selectedNotification.link && (
              <a
                href={selectedNotification.link}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center gap-2 text-sm font-medium text-[#5478C8] hover:underline"
              >
                <ExternalLink size={15} />
                Open Related Link
              </a>
            )}

            <div className="mt-4 flex items-center gap-2 text-sm text-gray-400">
              <Clock size={15} />
              {selectedNotification.time}
            </div>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => toggleRead(selectedNotification.id)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                <Check size={16} />
                Toggle Read Status
              </button>

              <button
                onClick={() =>
                  deleteNotification(selectedNotification.id)
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-100"
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirmation */}
      {showClearModal && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onClick={() => setShowClearModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
              <CircleAlert size={26} />
            </div>

            <h2 className="mt-4 text-xl font-bold text-gray-800">
              Clear all notifications?
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              This will permanently remove all your notifications from this
              page. You cannot undo this action.
            </p>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowClearModal(false)}
                disabled={actionLoading}
                className="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={clearAllNotifications}
                disabled={actionLoading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-600 disabled:opacity-50"
              >
                {actionLoading && (
                  <Loader2 size={16} className="animate-spin" />
                )}
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </EmployeeDashboardLayout>
  );
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconBg,
  iconColor,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: ElementType;
  iconBg: string;
  iconColor: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>

          <h3 className="mt-2 text-3xl font-bold text-[#292D38]">
            {value}
          </h3>

          <p className="mt-1 text-xs text-gray-400">{subtitle}</p>
        </div>

        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${iconBg} ${iconColor}`}
        >
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}