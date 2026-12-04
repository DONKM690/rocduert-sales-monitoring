"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { account } from "@/lib/appwrite";

import {
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    X,
    ClipboardList,
    Clock,
    CheckCircle2,
    AlertCircle,
    Loader2,
    UserRound,
    CalendarDays,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type Task = {
    id: string;
    title: string;
    description: string;
    employee: string;
    employee_id: string;
    user_id: string;
    client: string;
    client_id: string;
    dueDate: string;
    priority: string;
    status: string;
    created_by: string;
    created_by_name: string;
    created_at: string;
    updated_at: string;
};

type Employee = {
    id: string;
    user_id: string;
    name: string;
};

type TaskForm = {
    id: string;
    title: string;
    description: string;
    user_id: string;
    due_date: string;
    priority: string;
    status: string;
};

const initialForm: TaskForm = {
    id: "",
    title: "",
    description: "",
    user_id: "",
    due_date: "",
    priority: "Medium",
    status: "Pending",
};

// ==========================================
// HELPERS
// ==========================================

function formatDate(date: string) {
    if (!date) return "Not set";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function getDateTimeLocal(date: string) {
    if (!date) return "";

    const parsed = new Date(date);

    if (isNaN(parsed.getTime())) return "";

    const offset = parsed.getTimezoneOffset();

    return new Date(parsed.getTime() - offset * 60000)
        .toISOString()
        .slice(0, 16);
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function TasksManagement() {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [search, setSearch] = useState("");
    const [employeeFilter, setEmployeeFilter] = useState("All");
    const [priorityFilter, setPriorityFilter] = useState("All");
    const [statusFilter, setStatusFilter] = useState("All");

    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(false);

    const [form, setForm] = useState<TaskForm>(initialForm);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // ==========================================
    // AUTH HEADER
    // ==========================================

    const getHeaders = async () => {
        const jwtResponse = await account.createJWT();

        return {
            "Content-Type": "application/json",
            Authorization: `Bearer ${jwtResponse.jwt}`,
        };
    };

    // ==========================================
    // FETCH TASKS
    // ==========================================

    const fetchTasks = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const headers = await getHeaders();

            const response = await fetch("/api/admin/tasks", {
                method: "GET",
                headers,
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to fetch tasks.");
            }

            setTasks(data.tasks || []);
            setEmployees(data.employees || []);

        } catch (err) {
            console.error("Fetch admin tasks error:", err);

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load tasks."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    // ==========================================
    // INITIAL FETCH
    // ==========================================

    useEffect(() => {
        const timer = window.setTimeout(() => {
            void fetchTasks();
        }, 0);

        return () => {
            window.clearTimeout(timer);
        };
    }, [fetchTasks]);

    // ==========================================
    // FORM HANDLING
    // ==========================================

    const openCreateModal = () => {
        setEditing(false);
        setForm(initialForm);
        setError("");
        setShowModal(true);
    };

    const openEditModal = (task: Task) => {
        setEditing(true);

        setForm({
            id: task.id,
            title: task.title || "",
            description: task.description || "",
            user_id: task.user_id || "",
            due_date: getDateTimeLocal(task.dueDate),
            priority: task.priority || "Medium",
            status: task.status || "Pending",
        });

        setError("");
        setShowModal(true);
    };

    const closeModal = () => {
        if (saving) return;

        setShowModal(false);
        setForm(initialForm);
        setError("");
    };

    const updateForm = (
        field: keyof TaskForm,
        value: string
    ) => {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    };

    // ==========================================
    // CREATE / UPDATE TASK
    // ==========================================

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        if (!form.title.trim()) {
            setError("Please enter a task title.");
            return;
        }

        if (!form.user_id) {
            setError("Please select an employee.");
            return;
        }

        if (!form.due_date) {
            setError("Please select a due date.");
            return;
        }

        try {
            setSaving(true);

            const headers = await getHeaders();

            const payload = {
                ...(editing ? { id: form.id } : {}),
                user_id: form.user_id,
                title: form.title.trim(),
                description: form.description.trim(),
                due_date: new Date(form.due_date).toISOString(),
                priority: form.priority,
                status: form.status,
            };

            const response = await fetch("/api/admin/tasks", {
                method: editing ? "PATCH" : "POST",
                headers,
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to save task."
                );
            }

            setShowModal(false);
            setForm(initialForm);

            setSuccess(
                editing
                    ? "Task updated successfully."
                    : "Task assigned successfully."
            );

            await fetchTasks();

        } catch (err) {
            console.error("Save task error:", err);

            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong."
            );
        } finally {
            setSaving(false);
        }
    };

    // ==========================================
    // DELETE TASK
    // ==========================================

    const handleDelete = async (taskId: string) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this task?"
        );

        if (!confirmed) return;

        try {
            setError("");
            setSuccess("");

            const headers = await getHeaders();

            const response = await fetch(
                `/api/admin/tasks?id=${encodeURIComponent(taskId)}`,
                {
                    method: "DELETE",
                    headers,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to delete task."
                );
            }

            setSuccess("Task deleted successfully.");

            await fetchTasks();

        } catch (err) {
            console.error("Delete task error:", err);

            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to delete task."
            );
        }
    };

    // ==========================================
    // FILTER TASKS
    // ==========================================

    const filteredTasks = useMemo(() => {
        return tasks.filter((task) => {
            const searchText = search.toLowerCase();

            const matchesSearch =
                task.title.toLowerCase().includes(searchText) ||
                task.description.toLowerCase().includes(searchText) ||
                task.employee.toLowerCase().includes(searchText);

            const matchesEmployee =
                employeeFilter === "All" ||
                task.user_id === employeeFilter;

            const matchesPriority =
                priorityFilter === "All" ||
                task.priority === priorityFilter;

            const matchesStatus =
                statusFilter === "All" ||
                task.status === statusFilter;

            return (
                matchesSearch &&
                matchesEmployee &&
                matchesPriority &&
                matchesStatus
            );
        });
    }, [
        tasks,
        search,
        employeeFilter,
        priorityFilter,
        statusFilter,
    ]);

    // ==========================================
    // SUMMARY
    // ==========================================

    const totalTasks = tasks.length;

    const pendingTasks = tasks.filter(
        (task) => task.status === "Pending"
    ).length;

    const inProgressTasks = tasks.filter(
        (task) => task.status === "In Progress"
    ).length;

    const completedTasks = tasks.filter(
        (task) => task.status === "Completed"
    ).length;

    // ==========================================
    // BADGES
    // ==========================================

    const getPriorityStyle = (priority: string) => {
        switch (priority) {
            case "High":
                return "bg-red-50 text-red-700 border-red-100";

            case "Medium":
                return "bg-amber-50 text-amber-700 border-amber-100";

            case "Low":
                return "bg-green-50 text-green-700 border-green-100";

            default:
                return "bg-gray-50 text-gray-600 border-gray-100";
        }
    };

    const getStatusStyle = (status: string) => {
        switch (status) {
            case "Completed":
                return "bg-green-50 text-green-700 border-green-100";

            case "In Progress":
                return "bg-blue-50 text-blue-700 border-blue-100";

            case "Pending":
                return "bg-amber-50 text-amber-700 border-amber-100";

            default:
                return "bg-gray-50 text-gray-600 border-gray-100";
        }
    };

    // ==========================================
    // LOADING
    // ==========================================

    if (loading) {
        return (
            <div className="flex min-h-[300px] items-center justify-center">
                <div className="flex items-center gap-3 text-[#75634f]">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="text-sm font-medium">
                        Loading tasks...
                    </span>
                </div>
            </div>
        );
    }

    // ==========================================
    // UI
    // ==========================================

    return (
        <div className="space-y-6">

            {/* HEADER */}

            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                <div>
                    <h2 className="text-xl font-bold text-[#29251f]">
                        Task Management
                    </h2>

                    <p className="mt-1 text-sm text-[#857969]">
                        Assign tasks to employees and monitor their progress.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">

                    <button
                        onClick={fetchTasks}
                        className="flex items-center gap-2 rounded-xl border border-[#e8dfd3] bg-white px-4 py-2.5 text-sm font-semibold text-[#514637] transition hover:bg-[#f8f5f0]"
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                    <button
                        onClick={openCreateModal}
                        className="flex items-center gap-2 rounded-xl bg-[#29251f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#443a2f]"
                    >
                        <Plus size={17} />
                        Assign Task
                    </button>

                </div>

            </div>

            {/* ALERTS */}

            {error && !showModal && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={17} />
                    {error}
                </div>
            )}

            {success && (
                <div className="flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={17} />
                        {success}
                    </div>

                    <button onClick={() => setSuccess("")}>
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* SUMMARY CARDS */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

                <div className="rounded-2xl border border-[#eee5d9] bg-white p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-[#897d6d]">
                                Total Tasks
                            </p>

                            <h3 className="mt-2 text-3xl font-bold text-[#29251f]">
                                {totalTasks}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-[#f3eee7] p-3 text-[#75634f]">
                            <ClipboardList size={23} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-[#eee5d9] bg-white p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-[#897d6d]">
                                Pending
                            </p>

                            <h3 className="mt-2 text-3xl font-bold text-amber-600">
                                {pendingTasks}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
                            <Clock size={23} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-[#eee5d9] bg-white p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-[#897d6d]">
                                In Progress
                            </p>

                            <h3 className="mt-2 text-3xl font-bold text-blue-600">
                                {inProgressTasks}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                            <AlertCircle size={23} />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-[#eee5d9] bg-white p-5">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-[#897d6d]">
                                Completed
                            </p>

                            <h3 className="mt-2 text-3xl font-bold text-green-600">
                                {completedTasks}
                            </h3>
                        </div>

                        <div className="rounded-xl bg-green-50 p-3 text-green-600">
                            <CheckCircle2 size={23} />
                        </div>
                    </div>
                </div>

            </div>

            {/* FILTERS */}

            <div className="rounded-2xl border border-[#eee5d9] bg-white p-4">

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

                    <div className="relative">
                        <Search
                            size={17}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#968a7a]"
                        />

                        <input
                            type="text"
                            placeholder="Search tasks..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full rounded-xl border border-[#e8dfd3] bg-[#fdfcfb] py-2.5 pl-10 pr-3 text-sm text-[#29251f] outline-none transition focus:border-[#8a7359]"
                        />
                    </div>

                    <select
                        value={employeeFilter}
                        onChange={(e) => setEmployeeFilter(e.target.value)}
                        className="rounded-xl border border-[#e8dfd3] bg-[#fdfcfb] px-3 py-2.5 text-sm text-[#514637] outline-none focus:border-[#8a7359]"
                    >
                        <option value="All">All Employees</option>

                        {employees.map((employee) => (
                            <option
                                key={employee.id}
                                value={employee.user_id}
                            >
                                {employee.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                        className="rounded-xl border border-[#e8dfd3] bg-[#fdfcfb] px-3 py-2.5 text-sm text-[#514637] outline-none focus:border-[#8a7359]"
                    >
                        <option value="All">All Priorities</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-xl border border-[#e8dfd3] bg-[#fdfcfb] px-3 py-2.5 text-sm text-[#514637] outline-none focus:border-[#8a7359]"
                    >
                        <option value="All">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                    </select>

                </div>

            </div>

            {/* TASK TABLE */}

            <div className="overflow-hidden rounded-2xl border border-[#eee5d9] bg-white">

                <div className="flex items-center justify-between border-b border-[#eee5d9] px-5 py-4">

                    <div>
                        <h3 className="font-bold text-[#29251f]">
                            All Assigned Tasks
                        </h3>

                        <p className="mt-1 text-xs text-[#897d6d]">
                            Showing {filteredTasks.length} of {tasks.length} tasks
                        </p>
                    </div>

                </div>

                {filteredTasks.length === 0 ? (

                    <div className="flex flex-col items-center justify-center px-5 py-16 text-center">

                        <div className="mb-3 rounded-2xl bg-[#f3eee7] p-4 text-[#75634f]">
                            <ClipboardList size={30} />
                        </div>

                        <h3 className="font-semibold text-[#29251f]">
                            No tasks found
                        </h3>

                        <p className="mt-1 text-sm text-[#897d6d]">
                            Assign a task or change your filters.
                        </p>

                    </div>

                ) : (

                    <div className="overflow-x-auto">

                        <table className="w-full min-w-[850px] text-left">

                            <thead className="bg-[#faf8f5]">

                                <tr className="text-xs uppercase tracking-wide text-[#897d6d]">

                                    <th className="px-5 py-4 font-semibold">
                                        Task
                                    </th>

                                    <th className="px-5 py-4 font-semibold">
                                        Employee
                                    </th>

                                    <th className="px-5 py-4 font-semibold">
                                        Due Date
                                    </th>

                                    <th className="px-5 py-4 font-semibold">
                                        Priority
                                    </th>

                                    <th className="px-5 py-4 font-semibold">
                                        Status
                                    </th>

                                    <th className="px-5 py-4 font-semibold">
                                        Created By
                                    </th>

                                    <th className="px-5 py-4 text-right font-semibold">
                                        Actions
                                    </th>

                                </tr>

                            </thead>

                            <tbody className="divide-y divide-[#f0eae1]">

                                {filteredTasks.map((task) => (

                                    <tr
                                        key={task.id}
                                        className="transition hover:bg-[#fdfcfb]"
                                    >

                                        <td className="px-5 py-4">

                                            <p className="font-semibold text-[#29251f]">
                                                {task.title}
                                            </p>

                                            <p className="mt-1 max-w-[230px] truncate text-xs text-[#897d6d]">
                                                {task.description || "No description"}
                                            </p>

                                        </td>

                                        <td className="px-5 py-4">

                                            <div className="flex items-center gap-2">

                                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3eee7] text-[#75634f]">
                                                    <UserRound size={15} />
                                                </div>

                                                <span className="text-sm font-medium text-[#514637]">
                                                    {task.employee}
                                                </span>

                                            </div>

                                        </td>

                                        <td className="px-5 py-4">

                                            <div className="flex items-center gap-2 text-sm text-[#75634f]">
                                                <CalendarDays size={15} />
                                                {formatDate(task.dueDate)}
                                            </div>

                                        </td>

                                        <td className="px-5 py-4">

                                            <span
                                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getPriorityStyle(task.priority)}`}
                                            >
                                                {task.priority}
                                            </span>

                                        </td>

                                        <td className="px-5 py-4">

                                            <span
                                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getStatusStyle(task.status)}`}
                                            >
                                                {task.status}
                                            </span>

                                        </td>

                                        <td className="px-5 py-4">

                                            <span className="text-sm text-[#75634f]">
                                                {task.created_by_name}
                                            </span>

                                        </td>

                                        <td className="px-5 py-4">

                                            <div className="flex justify-end gap-2">

                                                <button
                                                    onClick={() => openEditModal(task)}
                                                    title="Edit Task"
                                                    className="rounded-lg border border-[#e8dfd3] p-2 text-[#75634f] transition hover:bg-[#f3eee7]"
                                                >
                                                    <Pencil size={15} />
                                                </button>

                                                <button
                                                    onClick={() => handleDelete(task.id)}
                                                    title="Delete Task"
                                                    className="rounded-lg border border-red-100 p-2 text-red-600 transition hover:bg-red-50"
                                                >
                                                    <Trash2 size={15} />
                                                </button>

                                            </div>

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

            </div>

            {/* CREATE / EDIT MODAL */}

            {showModal && (

                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">

                    <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl">

                        {/* MODAL HEADER */}

                        <div className="flex items-center justify-between border-b border-[#eee5d9] px-6 py-5">

                            <div>
                                <h2 className="text-lg font-bold text-[#29251f]">
                                    {editing ? "Edit Task" : "Assign New Task"}
                                </h2>

                                <p className="mt-1 text-xs text-[#897d6d]">
                                    {editing
                                        ? "Update task details and assignment."
                                        : "Create a task and assign it to an employee."}
                                </p>
                            </div>

                            <button
                                onClick={closeModal}
                                disabled={saving}
                                className="rounded-lg p-2 text-[#897d6d] transition hover:bg-[#f3eee7]"
                            >
                                <X size={20} />
                            </button>

                        </div>

                        {/* FORM */}

                        <form
                            onSubmit={handleSubmit}
                            className="space-y-4 p-6"
                        >

                            {error && (
                                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                    {error}
                                </div>
                            )}

                            {/* TITLE */}

                            <div>
                                <label className="mb-2 block text-sm font-semibold text-[#514637]">
                                    Task Title *
                                </label>

                                <input
                                    type="text"
                                    value={form.title}
                                    onChange={(e) =>
                                        updateForm("title", e.target.value)
                                    }
                                    maxLength={255}
                                    placeholder="Enter task title"
                                    required
                                    className="w-full rounded-xl border border-[#e8dfd3] px-4 py-3 text-sm text-[#29251f] outline-none focus:border-[#8a7359]"
                                />
                            </div>

                            {/* DESCRIPTION */}

                            <div>
                                <label className="mb-2 block text-sm font-semibold text-[#514637]">
                                    Description
                                </label>

                                <textarea
                                    value={form.description}
                                    onChange={(e) =>
                                        updateForm("description", e.target.value)
                                    }
                                    maxLength={1000}
                                    rows={3}
                                    placeholder="Enter task description"
                                    className="w-full resize-none rounded-xl border border-[#e8dfd3] px-4 py-3 text-sm text-[#29251f] outline-none focus:border-[#8a7359]"
                                />
                            </div>

                            {/* EMPLOYEE */}

                            <div>
                                <label className="mb-2 block text-sm font-semibold text-[#514637]">
                                    Assign Employee *
                                </label>

                                <select
                                    value={form.user_id}
                                    onChange={(e) =>
                                        updateForm("user_id", e.target.value)
                                    }
                                    required
                                    className="w-full rounded-xl border border-[#e8dfd3] bg-white px-4 py-3 text-sm text-[#29251f] outline-none focus:border-[#8a7359]"
                                >
                                    <option value="">
                                        Select Employee
                                    </option>

                                    {employees.map((employee) => (
                                        <option
                                            key={employee.id}
                                            value={employee.user_id}
                                        >
                                            {employee.name}
                                        </option>
                                    ))}
                                </select>

                                {employees.length === 0 && (
                                    <p className="mt-2 text-xs text-red-600">
                                        No active employees available.
                                    </p>
                                )}
                            </div>

                            {/* DUE DATE */}

                            <div>
                                <label className="mb-2 block text-sm font-semibold text-[#514637]">
                                    Due Date *
                                </label>

                                <input
                                    type="datetime-local"
                                    value={form.due_date}
                                    onChange={(e) =>
                                        updateForm("due_date", e.target.value)
                                    }
                                    required
                                    className="w-full rounded-xl border border-[#e8dfd3] px-4 py-3 text-sm text-[#29251f] outline-none focus:border-[#8a7359]"
                                />
                            </div>

                            {/* PRIORITY AND STATUS */}

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-[#514637]">
                                        Priority
                                    </label>

                                    <select
                                        value={form.priority}
                                        onChange={(e) =>
                                            updateForm("priority", e.target.value)
                                        }
                                        className="w-full rounded-xl border border-[#e8dfd3] bg-white px-4 py-3 text-sm text-[#29251f] outline-none focus:border-[#8a7359]"
                                    >
                                        <option value="Low">Low</option>
                                        <option value="Medium">Medium</option>
                                        <option value="High">High</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-2 block text-sm font-semibold text-[#514637]">
                                        Status
                                    </label>

                                    <select
                                        value={form.status}
                                        onChange={(e) =>
                                            updateForm("status", e.target.value)
                                        }
                                        className="w-full rounded-xl border border-[#e8dfd3] bg-white px-4 py-3 text-sm text-[#29251f] outline-none focus:border-[#8a7359]"
                                    >
                                        <option value="Pending">Pending</option>
                                        <option value="In Progress">In Progress</option>
                                        <option value="Completed">Completed</option>
                                    </select>
                                </div>

                            </div>

                            {/* BUTTONS */}

                            <div className="flex flex-col-reverse gap-3 border-t border-[#eee5d9] pt-5 sm:flex-row sm:justify-end">

                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={saving}
                                    className="rounded-xl border border-[#e8dfd3] px-5 py-3 text-sm font-semibold text-[#514637] transition hover:bg-[#f8f5f0]"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving || employees.length === 0}
                                    className="flex items-center justify-center gap-2 rounded-xl bg-[#29251f] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#443a2f] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {saving ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <Plus size={16} />
                                            {editing ? "Update Task" : "Assign Task"}
                                        </>
                                    )}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>

            )}

        </div>
    );
}