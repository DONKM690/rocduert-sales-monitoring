"use client";

import DashboardLayout from "@/components/layout/DashboardLayout";

import {
    useState,
    useMemo,
    useEffect,
    useCallback,
    type FormEvent,
} from "react";

import { account } from "@/lib/appwrite";

import {
    Search,
    Filter,
    TrendingUp,
    IndianRupee,
    BriefcaseBusiness,
    Trophy,
    X,
    Pencil,
    Eye,
    UserRound,
    CalendarDays,
    Building2,
    ChevronDown,
    RefreshCw,
    Archive,
    RotateCcw,
} from "lucide-react";

/* ==============================
   TYPES
============================== */

type DealStage =
    | "New Lead"
    | "Contacted"
    | "Qualified"
    | "Proposal"
    | "Negotiation"
    | "Won"
    | "Lost";

type ViewMode = "active" | "archived";

type Deal = {
    id: string;
    title: string;
    client: string;
    clientEmail: string;
    clientPhone: string;
    employee: string;
    amount: number;
    stage: DealStage;
    status: string;
    priority: string;
    expectedClose: string;
    createdAt: string;
    description: string;
    isArchived: boolean;
    archivedAt: string;
};

type ApiDeal = {
    id?: string;
    title?: string;
    client?: string;
    clientEmail?: string;
    clientPhone?: string;
    employeeName?: string;
    value?: number;
    stage?: DealStage;
    status?: string;
    priority?: string;
    expectedClose?: string;
    createdAt?: string;
    description?: string;
    isArchived?: boolean;
    archivedAt?: string;
};

const stages: DealStage[] = [
    "New Lead",
    "Contacted",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
];

/* ==============================
   HELPERS
============================== */

function formatCurrency(amount: number) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(amount);
}

function formatDate(date: string) {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return date;
    }

    return parsedDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function getDateInputValue(date: string) {
    if (!date) return "";

    return date.split("T")[0];
}

function getStageStyle(stage: DealStage) {
    const styles: Record<DealStage, string> = {
        "New Lead": "bg-blue-50 text-blue-700 border-blue-100",
        Contacted: "bg-cyan-50 text-cyan-700 border-cyan-100",
        Qualified: "bg-violet-50 text-violet-700 border-violet-100",
        Proposal: "bg-amber-50 text-amber-700 border-amber-100",
        Negotiation: "bg-orange-50 text-orange-700 border-orange-100",
        Won: "bg-emerald-50 text-emerald-700 border-emerald-100",
        Lost: "bg-rose-50 text-rose-700 border-rose-100",
    };

    return styles[stage] || "bg-slate-50 text-slate-600 border-slate-100";
}

/* ==============================
   MAIN PAGE
============================== */

export default function SalesPipelinePage() {
    const [deals, setDeals] = useState<Deal[]>([]);

    const [search, setSearch] = useState("");
    const [stageFilter, setStageFilter] = useState("All");

    const [viewMode, setViewMode] = useState<ViewMode>("active");

    const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);

    const [detailsOpen, setDetailsOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [processingArchive, setProcessingArchive] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [form, setForm] = useState({
        title: "",
        amount: "",
        stage: "New Lead" as DealStage,
        priority: "Medium",
        status: "Active",
        expectedClose: "",
        description: "",
    });

    /* ==============================
       AUTHENTICATION
    ============================== */

    async function getAuthHeaders() {
        const jwtResponse = await account.createJWT();

        return {
            "Content-Type": "application/json",
            Authorization: `Bearer ${jwtResponse.jwt}`,
        };
    }

    /* ==============================
       FETCH ADMIN DEALS
    ============================== */

    const fetchDeals = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const headers = await getAuthHeaders();

            const endpoint =
                viewMode === "archived"
                    ? "/api/admin/sales?archived=true"
                    : "/api/admin/sales";

            const response = await fetch(endpoint, {
                method: "GET",
                headers,
                cache: "no-store",
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Failed to load sales deals."
                );
            }

            const apiDeals: ApiDeal[] = result.sales || [];

            const mappedDeals: Deal[] = apiDeals.map((deal) => ({
                id: String(deal.id || ""),
                title: deal.title || "Untitled Deal",
                client: deal.client || "Unknown Client",
                clientEmail: deal.clientEmail || "",
                clientPhone: deal.clientPhone || "",
                employee: deal.employeeName || "Unknown Employee",
                amount: Number(deal.value || 0),
                stage: deal.stage || "New Lead",
                status: deal.status || "Active",
                priority: deal.priority || "Medium",
                expectedClose: deal.expectedClose || "",
                createdAt: deal.createdAt || "",
                description: deal.description || "",
                isArchived: Boolean(deal.isArchived),
                archivedAt: deal.archivedAt || "",
            }));

            setDeals(mappedDeals);

            setSelectedDeal((previous) => {
                if (!previous) return null;

                return mappedDeals.find(
                    (deal) => deal.id === previous.id
                ) || null;
            });

        } catch (err) {
            console.error("Fetch admin deals error:", err);

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load sales deals."
            );
        } finally {
            setLoading(false);
        }
    }, [viewMode]);

    /* ==============================
       FETCH EFFECT - LINT FIX
    ============================== */

    useEffect(() => {
        const timer = window.setTimeout(() => {
            void fetchDeals();
        }, 0);

        return () => window.clearTimeout(timer);
    }, [fetchDeals]);

    /* ==============================
       FILTER DEALS
    ============================== */

    const filteredDeals = useMemo(() => {
        return deals.filter((deal) => {
            const searchText = search.toLowerCase();

            const matchesSearch =
                deal.title.toLowerCase().includes(searchText) ||
                deal.client.toLowerCase().includes(searchText) ||
                deal.clientEmail.toLowerCase().includes(searchText) ||
                deal.employee.toLowerCase().includes(searchText);

            const matchesStage =
                stageFilter === "All" ||
                deal.stage === stageFilter;

            return matchesSearch && matchesStage;
        });
    }, [deals, search, stageFilter]);

    /* ==============================
       SUMMARY
    ============================== */

    const totalValue = deals.reduce(
        (total, deal) => total + deal.amount,
        0
    );

    const wonDeals = deals.filter(
        (deal) => deal.stage === "Won"
    );

    const wonRevenue = wonDeals.reduce(
        (total, deal) => total + deal.amount,
        0
    );

    const activeDeals = deals.filter(
        (deal) => !["Won", "Lost"].includes(deal.stage)
    );

    const activeValue = activeDeals.reduce(
        (total, deal) => total + deal.amount,
        0
    );

    /* ==============================
       CHANGE VIEW
    ============================== */

    function changeView(mode: ViewMode) {
        if (mode === viewMode) return;

        setViewMode(mode);
        setSearch("");
        setStageFilter("All");
        setSelectedDeal(null);
        setDetailsOpen(false);
        setEditOpen(false);
        setError("");
        setSuccess("");
    }

    /* ==============================
       OPEN DETAILS
    ============================== */

    function openDetails(deal: Deal) {
        setSelectedDeal(deal);
        setDetailsOpen(true);
        setError("");
    }

    /* ==============================
       OPEN EDIT MODAL
    ============================== */

    function openEditModal(deal: Deal) {
        if (deal.isArchived) return;

        setSelectedDeal(deal);

        setForm({
            title: deal.title,
            amount: String(deal.amount),
            stage: deal.stage,
            priority: deal.priority,
            status: deal.status,
            expectedClose: getDateInputValue(deal.expectedClose),
            description: deal.description,
        });

        setError("");
        setSuccess("");

        setDetailsOpen(false);
        setEditOpen(true);
    }

    /* ==============================
       UPDATE DEAL
    ============================== */

    async function handleUpdateDeal(
        e: FormEvent<HTMLFormElement>
    ) {
        e.preventDefault();

        if (!selectedDeal || selectedDeal.isArchived) return;

        if (!form.title.trim() || !form.amount) {
            setError("Please fill in all required fields.");
            return;
        }

        const amount = Number(form.amount);

        if (!Number.isFinite(amount) || amount <= 0) {
            setError("Please enter a valid deal amount.");
            return;
        }

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const headers = await getAuthHeaders();

            const response = await fetch("/api/admin/sales", {
                method: "PATCH",
                headers,
                body: JSON.stringify({
                    saleId: selectedDeal.id,
                    title: form.title.trim(),
                    amount,
                    stage: form.stage,
                    priority: form.priority,
                    status: form.status,
                    expected_close_date: form.expectedClose
                        ? new Date(
                            `${form.expectedClose}T12:00:00`
                        ).toISOString()
                        : null,
                    description: form.description.trim(),
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Failed to update deal."
                );
            }

            setEditOpen(false);

            await fetchDeals();

            setSuccess("Deal updated successfully.");

        } catch (err) {
            console.error("Update deal error:", err);

            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to update deal."
            );
        } finally {
            setSaving(false);
        }
    }

    /* ==============================
       UPDATE DEAL STAGE
    ============================== */

    async function updateStage(
        id: string,
        newStage: DealStage
    ) {
        if (viewMode === "archived") return;

        const previousDeals = deals;

        setDeals((previous) =>
            previous.map((deal) =>
                deal.id === id
                    ? { ...deal, stage: newStage }
                    : deal
            )
        );

        try {
            const headers = await getAuthHeaders();

            const response = await fetch("/api/admin/sales", {
                method: "PATCH",
                headers,
                body: JSON.stringify({
                    saleId: id,
                    stage: newStage,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Failed to update stage."
                );
            }

            setSuccess("Deal stage updated successfully.");

            await fetchDeals();

        } catch (err) {
            console.error("Update stage error:", err);

            setDeals(previousDeals);

            setError(
                err instanceof Error
                    ? err.message
                    : "Failed to update deal stage."
            );
        }
    }

    /* ==============================
       ARCHIVE / RESTORE DEAL
    ============================== */

    async function handleArchiveAction(action: "archive" | "restore") {
        if (!selectedDeal) return;

        const isArchive = action === "archive";

        const confirmed = window.confirm(
            isArchive
                ? `Are you sure you want to archive "${selectedDeal.title}"?`
                : `Are you sure you want to restore "${selectedDeal.title}"?`
        );

        if (!confirmed) return;

        try {
            setProcessingArchive(true);
            setError("");
            setSuccess("");

            const headers = await getAuthHeaders();

            const response = await fetch("/api/admin/sales", {
                method: "PATCH",
                headers,
                body: JSON.stringify({
                    saleId: selectedDeal.id,
                    action,
                }),
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message ||
                    `Failed to ${action} deal.`
                );
            }

            setDetailsOpen(false);
            setSelectedDeal(null);

            await fetchDeals();

            setSuccess(
                isArchive
                    ? "Deal archived successfully."
                    : "Deal restored successfully."
            );

        } catch (err) {
            console.error(`${action} deal error:`, err);

            setError(
                err instanceof Error
                    ? err.message
                    : `Failed to ${action} deal.`
            );
        } finally {
            setProcessingArchive(false);
        }
    }

    /* ==============================
       PAGE UI
    ============================== */

    return (
        <DashboardLayout>
            <div className="space-y-7">

                {/* PAGE HEADER */}

                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                    <div>
                        <p className="text-sm font-semibold tracking-wide text-blue-600">
                            SALES MANAGEMENT
                        </p>

                        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                            Sales Pipeline
                        </h1>

                        <p className="mt-2 text-sm text-slate-500">
                            Monitor sales opportunities and track employee performance.
                        </p>
                    </div>

                    <button
                        onClick={fetchDeals}
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
                    >
                        <RefreshCw
                            size={16}
                            className={loading ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>

                </div>

                {/* ALERTS */}

                {error && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        <span>{error}</span>

                        <button onClick={() => setError("")}>
                            <X size={17} />
                        </button>
                    </div>
                )}

                {success && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                        <span>{success}</span>

                        <button onClick={() => setSuccess("")}>
                            <X size={17} />
                        </button>
                    </div>
                )}

                {/* SUMMARY CARDS */}

                <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                <BriefcaseBusiness size={21} />
                            </div>

                            <span className="text-xs font-medium text-blue-600">
                                {viewMode === "archived" ? "Archived" : "All Deals"}
                            </span>
                        </div>

                        <p className="mt-5 text-sm text-slate-500">
                            {viewMode === "archived" ? "Archived Deals" : "Total Deals"}
                        </p>

                        <h2 className="mt-1 text-2xl font-bold text-slate-800">
                            {loading ? "..." : deals.length}
                        </h2>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                <IndianRupee size={21} />
                            </div>

                            <span className="text-xs font-medium text-violet-600">
                                Pipeline
                            </span>
                        </div>

                        <p className="mt-5 text-sm text-slate-500">
                            Total Pipeline Value
                        </p>

                        <h2 className="mt-1 text-2xl font-bold text-slate-800">
                            {loading ? "..." : formatCurrency(totalValue)}
                        </h2>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <TrendingUp size={21} />
                            </div>

                            <span className="text-xs font-medium text-amber-600">
                                In Progress
                            </span>
                        </div>

                        <p className="mt-5 text-sm text-slate-500">
                            Active Deals
                        </p>

                        <h2 className="mt-1 text-2xl font-bold text-slate-800">
                            {loading ? "..." : activeDeals.length}
                        </h2>

                        <p className="mt-1 text-xs text-slate-400">
                            {loading ? "..." : formatCurrency(activeValue)} value
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <Trophy size={21} />
                            </div>

                            <span className="text-xs font-medium text-emerald-600">
                                Completed
                            </span>
                        </div>

                        <p className="mt-5 text-sm text-slate-500">
                            Won Revenue
                        </p>

                        <h2 className="mt-1 text-2xl font-bold text-slate-800">
                            {loading ? "..." : formatCurrency(wonRevenue)}
                        </h2>

                        <p className="mt-1 text-xs text-slate-400">
                            {loading ? "..." : wonDeals.length} deals won
                        </p>
                    </div>

                </section>

                {/* PIPELINE STAGES */}

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

                    <div className="mb-5">
                        <h2 className="text-base font-bold text-slate-800">
                            Deal Stages
                        </h2>

                        <p className="mt-1 text-xs text-slate-400">
                            Overview of opportunities in each stage
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">

                        {stages.map((stage) => {
                            const stageDeals = deals.filter(
                                (deal) => deal.stage === stage
                            );

                            const count = stageDeals.length;

                            const value = stageDeals.reduce(
                                (sum, deal) => sum + deal.amount,
                                0
                            );

                            return (
                                <button
                                    key={stage}
                                    onClick={() =>
                                        setStageFilter(
                                            stageFilter === stage
                                                ? "All"
                                                : stage
                                        )
                                    }
                                    className={`rounded-xl border p-3 text-left transition ${
                                        stageFilter === stage
                                            ? "border-blue-300 bg-blue-50 ring-2 ring-blue-100"
                                            : "border-slate-100 bg-slate-50 hover:border-slate-200 hover:bg-white"
                                    }`}
                                >
                                    <p className="text-xs font-semibold text-slate-600">
                                        {stage}
                                    </p>

                                    <p className="mt-2 text-xl font-bold text-slate-800">
                                        {loading ? "..." : count}
                                    </p>

                                    <p className="mt-1 truncate text-[10px] text-slate-400">
                                        {formatCurrency(value)}
                                    </p>
                                </button>
                            );
                        })}

                    </div>

                </section>

                {/* DEALS TABLE */}

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                    {/* TABS */}

                    <div className="flex flex-wrap gap-2 border-b border-slate-100 px-5 pt-5 sm:px-6">

                        <button
                            onClick={() => changeView("active")}
                            className={`inline-flex items-center gap-2 rounded-t-xl border-b-2 px-4 py-3 text-sm font-semibold transition ${
                                viewMode === "active"
                                    ? "border-blue-600 bg-blue-50/50 text-blue-700"
                                    : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                            }`}
                        >
                            <BriefcaseBusiness size={16} />
                            Active Pipeline
                        </button>

                        <button
                            onClick={() => changeView("archived")}
                            className={`inline-flex items-center gap-2 rounded-t-xl border-b-2 px-4 py-3 text-sm font-semibold transition ${
                                viewMode === "archived"
                                    ? "border-amber-600 bg-amber-50/50 text-amber-700"
                                    : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                            }`}
                        >
                            <Archive size={16} />
                            Archived Deals
                        </button>

                    </div>

                    <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">

                        <div>
                            <h2 className="text-base font-bold text-slate-800">
                                {viewMode === "archived" ? "Archived Deals" : "All Opportunities"}
                            </h2>

                            <p className="mt-1 text-xs text-slate-400">
                                {viewMode === "archived"
                                    ? "View and restore archived employee deals"
                                    : "Monitor and edit deals created by employees"}
                            </p>
                        </div>

                        {/* SEARCH AND FILTER */}

                        <div className="flex flex-col gap-3 sm:flex-row">

                            <div className="relative">
                                <Search
                                    size={16}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search deals..."
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 sm:w-60"
                                />
                            </div>

                            <div className="relative">
                                <Filter
                                    size={15}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <select
                                    value={stageFilter}
                                    onChange={(e) => setStageFilter(e.target.value)}
                                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-600 outline-none focus:border-blue-400 sm:w-44"
                                >
                                    <option value="All">All Stages</option>

                                    {stages.map((stage) => (
                                        <option key={stage} value={stage}>
                                            {stage}
                                        </option>
                                    ))}
                                </select>

                                <ChevronDown
                                    size={14}
                                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                                />
                            </div>

                        </div>

                    </div>

                    {/* TABLE */}

                    <div className="overflow-x-auto">

                        <table className="w-full min-w-[850px] text-left">

                            <thead className="bg-slate-50">
                                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">

                                    <th className="px-5 py-4">
                                        Deal / Client
                                    </th>

                                    <th className="px-5 py-4">
                                        Assigned Employee
                                    </th>

                                    <th className="px-5 py-4">
                                        Deal Value
                                    </th>

                                    <th className="px-5 py-4">
                                        Stage
                                    </th>

                                    <th className="px-5 py-4">
                                        Created
                                    </th>

                                    <th className="px-5 py-4 text-right">
                                        Actions
                                    </th>

                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">

                                {loading ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-6 py-16 text-center text-sm text-slate-400"
                                        >
                                            Loading sales deals...
                                        </td>
                                    </tr>
                                ) : (
                                    <>
                                        {filteredDeals.map((deal) => (
                                            <tr
                                                key={deal.id}
                                                className="transition hover:bg-slate-50"
                                            >

                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">

                                                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5f0e6] text-[#a56b45]">
                                                            <Building2 size={18} />
                                                        </div>

                                                        <div>
                                                            <p className="text-sm font-semibold text-slate-800">
                                                                {deal.title}
                                                            </p>

                                                            <p className="mt-1 text-xs text-slate-400">
                                                                {deal.client}
                                                            </p>
                                                        </div>

                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-2">

                                                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                                                            <UserRound size={15} />
                                                        </div>

                                                        <span className="text-sm text-slate-600">
                                                            {deal.employee}
                                                        </span>

                                                    </div>
                                                </td>

                                                <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                                                    {formatCurrency(deal.amount)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {viewMode === "active" ? (
                                                        <select
                                                            value={deal.stage}
                                                            onChange={(e) =>
                                                                updateStage(
                                                                    deal.id,
                                                                    e.target.value as DealStage
                                                                )
                                                            }
                                                            className={`rounded-full border px-3 py-1.5 text-xs font-semibold outline-none ${getStageStyle(
                                                                deal.stage
                                                            )}`}
                                                        >
                                                            {stages.map((stage) => (
                                                                <option
                                                                    key={stage}
                                                                    value={stage}
                                                                >
                                                                    {stage}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    ) : (
                                                        <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${getStageStyle(deal.stage)}`}>
                                                            {deal.stage}
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-2 text-xs text-slate-400">
                                                        <CalendarDays size={14} />
                                                        {formatDate(deal.createdAt)}
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4 text-right">
                                                    <button
                                                        onClick={() => openDetails(deal)}
                                                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                                                    >
                                                        <Eye size={15} />
                                                        View
                                                    </button>
                                                </td>

                                            </tr>
                                        ))}

                                        {filteredDeals.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={6}
                                                    className="px-6 py-16 text-center"
                                                >
                                                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                                                        {viewMode === "archived" ? (
                                                            <Archive size={20} />
                                                        ) : (
                                                            <Search size={20} />
                                                        )}
                                                    </div>

                                                    <p className="mt-3 text-sm font-semibold text-slate-700">
                                                        {viewMode === "archived"
                                                            ? "No archived deals"
                                                            : "No deals found"}
                                                    </p>

                                                    <p className="mt-1 text-xs text-slate-400">
                                                        {viewMode === "archived"
                                                            ? "Archived deals will appear here."
                                                            : "Try changing your search or filter."}
                                                    </p>
                                                </td>
                                            </tr>
                                        )}
                                    </>
                                )}

                            </tbody>

                        </table>

                    </div>

                    {/* FOOTER */}

                    <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">

                        <p className="text-xs text-slate-400">
                            Showing {filteredDeals.length} of {deals.length} deals
                        </p>

                        <button
                            onClick={() => {
                                setSearch("");
                                setStageFilter("All");
                            }}
                            className="text-left text-xs font-semibold text-blue-600 hover:text-blue-700"
                        >
                            Clear filters
                        </button>

                    </div>

                </section>

            </div>

            {/* ==============================
                DEAL DETAILS MODAL
            ============================== */}

            {detailsOpen && selectedDeal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">

                    <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">

                        <div className="flex items-center justify-between border-b border-slate-100 p-5 sm:p-6">

                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    Deal Details
                                </h2>

                                <p className="mt-1 text-xs text-slate-400">
                                    View complete opportunity information
                                </p>
                            </div>

                            <button
                                onClick={() => setDetailsOpen(false)}
                                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={18} />
                            </button>

                        </div>

                        <div className="space-y-5 p-5 sm:p-6">

                            <div>
                                <p className="text-xs font-medium text-slate-400">
                                    Deal Title
                                </p>

                                <p className="mt-1 text-base font-bold text-slate-800">
                                    {selectedDeal.title}
                                </p>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Client
                                    </p>

                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {selectedDeal.client}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Assigned Employee
                                    </p>

                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {selectedDeal.employee}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Deal Value
                                    </p>

                                    <p className="mt-1 text-sm font-bold text-slate-800">
                                        {formatCurrency(selectedDeal.amount)}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Stage
                                    </p>

                                    <span className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${getStageStyle(selectedDeal.stage)}`}>
                                        {selectedDeal.stage}
                                    </span>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Priority
                                    </p>

                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {selectedDeal.priority}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Status
                                    </p>

                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {selectedDeal.status}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Created Date
                                    </p>

                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {formatDate(selectedDeal.createdAt)}
                                    </p>
                                </div>

                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs text-slate-400">
                                        Expected Close
                                    </p>

                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {formatDate(selectedDeal.expectedClose)}
                                    </p>
                                </div>

                                {selectedDeal.isArchived && (
                                    <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 sm:col-span-2">
                                        <p className="text-xs font-medium text-amber-700">
                                            Archived Date
                                        </p>

                                        <p className="mt-1 text-sm font-semibold text-amber-800">
                                            {formatDate(selectedDeal.archivedAt)}
                                        </p>
                                    </div>
                                )}

                            </div>

                            {(selectedDeal.clientEmail || selectedDeal.clientPhone) && (
                                <div className="rounded-xl border border-slate-100 p-4">
                                    <h3 className="text-sm font-bold text-slate-800">
                                        Client Contact
                                    </h3>

                                    {selectedDeal.clientEmail && (
                                        <p className="mt-2 text-sm text-slate-500">
                                            Email: {selectedDeal.clientEmail}
                                        </p>
                                    )}

                                    {selectedDeal.clientPhone && (
                                        <p className="mt-1 text-sm text-slate-500">
                                            Phone: {selectedDeal.clientPhone}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div>
                                <p className="text-xs font-medium text-slate-400">
                                    Description
                                </p>

                                <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                                    {selectedDeal.description || "No description available."}
                                </p>
                            </div>

                            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-between">

                                <div>
                                    {viewMode === "active" ? (
                                        <button
                                            onClick={() => handleArchiveAction("archive")}
                                            disabled={processingArchive}
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 px-5 py-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 sm:w-auto"
                                        >
                                            <Archive size={16} />
                                            {processingArchive ? "Processing..." : "Archive Deal"}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => handleArchiveAction("restore")}
                                            disabled={processingArchive}
                                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 px-5 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50 sm:w-auto"
                                        >
                                            <RotateCcw size={16} />
                                            {processingArchive ? "Processing..." : "Restore Deal"}
                                        </button>
                                    )}
                                </div>

                                <div className="flex flex-col gap-3 sm:flex-row">

                                    <button
                                        onClick={() => setDetailsOpen(false)}
                                        className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                                    >
                                        Close
                                    </button>

                                    {viewMode === "active" && (
                                        <button
                                            onClick={() => openEditModal(selectedDeal)}
                                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a56b45] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8f5938]"
                                        >
                                            <Pencil size={16} />
                                            Edit Deal
                                        </button>
                                    )}

                                </div>

                            </div>

                        </div>

                    </div>

                </div>
            )}

            {/* ==============================
                EDIT DEAL MODAL
            ============================== */}

            {editOpen && selectedDeal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">

                    <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">

                        <div className="flex items-center justify-between border-b border-slate-100 p-5 sm:p-6">

                            <div>
                                <h2 className="text-lg font-bold text-slate-800">
                                    Edit Deal
                                </h2>

                                <p className="mt-1 text-xs text-slate-400">
                                    Update opportunity information
                                </p>
                            </div>

                            <button
                                onClick={() => setEditOpen(false)}
                                disabled={saving}
                                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={18} />
                            </button>

                        </div>

                        <form
                            onSubmit={handleUpdateDeal}
                            className="space-y-5 p-5 sm:p-6"
                        >

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Deal Title *
                                </label>

                                <input
                                    required
                                    value={form.title}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            title: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-400"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Deal Value (₹) *
                                </label>

                                <input
                                    required
                                    type="number"
                                    min="1"
                                    value={form.amount}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            amount: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-400"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Deal Stage
                                </label>

                                <select
                                    value={form.stage}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            stage: e.target.value as DealStage,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-400"
                                >
                                    {stages.map((stage) => (
                                        <option key={stage} value={stage}>
                                            {stage}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Priority
                                </label>

                                <select
                                    value={form.priority}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            priority: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-400"
                                >
                                    <option value="Low">Low</option>
                                    <option value="Medium">Medium</option>
                                    <option value="High">High</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Status
                                </label>

                                <select
                                    value={form.status}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            status: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-400"
                                >
                                    <option value="Active">Active</option>
                                    <option value="Completed">Completed</option>
                                    <option value="On Hold">On Hold</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Expected Close Date
                                </label>

                                <input
                                    type="date"
                                    value={form.expectedClose}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            expectedClose: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-400"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium text-slate-700">
                                    Description
                                </label>

                                <textarea
                                    rows={4}
                                    value={form.description}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            description: e.target.value,
                                        })
                                    }
                                    placeholder="Enter deal description..."
                                    className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-blue-400"
                                />
                            </div>

                            {error && (
                                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600">
                                    {error}
                                </p>
                            )}

                            <div className="flex flex-col-reverse gap-3 pt-3 sm:flex-row sm:justify-end">

                                <button
                                    type="button"
                                    onClick={() => setEditOpen(false)}
                                    disabled={saving}
                                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-xl bg-[#a56b45] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8f5938] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {saving ? "Saving..." : "Save Changes"}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>
            )}

        </DashboardLayout>
    );
}