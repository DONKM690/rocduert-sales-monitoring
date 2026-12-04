"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Bell,
  Target,
  TrendingUp,
  Users,
  CheckCheck,
  Search,
  Trash2,
  Check,
  X,
  Clock,
  ArrowUpRight,
  Filter,
  Mail,
  RefreshCw,
  Loader2,
  AlertCircle,
  Plus,
  Send,
  User,
  Link as LinkIcon,
} from "lucide-react";

type NotificationCategory =
  | "Targets"
  | "Follow-ups"
  | "Sales"
  | "Performance";

type Notification = {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  time: string;
  read: boolean;
  link: string;
  createdAt: string;
};

type SentNotification = {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  employeeName: string;
  time: string;
  createdAt: string;
  link: string;
};

type ApiNotification = {
  $id: string;
  $createdAt: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link?: string;
};

type ApiSentNotification = ApiNotification & {
  employeeName?: string;
};

type Employee = {
  id: string;
  user_id: string;
  name: string;
};

type ActiveTab = "received" | "sent";

function getCategory(value: string): NotificationCategory {
  const categories: NotificationCategory[] = [
    "Targets",
    "Follow-ups",
    "Sales",
    "Performance",
  ];

  return categories.includes(value as NotificationCategory)
    ? (value as NotificationCategory)
    : "Sales";
}

function formatTime(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Recently";

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? "s" : ""} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;

  return date.toLocaleDateString();
}

function formatDate(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleString();
}

// Static component: avoids creating dynamic component types inside the page.
function CategoryIcon({
  category,
  size = 20,
}: {
  category: NotificationCategory;
  size?: number;
}) {
  switch (category) {
    case "Targets":
      return <Target size={size} />;
    case "Follow-ups":
      return <Clock size={size} />;
    case "Sales":
      return <TrendingUp size={size} />;
    case "Performance":
      return <Users size={size} />;
    default:
      return <Bell size={size} />;
  }
}

function getCategoryColor(category: NotificationCategory) {
  switch (category) {
    case "Targets":
      return "bg-orange-100 text-orange-700";
    case "Follow-ups":
      return "bg-blue-100 text-blue-700";
    case "Sales":
      return "bg-green-100 text-green-700";
    case "Performance":
      return "bg-purple-100 text-purple-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [sentNotifications, setSentNotifications] = useState<
    SentNotification[]
  >([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>("received");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [readFilter, setReadFilter] = useState("All");

  const [selectedNotification, setSelectedNotification] =
    useState<Notification | null>(null);

  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);

  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [sendTitle, setSendTitle] = useState("");
  const [sendMessage, setSendMessage] = useState("");
  const [sendCategory, setSendCategory] =
    useState<NotificationCategory>("Sales");
  const [sendLink, setSendLink] = useState("");

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ------------------------------------------
  // API REQUEST
  // ------------------------------------------

  const apiRequest = useCallback(
    async (method: string, body?: Record<string, unknown>, id?: string) => {
      const jwtResponse = await account.createJWT();

      const url = id
        ? `/api/notifications?id=${encodeURIComponent(id)}`
        : "/api/notifications";

      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Something went wrong.");
      }

      return data;
    },
    []
  );

  // ------------------------------------------
  // FETCH EMPLOYEES
  // ------------------------------------------

  const fetchEmployees = useCallback(async () => {
    try {
      setEmployeesLoading(true);

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/admin/tasks", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load employees.");
      }

      setEmployees(data.employees || []);
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : "Unable to load employees."
      );
    } finally {
      setEmployeesLoading(false);
    }
  }, []);

  // ------------------------------------------
  // FETCH NOTIFICATIONS
  // ------------------------------------------

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("GET");

      const mapped: Notification[] = (
        (data.notifications || []) as ApiNotification[]
      ).map((item) => ({
        id: item.$id,
        title: item.title,
        message: item.message,
        category: getCategory(item.type),
        time: formatTime(item.$createdAt),
        read: item.is_read,
        link: item.link || "",
        createdAt: item.$createdAt,
      }));

      const mappedSent: SentNotification[] = (
        (data.sentNotifications || []) as ApiSentNotification[]
      ).map((item) => ({
        id: item.$id,
        title: item.title,
        message: item.message,
        category: getCategory(item.type),
        employeeName: item.employeeName || "Unknown Employee",
        time: formatTime(item.$createdAt),
        createdAt: item.$createdAt,
        link: item.link || "",
      }));

      setNotifications(mapped);
      setSentNotifications(mappedSent);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchNotifications]);

  // ------------------------------------------
  // OPEN SEND MODAL
  // ------------------------------------------

  async function openSendModal() {
    setShowSendModal(true);
    setSendError("");
    setSuccessMessage("");

    if (employees.length === 0) {
      await fetchEmployees();
    }
  }

  // ------------------------------------------
  // SEND NOTIFICATION TO EMPLOYEE
  // ------------------------------------------

  async function sendNotification(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!selectedEmployee) {
      setSendError("Please select an employee.");
      return;
    }

    if (!sendTitle.trim()) {
      setSendError("Notification title is required.");
      return;
    }

    if (!sendMessage.trim()) {
      setSendError("Notification message is required.");
      return;
    }

    try {
      setSending(true);
      setSendError("");
      setSuccessMessage("");

      await apiRequest("POST", {
        user_id: selectedEmployee,
        title: sendTitle.trim(),
        message: sendMessage.trim(),
        type: sendCategory,
        link: sendLink.trim(),
      });

      setSendTitle("");
      setSendMessage("");
      setSendLink("");
      setSelectedEmployee("");
      setSendCategory("Sales");

      setShowSendModal(false);
      setSuccessMessage("Notification sent successfully!");

      await fetchNotifications();
      setActiveTab("sent");
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : "Unable to send notification."
      );
    } finally {
      setSending(false);
    }
  }

  // ------------------------------------------
  // SUMMARY COUNTS
  // ------------------------------------------

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  const targetCount = notifications.filter(
    (notification) => notification.category === "Targets"
  ).length;

  const performanceCount = notifications.filter(
    (notification) => notification.category === "Performance"
  ).length;

  const followupCount = notifications.filter(
    (notification) => notification.category === "Follow-ups"
  ).length;

  const salesCount = notifications.filter(
    (notification) => notification.category === "Sales"
  ).length;

  // ------------------------------------------
  // FILTER RECEIVED NOTIFICATIONS
  // ------------------------------------------

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notification) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        notification.title.toLowerCase().includes(searchValue) ||
        notification.message.toLowerCase().includes(searchValue) ||
        notification.category.toLowerCase().includes(searchValue);

      const matchesCategory =
        categoryFilter === "All" ||
        notification.category === categoryFilter;

      const matchesRead =
        readFilter === "All" ||
        (readFilter === "Unread" && !notification.read) ||
        (readFilter === "Read" && notification.read);

      return matchesSearch && matchesCategory && matchesRead;
    });
  }, [notifications, search, categoryFilter, readFilter]);

  // ------------------------------------------
  // FILTER SENT NOTIFICATIONS
  // ------------------------------------------

  const filteredSentNotifications = useMemo(() => {
    return sentNotifications.filter((notification) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        notification.title.toLowerCase().includes(searchValue) ||
        notification.message.toLowerCase().includes(searchValue) ||
        notification.category.toLowerCase().includes(searchValue) ||
        notification.employeeName.toLowerCase().includes(searchValue);

      const matchesCategory =
        categoryFilter === "All" ||
        notification.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [sentNotifications, search, categoryFilter]);

  // ------------------------------------------
  // MARK AS READ / UNREAD
  // ------------------------------------------

  async function toggleRead(notification: Notification) {
    try {
      setActionLoading(true);
      setError("");

      await apiRequest("PATCH", {
        id: notification.id,
        is_read: !notification.read,
      });

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id
            ? { ...item, read: !item.read }
            : item
        )
      );

      setSelectedNotification((previous) =>
        previous?.id === notification.id
          ? { ...previous, read: !previous.read }
          : previous
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update notification."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // ------------------------------------------
  // MARK ALL AS READ
  // ------------------------------------------

  async function markAllAsRead() {
    const unreadNotifications = notifications.filter(
      (notification) => !notification.read
    );

    if (!unreadNotifications.length) return;

    try {
      setActionLoading(true);
      setError("");

      await Promise.all(
        unreadNotifications.map((notification) =>
          apiRequest("PATCH", {
            id: notification.id,
            is_read: true,
          })
        )
      );

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          read: true,
        }))
      );

      setSelectedNotification((previous) =>
        previous ? { ...previous, read: true } : null
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark all notifications as read."
      );

      await fetchNotifications();
    } finally {
      setActionLoading(false);
    }
  }

  // ------------------------------------------
  // DELETE RECEIVED NOTIFICATION
  // ------------------------------------------

  async function deleteNotification(id: string) {
    try {
      setActionLoading(true);
      setError("");

      await apiRequest("DELETE", undefined, id);

      setNotifications((previous) =>
        previous.filter((notification) => notification.id !== id)
      );

      if (selectedNotification?.id === id) {
        setSelectedNotification(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete notification."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // ------------------------------------------
  // DELETE SENT NOTIFICATION
  // ------------------------------------------

  async function deleteSentNotification(id: string) {
    const confirmed = window.confirm(
      "Delete this notification? It will also be removed from the employee's account."
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);
      setError("");

      await apiRequest("DELETE", undefined, id);

      setSentNotifications((previous) =>
        previous.filter((notification) => notification.id !== id)
      );

      setSuccessMessage(
        "Sent notification deleted from the employee's account."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete sent notification."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // ------------------------------------------
  // CLEAR ALL RECEIVED NOTIFICATIONS
  // ------------------------------------------

  async function clearAllNotifications() {
    try {
      setActionLoading(true);
      setError("");

      await Promise.all(
        notifications.map((notification) =>
          apiRequest("DELETE", undefined, notification.id)
        )
      );

      setNotifications([]);
      setSelectedNotification(null);
      setShowClearConfirm(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to clear notifications."
      );

      await fetchNotifications();
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#F8F5EF] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-7">
          {/* HEADER */}

          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="mb-2 text-sm font-medium text-[#A97048]">
                Admin Center
              </p>

              <h1 className="text-3xl font-bold tracking-tight text-[#35271F]">
                Notifications
              </h1>

              <p className="mt-2 text-sm text-[#84766D]">
                Manage team updates, sales alerts and important activities.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={openSendModal}
                className="flex items-center gap-2 rounded-xl bg-[#A97048] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#925D3B]"
              >
                <Plus size={17} />
                Send Notification
              </button>

              {activeTab === "received" && (
                <button
                  onClick={markAllAsRead}
                  disabled={unreadCount === 0 || actionLoading}
                  className="flex items-center gap-2 rounded-xl border border-[#E7DCD0] bg-white px-4 py-2.5 text-sm font-semibold text-[#654A37] transition hover:bg-[#F4EDE5] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCheck size={17} />
                  Mark all read
                </button>
              )}

              <button
                onClick={fetchNotifications}
                disabled={loading}
                className="flex items-center gap-2 rounded-xl border border-[#E7DCD0] bg-white px-4 py-2.5 text-sm font-semibold text-[#654A37] transition hover:bg-[#F4EDE5] disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>
            </div>
          </div>

          {/* SUCCESS MESSAGE */}

          {successMessage && (
            <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              <Check size={19} />
              <span className="flex-1">{successMessage}</span>

              <button onClick={() => setSuccessMessage("")}>
                <X size={17} />
              </button>
            </div>
          )}

          {/* ERROR MESSAGE */}

          {error && (
            <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={19} />
              <span className="flex-1">{error}</span>

              <button onClick={() => setError("")}>
                <X size={17} />
              </button>
            </div>
          )}

          {/* SUMMARY CARDS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total Notifications",
                value: notifications.length,
                icon: Bell,
                color: "bg-[#F0E4D7]",
                iconColor: "text-[#A97048]",
              },
              {
                label: "Unread Notifications",
                value: unreadCount,
                icon: Mail,
                color: "bg-[#FCE8DE]",
                iconColor: "text-[#C76D45]",
              },
              {
                label: "Target Alerts",
                value: targetCount,
                icon: Target,
                color: "bg-[#EAE8D8]",
                iconColor: "text-[#8C8C50]",
              },
              {
                label: "Performance Alerts",
                value: performanceCount,
                icon: TrendingUp,
                color: "bg-[#E9E2ED]",
                iconColor: "text-[#8B68A5]",
              },
            ].map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-[#E9DFD3] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-[#8A7B70]">
                        {card.label}
                      </p>

                      <h2 className="mt-2 text-3xl font-bold text-[#38291F]">
                        {card.value}
                      </h2>
                    </div>

                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${card.color}`}
                    >
                      <Icon size={22} className={card.iconColor} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* CATEGORY OVERVIEW */}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: "Targets",
                count: targetCount,
                color: "text-orange-600",
              },
              {
                label: "Follow-ups",
                count: followupCount,
                color: "text-blue-600",
              },
              {
                label: "Sales",
                count: salesCount,
                color: "text-green-600",
              },
              {
                label: "Performance",
                count: performanceCount,
                color: "text-purple-600",
              },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => setCategoryFilter(item.label)}
                className={`rounded-xl border border-[#E9DFD3] bg-white p-4 text-left transition hover:shadow-sm ${
                  categoryFilter === item.label
                    ? "ring-2 ring-[#A97048]"
                    : ""
                }`}
              >
                <p className="text-sm text-[#8A7B70]">{item.label}</p>

                <p className={`mt-1 text-xl font-bold ${item.color}`}>
                  {item.count}
                </p>
              </button>
            ))}
          </div>

          {/* TABS */}

          <div className="flex flex-wrap gap-3 border-b border-[#E5D8CA]">
            <button
              onClick={() => setActiveTab("received")}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                activeTab === "received"
                  ? "border-[#A97048] text-[#A97048]"
                  : "border-transparent text-[#8A7B70] hover:text-[#654A37]"
              }`}
            >
              <Bell size={17} />
              My Notifications
              <span className="rounded-full bg-[#F0E4D7] px-2 py-0.5 text-xs">
                {notifications.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("sent")}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                activeTab === "sent"
                  ? "border-[#A97048] text-[#A97048]"
                  : "border-transparent text-[#8A7B70] hover:text-[#654A37]"
              }`}
            >
              <Send size={17} />
              Sent Notifications
              <span className="rounded-full bg-[#F0E4D7] px-2 py-0.5 text-xs">
                {sentNotifications.length}
              </span>
            </button>
          </div>

          {/* FILTER SECTION */}

          <div className="rounded-2xl border border-[#E9DFD3] bg-white p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Filter size={18} className="text-[#A97048]" />

              <h2 className="font-semibold text-[#38291F]">
                Filter{" "}
                {activeTab === "received"
                  ? "Notifications"
                  : "Sent Notifications"}
              </h2>
            </div>

            <div
              className={`grid grid-cols-1 gap-3 ${
                activeTab === "received"
                  ? "md:grid-cols-3"
                  : "md:grid-cols-2"
              }`}
            >
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A39488]"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    activeTab === "received"
                      ? "Search notifications..."
                      : "Search employee, title or message..."
                  }
                  className="w-full rounded-xl border border-[#E8DED4] bg-[#FFFEFC] py-3 pl-10 pr-4 text-sm text-[#38291F] outline-none transition focus:border-[#A97048] focus:ring-2 focus:ring-[#A97048]/10"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-[#E8DED4] bg-[#FFFEFC] px-4 py-3 text-sm text-[#38291F] outline-none focus:border-[#A97048]"
              >
                <option value="All">All Categories</option>
                <option value="Targets">Targets</option>
                <option value="Follow-ups">Follow-ups</option>
                <option value="Sales">Sales</option>
                <option value="Performance">Performance</option>
              </select>

              {activeTab === "received" && (
                <select
                  value={readFilter}
                  onChange={(e) => setReadFilter(e.target.value)}
                  className="w-full rounded-xl border border-[#E8DED4] bg-[#FFFEFC] px-4 py-3 text-sm text-[#38291F] outline-none focus:border-[#A97048]"
                >
                  <option value="All">All Notifications</option>
                  <option value="Unread">Unread Only</option>
                  <option value="Read">Read Only</option>
                </select>
              )}
            </div>
          </div>

          {/* MY NOTIFICATIONS */}

          {activeTab === "received" && (
            <div className="overflow-hidden rounded-2xl border border-[#E9DFD3] bg-white">
              <div className="flex flex-col justify-between gap-3 border-b border-[#EEE5DC] p-5 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-[#38291F]">
                    My Notifications
                  </h2>

                  <p className="mt-1 text-sm text-[#8A7B70]">
                    {filteredNotifications.length} notification
                    {filteredNotifications.length !== 1 ? "s" : ""} found
                  </p>
                </div>

                <button
                  onClick={() => setShowClearConfirm(true)}
                  disabled={notifications.length === 0 || actionLoading}
                  className="flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                >
                  <Trash2 size={16} />
                  Clear all
                </button>
              </div>

              <div className="divide-y divide-[#F0E8DF]">
                {loading ? (
                  <div className="flex flex-col items-center px-5 py-16 text-center">
                    <Loader2
                      size={30}
                      className="animate-spin text-[#A97048]"
                    />
                    <p className="mt-4 text-sm text-[#8A7B70]">
                      Loading notifications...
                    </p>
                  </div>
                ) : (
                  <>
                    {filteredNotifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`relative p-4 transition hover:bg-[#FFFCF8] sm:p-5 ${
                          !notification.read ? "bg-[#FFF9F2]" : "bg-white"
                        }`}
                      >
                        <div className="flex gap-3 sm:gap-4">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getCategoryColor(notification.category)}`}
                          >
                            <CategoryIcon category={notification.category} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-[#38291F] sm:text-base">
                                {notification.title}
                              </h3>

                              {!notification.read && (
                                <span className="h-2 w-2 rounded-full bg-[#C97846]" />
                              )}
                            </div>

                            <p className="mt-1.5 text-sm leading-6 text-[#78695E]">
                              {notification.message}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getCategoryColor(notification.category)}`}
                              >
                                {notification.category}
                              </span>

                              <span className="text-xs text-[#A39488]">
                                Admin Notification
                              </span>

                              <span className="flex items-center gap-1 text-xs text-[#A39488]">
                                <Clock size={12} />
                                {notification.time}
                              </span>
                            </div>

                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                onClick={() =>
                                  setSelectedNotification(notification)
                                }
                                className="flex items-center gap-1.5 rounded-lg border border-[#E8DED4] px-3 py-1.5 text-xs font-semibold text-[#71553F] transition hover:bg-[#F7F0E9]"
                              >
                                <ArrowUpRight size={14} />
                                View Details
                              </button>

                              <button
                                onClick={() => toggleRead(notification)}
                                disabled={actionLoading}
                                className="flex items-center gap-1.5 rounded-lg border border-[#E8DED4] px-3 py-1.5 text-xs font-semibold text-[#71553F] transition hover:bg-[#F7F0E9] disabled:opacity-50"
                              >
                                <Check size={14} />
                                {notification.read
                                  ? "Mark Unread"
                                  : "Mark as Read"}
                              </button>

                              <button
                                onClick={() =>
                                  deleteNotification(notification.id)
                                }
                                disabled={actionLoading}
                                className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {filteredNotifications.length === 0 && (
                      <div className="px-5 py-16 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F3ECE4]">
                          <Bell size={24} className="text-[#A97048]" />
                        </div>

                        <h3 className="mt-4 font-bold text-[#38291F]">
                          No notifications found
                        </h3>

                        <p className="mt-2 text-sm text-[#8A7B70]">
                          Try changing your search or filter.
                        </p>

                        <button
                          onClick={() => {
                            setSearch("");
                            setCategoryFilter("All");
                            setReadFilter("All");
                          }}
                          className="mt-4 rounded-xl bg-[#A97048] px-4 py-2 text-sm font-semibold text-white hover:bg-[#925D3B]"
                        >
                          Reset Filters
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* SENT NOTIFICATIONS */}

          {activeTab === "sent" && (
            <div className="overflow-hidden rounded-2xl border border-[#E9DFD3] bg-white">
              <div className="border-b border-[#EEE5DC] p-5">
                <h2 className="text-lg font-bold text-[#38291F]">
                  Sent Notifications
                </h2>

                <p className="mt-1 text-sm text-[#8A7B70]">
                  {filteredSentNotifications.length} sent notification
                  {filteredSentNotifications.length !== 1 ? "s" : ""} found
                </p>
              </div>

              <div className="divide-y divide-[#F0E8DF]">
                {loading ? (
                  <div className="flex flex-col items-center px-5 py-16 text-center">
                    <Loader2
                      size={30}
                      className="animate-spin text-[#A97048]"
                    />
                    <p className="mt-4 text-sm text-[#8A7B70]">
                      Loading sent notifications...
                    </p>
                  </div>
                ) : (
                  <>
                    {filteredSentNotifications.map((notification) => (
                      <div
                        key={notification.id}
                        className="p-4 transition hover:bg-[#FFFCF8] sm:p-5"
                      >
                        <div className="flex gap-3 sm:gap-4">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getCategoryColor(notification.category)}`}
                          >
                            <CategoryIcon category={notification.category} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-[#38291F] sm:text-base">
                                {notification.title}
                              </h3>

                              <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">
                                Sent
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#78695E]">
                              <User size={15} className="text-[#A97048]" />
                              <span className="font-semibold text-[#654A37]">
                                {notification.employeeName}
                              </span>
                            </div>

                            <p className="mt-2 text-sm leading-6 text-[#78695E]">
                              {notification.message}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getCategoryColor(notification.category)}`}
                              >
                                {notification.category}
                              </span>

                              <span className="flex items-center gap-1 text-xs text-[#A39488]">
                                <Clock size={12} />
                                {notification.time}
                              </span>
                            </div>

                            <div className="mt-3 text-xs text-[#A39488]">
                              Sent on: {formatDate(notification.createdAt)}
                            </div>

                            {notification.link && (
                              <div className="mt-2 break-all text-xs text-[#A97048]">
                                Related page: {notification.link}
                              </div>
                            )}

                            <div className="mt-4">
                              <button
                                onClick={() =>
                                  deleteSentNotification(notification.id)
                                }
                                disabled={actionLoading}
                                className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                              >
                                <Trash2 size={14} />
                                Delete from Employee
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {filteredSentNotifications.length === 0 && (
                      <div className="px-5 py-16 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F3ECE4]">
                          <Send size={24} className="text-[#A97048]" />
                        </div>

                        <h3 className="mt-4 font-bold text-[#38291F]">
                          No sent notifications found
                        </h3>

                        <p className="mt-2 text-sm text-[#8A7B70]">
                          Notifications sent to employees will appear here.
                        </p>

                        <button
                          onClick={openSendModal}
                          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#A97048] px-4 py-2 text-sm font-semibold text-white hover:bg-[#925D3B]"
                        >
                          <Plus size={16} />
                          Send Notification
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* SEND NOTIFICATION MODAL */}

          {showSendModal && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm">
              <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#EEE5DC] p-5">
                  <div>
                    <h2 className="text-lg font-bold text-[#38291F]">
                      Send Notification
                    </h2>

                    <p className="mt-1 text-sm text-[#8A7B70]">
                      Send an update directly to an employee.
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      setShowSendModal(false);
                      setSendError("");
                    }}
                    disabled={sending}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A7B70] hover:bg-[#F5EEE7]"
                  >
                    <X size={19} />
                  </button>
                </div>

                <form onSubmit={sendNotification} className="space-y-4 p-5">
                  {sendError && (
                    <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle size={17} />
                      <span>{sendError}</span>
                    </div>
                  )}

                  {/* EMPLOYEE */}

                  <div>
                    <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#654A37]">
                      <User size={16} />
                      Select Employee
                    </label>

                    <select
                      value={selectedEmployee}
                      onChange={(e) => setSelectedEmployee(e.target.value)}
                      disabled={employeesLoading || sending}
                      required
                      className="w-full rounded-xl border border-[#E8DED4] bg-[#FFFEFC] px-4 py-3 text-sm text-[#38291F] outline-none focus:border-[#A97048] disabled:opacity-60"
                    >
                      <option value="">
                        {employeesLoading
                          ? "Loading employees..."
                          : "Choose an employee"}
                      </option>

                      {employees.map((employee) => (
                        <option key={employee.id} value={employee.user_id}>
                          {employee.name}
                        </option>
                      ))}
                    </select>

                    {!employeesLoading && employees.length === 0 && (
                      <p className="mt-2 text-xs text-red-600">
                        No active employees found.
                      </p>
                    )}
                  </div>

                  {/* TITLE */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#654A37]">
                      Notification Title
                    </label>

                    <input
                      type="text"
                      value={sendTitle}
                      onChange={(e) => setSendTitle(e.target.value)}
                      maxLength={255}
                      required
                      placeholder="Enter notification title"
                      className="w-full rounded-xl border border-[#E8DED4] bg-[#FFFEFC] px-4 py-3 text-sm text-[#38291F] outline-none focus:border-[#A97048]"
                    />
                  </div>

                  {/* MESSAGE */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#654A37]">
                      Message
                    </label>

                    <textarea
                      value={sendMessage}
                      onChange={(e) => setSendMessage(e.target.value)}
                      maxLength={1000}
                      required
                      rows={4}
                      placeholder="Write your notification message..."
                      className="w-full resize-none rounded-xl border border-[#E8DED4] bg-[#FFFEFC] px-4 py-3 text-sm text-[#38291F] outline-none focus:border-[#A97048]"
                    />

                    <p className="mt-1 text-right text-xs text-[#A39488]">
                      {sendMessage.length}/1000
                    </p>
                  </div>

                  {/* CATEGORY */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#654A37]">
                      Category
                    </label>

                    <select
                      value={sendCategory}
                      onChange={(e) =>
                        setSendCategory(
                          e.target.value as NotificationCategory
                        )
                      }
                      className="w-full rounded-xl border border-[#E8DED4] bg-[#FFFEFC] px-4 py-3 text-sm text-[#38291F] outline-none focus:border-[#A97048]"
                    >
                      <option value="Targets">Targets</option>
                      <option value="Follow-ups">Follow-ups</option>
                      <option value="Sales">Sales</option>
                      <option value="Performance">Performance</option>
                    </select>
                  </div>

                  {/* OPTIONAL LINK */}

                  <div>
                    <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#654A37]">
                      <LinkIcon size={16} />
                      Related Page Link (Optional)
                    </label>

                    <input
                      type="text"
                      value={sendLink}
                      onChange={(e) => setSendLink(e.target.value)}
                      maxLength={500}
                      placeholder="/employee/targets"
                      className="w-full rounded-xl border border-[#E8DED4] bg-[#FFFEFC] px-4 py-3 text-sm text-[#38291F] outline-none focus:border-[#A97048]"
                    />
                  </div>

                  {/* ACTIONS */}

                  <div className="flex gap-3 border-t border-[#EEE5DC] pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSendModal(false);
                        setSendError("");
                      }}
                      disabled={sending}
                      className="flex-1 rounded-xl border border-[#E8DED4] px-4 py-3 text-sm font-semibold text-[#71553F] transition hover:bg-[#F7F0E9] disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={
                        sending ||
                        employeesLoading ||
                        employees.length === 0
                      }
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#A97048] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#925D3B] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {sending ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send size={17} />
                          Send Notification
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* DETAILS MODAL */}

          {selectedNotification && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
              <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#EEE5DC] p-5">
                  <h2 className="text-lg font-bold text-[#38291F]">
                    Notification Details
                  </h2>

                  <button
                    onClick={() => setSelectedNotification(null)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A7B70] hover:bg-[#F5EEE7]"
                  >
                    <X size={19} />
                  </button>
                </div>

                <div className="p-5">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${getCategoryColor(selectedNotification.category)}`}
                    >
                      <CategoryIcon
                        category={selectedNotification.category}
                        size={22}
                      />
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-[#38291F]">
                        {selectedNotification.title}
                      </h3>

                      <p className="mt-1 text-sm text-[#8A7B70]">
                        {selectedNotification.category}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-xl bg-[#FAF7F3] p-4">
                    <p className="text-sm leading-7 text-[#65564B]">
                      {selectedNotification.message}
                    </p>
                  </div>

                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-3">
                      <span className="text-sm text-[#8A7B70]">
                        Category
                      </span>

                      <span className="text-sm font-semibold text-[#38291F]">
                        {selectedNotification.category}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-3">
                      <span className="text-sm text-[#8A7B70]">
                        Time
                      </span>

                      <span className="text-sm font-semibold text-[#38291F]">
                        {selectedNotification.time}
                      </span>
                    </div>

                    {selectedNotification.link && (
                      <div className="flex items-center justify-between border-b border-[#F0E8DF] pb-3">
                        <span className="text-sm text-[#8A7B70]">
                          Related Page
                        </span>

                        <span className="max-w-[60%] break-all text-right text-sm font-semibold text-[#A97048]">
                          {selectedNotification.link}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[#8A7B70]">
                        Status
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          selectedNotification.read
                            ? "bg-green-100 text-green-700"
                            : "bg-orange-100 text-orange-700"
                        }`}
                      >
                        {selectedNotification.read ? "Read" : "Unread"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-2">
                    <button
                      onClick={() => toggleRead(selectedNotification)}
                      disabled={actionLoading}
                      className="flex-1 rounded-xl bg-[#A97048] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#925D3B] disabled:opacity-50"
                    >
                      {selectedNotification.read
                        ? "Mark Unread"
                        : "Mark as Read"}
                    </button>

                    <button
                      onClick={() =>
                        deleteNotification(selectedNotification.id)
                      }
                      disabled={actionLoading}
                      className="flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CLEAR ALL CONFIRMATION */}

          {showClearConfirm && (
            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                  <Trash2 size={22} className="text-red-600" />
                </div>

                <h2 className="mt-4 text-center text-lg font-bold text-[#38291F]">
                  Clear all notifications?
                </h2>

                <p className="mt-2 text-center text-sm leading-6 text-[#8A7B70]">
                  This will permanently delete all notifications from your
                  current list.
                </p>

                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() => setShowClearConfirm(false)}
                    disabled={actionLoading}
                    className="flex-1 rounded-xl border border-[#E8DED4] px-4 py-2.5 text-sm font-semibold text-[#71553F] hover:bg-[#F7F0E9]"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={clearAllNotifications}
                    disabled={actionLoading}
                    className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {actionLoading ? "Deleting..." : "Clear All"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}