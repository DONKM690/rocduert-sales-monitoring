"use client";

import { useEffect, useMemo, useState } from "react";
import EmployeeDashboardLayout from "@/components/layout/EmployeeDashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Search,
  Download,
  BriefcaseBusiness,
  IndianRupee,
  Trophy,
  XCircle,
  Eye,
  X,
  Building2,
  UserRound,
  CalendarDays,
  MapPin,
  GripVertical,
  Filter,
  RefreshCw,
  Loader2,
  AlertCircle,
  Plus,
  Pencil,
  CheckCircle,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type DealStage =
  | "New Lead"
  | "Contacted"
  | "Qualified"
  | "Proposal"
  | "Negotiation"
  | "Won"
  | "Lost";

type Deal = {
  id: string;
  clientId: string;
  title: string;
  client: string;
  contact: string;
  value: number;
  stage: DealStage;
  probability: number;
  expectedClose: string;
  location: string;
  description: string;
  productService?: string;
};

type Client = {
  id: string;
  name: string;
  company?: string;
  contact?: string;
};

type ApiRow = Record<string, unknown>;

type ApiResponse = {
  success?: boolean;
  message?: string;
  sales?: unknown[];
  clients?: unknown[];
  sale?: ApiRow;
};

function isRecord(value: unknown): value is ApiRow {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(
  value: unknown,
  fallback = ""
): string {
  return typeof value === "string" ? value : fallback;
}

function getNumber(
  value: unknown,
  fallback = 0
): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  return error instanceof Error ? error.message : fallback;
}

const stages: {
  name: DealStage;
  color: string;
  light: string;
}[] = [
  {
    name: "New Lead",
    color: "bg-cyan-500",
    light: "bg-cyan-50 text-cyan-700",
  },
  {
    name: "Contacted",
    color: "bg-slate-400",
    light: "bg-slate-100 text-slate-700",
  },
  {
    name: "Qualified",
    color: "bg-blue-500",
    light: "bg-blue-50 text-blue-700",
  },
  {
    name: "Proposal",
    color: "bg-purple-500",
    light: "bg-purple-50 text-purple-700",
  },
  {
    name: "Negotiation",
    color: "bg-orange-500",
    light: "bg-orange-50 text-orange-700",
  },
  {
    name: "Won",
    color: "bg-emerald-500",
    light: "bg-emerald-50 text-emerald-700",
  },
  {
    name: "Lost",
    color: "bg-red-400",
    light: "bg-red-50 text-red-700",
  },
];

const probabilityMap: Record<DealStage, number> = {
  "New Lead": 10,
  Contacted: 20,
  Qualified: 40,
  Proposal: 60,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

function isDealStage(value: unknown): value is DealStage {
  return stages.some((stage) => stage.name === value);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(date: string) {
  if (!date) return "Not scheduled";

  const parsedDate = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not scheduled";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStageStyle(stage: DealStage) {
  return stages.find((item) => item.name === stage)?.light ?? "";
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-[#939BAB]">{title}</p>
          <h3 className="mt-2 text-2xl font-bold text-[#202C40]">
            {value}
          </h3>
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-3 text-xs text-[#939BAB]">{subtitle}</p>
    </div>
  );
}

function DetailItem({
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
      <div className="rounded-lg bg-[#F7F5EF] p-2 text-[#5478C8]">
        <Icon size={17} />
      </div>

      <div className="min-w-0">
        <p className="text-xs text-[#939BAB]">{label}</p>
        <p className="mt-1 break-words text-sm font-semibold text-[#202C40]">
          {value}
        </p>
      </div>
    </div>
  );
}

const initialForm = {
  clientId: "",
  title: "",
  productService: "",
  amount: "",
  expectedClose: "",
  stage: "New Lead" as DealStage,
  description: "",
};

// ==========================================
// MAIN PAGE
// ==========================================

export default function EmployeeDealsPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("All Stages");
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stageError, setStageError] = useState("");
  const [updatingDealId, setUpdatingDealId] = useState<string | null>(null);

  // ADD DEAL STATES

  const [showAddModal, setShowAddModal] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [savingDeal, setSavingDeal] = useState(false);
  const [addDealError, setAddDealError] = useState("");
  const [form, setForm] = useState(initialForm);

  // EDIT DEAL STATES

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingDealId, setEditingDealId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState(initialForm);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editDealError, setEditDealError] = useState("");
  const [editDealSuccess, setEditDealSuccess] = useState("");

  // ==========================================
  // FETCH EMPLOYEE SALES
  // ==========================================

  const fetchDeals = async () => {
    try {
      setLoading(true);
      setError("");

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/employee/sales", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        cache: "no-store",
      });

      const responseData: unknown = await response.json();

      if (!isRecord(responseData)) {
        throw new Error("Invalid server response.");
      }

      const data = responseData as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load sales.");
      }

      const mappedDeals: Deal[] = (data.sales || [])
        .filter(isRecord)
        .map((sale) => {
          const stage = isDealStage(sale.stage)
            ? sale.stage
            : "New Lead";

          return {
            id: String(sale.id || sale.$id || ""),
            clientId: getString(sale.client_id),
            title: getString(sale.title, "Untitled Deal"),
            client: getString(sale.client, "Unknown Client"),
            contact: getString(sale.contact, "Not available"),
            value: getNumber(sale.value ?? sale.amount),
            stage,
            probability: getNumber(
              sale.probability,
              probabilityMap[stage]
            ),
            expectedClose: getString(
              sale.expectedClose || sale.expected_close_date
            ),
            location: getString(sale.location, "Not available"),
            description: getString(sale.description),
            productService: getString(
              sale.productService || sale.product_service
            ),
          };
        });

      setDeals(mappedDeals);
    } catch (err: unknown) {
      console.error("Employee Sales Fetch Error:", err);

      setError(
        getErrorMessage(
          err,
          "Unable to load your sales. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchDeals();
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // ==========================================
  // FETCH EMPLOYEE CLIENTS
  // ==========================================

  const fetchClients = async (): Promise<Client[]> => {
    try {
      setClientsLoading(true);

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/clients", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        cache: "no-store",
      });

      const responseData: unknown = await response.json();

      if (!isRecord(responseData)) {
        throw new Error("Invalid server response.");
      }

      const data = responseData as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load your clients.");
      }

      const mappedClients: Client[] = (data.clients || [])
        .filter(isRecord)
        .map((client) => ({
          id: String(client.id || client.$id || ""),
          name: getString(
            client.name || client.client_name,
            "Unnamed Client"
          ),
          company: getString(client.company),
          contact: getString(
            client.contact_person || client.email || client.phone
          ),
        }));

      setClients(mappedClients);

      return mappedClients;
    } catch (err: unknown) {
      console.error("Employee Clients Fetch Error:", err);

      throw new Error(
        getErrorMessage(err, "Unable to load clients.")
      );
    } finally {
      setClientsLoading(false);
    }
  };

  // ==========================================
  // OPEN ADD DEAL MODAL
  // ==========================================

  const openAddDealModal = () => {
    setForm(initialForm);
    setAddDealError("");
    setShowAddModal(true);

    void fetchClients().catch((err: unknown) => {
      setAddDealError(
        getErrorMessage(err, "Unable to load clients.")
      );
    });
  };

  // ==========================================
  // CREATE NEW DEAL
  // ==========================================

  const handleAddDeal = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setAddDealError("");

    if (!form.clientId) {
      setAddDealError("Please select a client.");
      return;
    }

    if (!form.title.trim()) {
      setAddDealError("Please enter a deal name.");
      return;
    }

    if (!form.productService.trim()) {
      setAddDealError("Please enter the product or service.");
      return;
    }

    const amount = Number(form.amount);

    if (!form.amount || !Number.isFinite(amount) || amount <= 0) {
      setAddDealError("Please enter a valid deal value greater than zero.");
      return;
    }

    try {
      setSavingDeal(true);

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/employee/sales", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({
          clientId: form.clientId,
          title: form.title.trim(),
          productService: form.productService.trim(),
          amount,
          stage: form.stage,
          expectedClose: form.expectedClose,
          description: form.description.trim(),
          priority: "Medium",
        }),
      });

      const responseData: unknown = await response.json();

      if (!isRecord(responseData)) {
        throw new Error("Invalid server response.");
      }

      const data = responseData as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to create deal.");
      }

      setShowAddModal(false);
      setForm(initialForm);
      setAddDealError("");

      await fetchDeals();
    } catch (err: unknown) {
      console.error("Create Deal Error:", err);

      setAddDealError(
        getErrorMessage(err, "Failed to create deal.")
      );
    } finally {
      setSavingDeal(false);
    }
  };

  // ==========================================
  // OPEN EDIT DEAL MODAL
  // ==========================================

  const openEditDealModal = async (deal: Deal) => {
    setEditDealError("");
    setEditDealSuccess("");
    setEditingDealId(deal.id);

    setEditForm({
      clientId: deal.clientId,
      title: deal.title,
      productService: deal.productService || "",
      amount: String(deal.value),
      expectedClose: deal.expectedClose
        ? deal.expectedClose.split("T")[0]
        : "",
      stage: deal.stage,
      description: deal.description || "",
    });

    setSelectedDeal(null);
    setShowEditModal(true);

    try {
      await fetchClients();
    } catch (err: unknown) {
      setEditDealError(
        getErrorMessage(err, "Unable to load clients.")
      );
    }
  };

  // ==========================================
  // UPDATE EMPLOYEE DEAL
  // ==========================================

  const handleEditDeal = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setEditDealError("");
    setEditDealSuccess("");

    if (!editingDealId) {
      setEditDealError("Deal ID is missing.");
      return;
    }

    if (!editForm.clientId) {
      setEditDealError("Please select a client.");
      return;
    }

    if (!editForm.title.trim()) {
      setEditDealError("Please enter a deal name.");
      return;
    }

    if (!editForm.productService.trim()) {
      setEditDealError("Please enter the product or service.");
      return;
    }

    const amount = Number(editForm.amount);

    if (!editForm.amount || !Number.isFinite(amount) || amount <= 0) {
      setEditDealError("Please enter a valid deal value greater than zero.");
      return;
    }

    try {
      setSavingEdit(true);

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/employee/sales", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({
          saleId: editingDealId,
          clientId: editForm.clientId,
          title: editForm.title.trim(),
          productService: editForm.productService.trim(),
          amount,
          stage: editForm.stage,
          expectedClose: editForm.expectedClose,
          description: editForm.description.trim(),
        }),
      });

      const responseData: unknown = await response.json();

      if (!isRecord(responseData)) {
        throw new Error("Invalid server response.");
      }

      const data = responseData as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update deal.");
      }

      setShowEditModal(false);
      setEditingDealId(null);
      setEditForm(initialForm);
      setEditDealError("");

      await fetchDeals();

      setEditDealSuccess("Deal updated successfully!");

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err: unknown) {
      console.error("Edit Deal Error:", err);

      setEditDealError(
        getErrorMessage(err, "Failed to update deal.")
      );
    } finally {
      setSavingEdit(false);
    }
  };

  // ==========================================
  // UPDATE DEAL STAGE
  // ==========================================

  const updateDealStage = async (
    dealId: string,
    newStage: DealStage
  ) => {
    const existingDeal = deals.find((deal) => deal.id === dealId);

    if (!existingDeal || existingDeal.stage === newStage) {
      setDraggedDealId(null);
      return;
    }

    if (updatingDealId !== null) {
      setDraggedDealId(null);
      return;
    }

    try {
      setUpdatingDealId(dealId);
      setStageError("");
      setDraggedDealId(null);

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/employee/sales", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({
          saleId: dealId,
          stage: newStage,
        }),
      });

      const responseData: unknown = await response.json();

      if (!isRecord(responseData)) {
        throw new Error("Invalid server response.");
      }

      const data = responseData as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update deal stage.");
      }

      const savedStage = data.sale?.stage;

      if (!isDealStage(savedStage)) {
        throw new Error("Server returned an invalid deal stage.");
      }

      const savedProbability = getNumber(
        data.sale?.probability,
        probabilityMap[savedStage]
      );

      setDeals((currentDeals) =>
        currentDeals.map((deal) =>
          deal.id === dealId
            ? {
                ...deal,
                stage: savedStage,
                probability: savedProbability,
              }
            : deal
        )
      );

      setSelectedDeal((current) =>
        current?.id === dealId
          ? {
              ...current,
              stage: savedStage,
              probability: savedProbability,
            }
          : current
      );
    } catch (err: unknown) {
      console.error("Deal Stage Update Error:", err);

      setStageError(
        getErrorMessage(
          err,
          "Failed to update deal stage. Please try again."
        )
      );
    } finally {
      setUpdatingDealId(null);
    }
  };

  // ==========================================
  // SEARCH & FILTER
  // ==========================================

  const filteredDeals = useMemo(() => {
    return deals.filter((deal) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        deal.title.toLowerCase().includes(searchValue) ||
        deal.client.toLowerCase().includes(searchValue) ||
        deal.contact.toLowerCase().includes(searchValue);

      const matchesStage =
        stageFilter === "All Stages" || deal.stage === stageFilter;

      return matchesSearch && matchesStage;
    });
  }, [deals, search, stageFilter]);

  // ==========================================
  // SUMMARY CALCULATIONS
  // ==========================================

  const wonDeals = deals.filter((deal) => deal.stage === "Won");

  const lostDeals = deals.filter((deal) => deal.stage === "Lost");

  const activeDeals = deals.filter(
    (deal) => !["Won", "Lost"].includes(deal.stage)
  );

  const activePipelineValue = activeDeals.reduce(
    (sum, deal) => sum + deal.value,
    0
  );

  // ==========================================
  // CSV EXPORT
  // ==========================================

  const exportCSV = () => {
    const headers = [
      "Deal",
      "Client",
      "Contact",
      "Value",
      "Stage",
      "Probability",
      "Expected Close",
    ];

    const rows = filteredDeals.map((deal) => [
      deal.title,
      deal.client,
      deal.contact,
      deal.value,
      deal.stage,
      `${deal.probability}%`,
      deal.expectedClose,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "my-sales-pipeline.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <EmployeeDashboardLayout>
      <div className="min-h-screen space-y-6 bg-[#F7F5EF] p-4 sm:p-6 lg:p-8">
        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#939BAB]">
              <span>Employee</span>
              <span>/</span>
              <span className="text-[#5478C8]">Sales Pipeline</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#202C40] sm:text-3xl">
              My Sales Pipeline
            </h1>

            <p className="mt-1 text-sm text-[#687386]">
              Track your opportunities and move deals towards successful closure.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={exportCSV}
              disabled={loading || deals.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E9E5DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#687386] transition hover:bg-[#F9FAFC] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={17} />
              Export
            </button>

            <button
              onClick={openAddDealModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4166B5]"
            >
              <Plus size={18} />
              Add Deal
            </button>
          </div>
        </div>

        {/* EDIT DEAL SUCCESS MESSAGE */}

        {editDealSuccess && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle
                size={19}
                className="shrink-0 text-emerald-600"
              />

              <p className="text-sm font-semibold text-emerald-700">
                {editDealSuccess}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setEditDealSuccess("")}
              className="text-emerald-600 transition hover:text-emerald-800"
              aria-label="Dismiss success message"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* STAGE ERROR */}

        {stageError && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
            <div className="flex items-start gap-2">
              <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-500" />
              <p className="text-sm text-red-700">{stageError}</p>
            </div>

            <button
              onClick={() => setStageError("")}
              className="text-red-500 hover:text-red-700"
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Deals"
            value={loading ? "..." : deals.length.toString()}
            subtitle="All assigned opportunities"
            icon={BriefcaseBusiness}
            color="bg-blue-50 text-blue-600"
          />

          <SummaryCard
            title="Pipeline Value"
            value={loading ? "..." : formatCurrency(activePipelineValue)}
            subtitle="Value of active deals"
            icon={IndianRupee}
            color="bg-purple-50 text-purple-600"
          />

          <SummaryCard
            title="Deals Won"
            value={loading ? "..." : wonDeals.length.toString()}
            subtitle={
              loading
                ? "Loading..."
                : formatCurrency(
                    wonDeals.reduce((sum, deal) => sum + deal.value, 0)
                  )
            }
            icon={Trophy}
            color="bg-emerald-50 text-emerald-600"
          />

          <SummaryCard
            title="Deals Lost"
            value={loading ? "..." : lostDeals.length.toString()}
            subtitle={
              loading
                ? "Loading..."
                : formatCurrency(
                    lostDeals.reduce((sum, deal) => sum + deal.value, 0)
                  )
            }
            icon={XCircle}
            color="bg-red-50 text-red-600"
          />
        </div>

        {/* LOADING */}

        {loading && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E9E5DC] bg-white py-16 shadow-sm">
            <Loader2 size={35} className="animate-spin text-[#5478C8]" />

            <p className="mt-4 text-sm font-semibold text-[#202C40]">
              Loading your sales...
            </p>

            <p className="mt-1 text-xs text-[#939BAB]">
              Fetching your latest opportunities.
            </p>
          </div>
        )}

        {/* ERROR */}

        {!loading && error && (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
            <AlertCircle size={35} className="mx-auto text-red-500" />

            <h3 className="mt-3 text-lg font-bold text-[#202C40]">
              Unable to load sales
            </h3>

            <p className="mt-2 text-sm text-[#687386]">{error}</p>

            <button
              onClick={() => void fetchDeals()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#5478C8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4166B5]"
            >
              <RefreshCw size={16} />
              Try Again
            </button>
          </div>
        )}

        {/* MAIN SALES CONTENT */}

        {!loading && !error && (
          <>
            {/* PIPELINE OVERVIEW */}

            <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-[#202C40]">
                    Pipeline Overview
                  </h2>

                  <p className="mt-1 text-sm text-[#939BAB]">
                    Deal distribution across sales stages.
                  </p>
                </div>

                <span className="w-fit rounded-lg bg-[#EEF2FB] px-3 py-1.5 text-xs font-semibold text-[#5478C8]">
                  {activeDeals.length} Active Opportunities
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
                {stages.map((stage) => {
                  const stageDeals = deals.filter(
                    (deal) => deal.stage === stage.name
                  );

                  const value = stageDeals.reduce(
                    (sum, deal) => sum + deal.value,
                    0
                  );

                  return (
                    <div
                      key={stage.name}
                      className="rounded-xl border border-[#F0EEE9] bg-[#FCFBF9] p-4"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${stage.color}`}
                        />

                        <p className="text-xs font-semibold text-[#687386]">
                          {stage.name}
                        </p>
                      </div>

                      <p className="mt-3 text-2xl font-bold text-[#202C40]">
                        {stageDeals.length}
                      </p>

                      <p className="mt-1 text-xs text-[#939BAB]">
                        {formatCurrency(value)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SEARCH AND FILTER */}

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
                />

                <input
                  type="text"
                  placeholder="Search deal, client or contact..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-[#E9E5DC] bg-white py-3 pl-10 pr-4 text-sm text-[#202C40] outline-none placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                />
              </div>

              <div className="relative sm:w-56">
                <Filter
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
                />

                <select
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#E9E5DC] bg-white py-3 pl-9 pr-4 text-sm text-[#687386] outline-none focus:border-[#5478C8]"
                >
                  <option>All Stages</option>

                  {stages.map((stage) => (
                    <option key={stage.name}>{stage.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* KANBAN BOARD */}

            <div>
              <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-[#202C40]">
                    Deal Stages
                  </h2>

                  <p className="mt-1 text-sm text-[#939BAB]">
                    View your opportunities across sales stages.
                  </p>
                </div>

                <span className="text-xs text-[#939BAB]">
                  {filteredDeals.length} deals displayed
                </span>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-7">
                {stages.map((stage) => {
                  const stageDeals = filteredDeals.filter(
                    (deal) => deal.stage === stage.name
                  );

                  return (
                    <div
                      key={stage.name}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();

                        if (draggedDealId !== null) {
                          void updateDealStage(draggedDealId, stage.name);
                        }
                      }}
                      className={`min-w-0 rounded-2xl border bg-[#FCFBF9] p-3 transition ${
                        draggedDealId !== null
                          ? "border-dashed border-[#5478C8]"
                          : "border-[#E9E5DC]"
                      }`}
                    >
                      <div className="mb-4 flex items-center justify-between gap-2 px-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${stage.color}`}
                          />

                          <h3 className="text-sm font-bold text-[#202C40]">
                            {stage.name}
                          </h3>
                        </div>

                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-2 text-xs font-semibold text-[#687386]">
                          {stageDeals.length}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {stageDeals.map((deal) => (
                          <div
                            key={deal.id}
                            draggable={updatingDealId !== deal.id}
                            onDragStart={() => setDraggedDealId(deal.id)}
                            onDragEnd={() => setDraggedDealId(null)}
                            className={`rounded-xl border border-[#E9E5DC] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                              draggedDealId === deal.id
                                ? "opacity-40"
                                : "opacity-100"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-bold leading-5 text-[#202C40]">
                                  {deal.title}
                                </p>

                                <p className="mt-1 truncate text-xs text-[#939BAB]">
                                  {deal.client}
                                </p>
                              </div>

                              <GripVertical
                                size={17}
                                className="shrink-0 cursor-grab text-[#B5BBC5]"
                              />
                            </div>

                            <div className="mt-4 rounded-lg bg-[#F7F8FC] p-3">
                              <p className="text-[10px] font-medium uppercase tracking-wide text-[#939BAB]">
                                Deal Value
                              </p>

                              <p className="mt-1 text-base font-bold text-[#202C40]">
                                {formatCurrency(deal.value)}
                              </p>
                            </div>

                            <div className="mt-4">
                              <div className="mb-2 flex items-center justify-between text-xs">
                                <span className="text-[#939BAB]">
                                  Probability
                                </span>

                                <span className="font-semibold text-[#5478C8]">
                                  {deal.probability}%
                                </span>
                              </div>

                              <div className="h-1.5 overflow-hidden rounded-full bg-[#EDF0F5]">
                                <div
                                  className="h-full rounded-full bg-[#5478C8] transition-all"
                                  style={{
                                    width: `${deal.probability}%`,
                                  }}
                                />
                              </div>
                            </div>

                            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F0EEE9] pt-3">
                              <p className="text-[10px] text-[#939BAB]">
                                Close: {formatDate(deal.expectedClose)}
                              </p>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void openEditDealModal(deal)}
                                  disabled={savingEdit}
                                  aria-label={`Edit ${deal.title}`}
                                  title="Edit Deal"
                                  className="rounded-lg p-2 text-[#5478C8] transition hover:bg-[#EEF2FB] disabled:opacity-50"
                                >
                                  <Pencil size={16} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setSelectedDeal(deal)}
                                  aria-label={`View ${deal.title}`}
                                  title="View Details"
                                  className="rounded-lg p-2 text-[#687386] transition hover:bg-[#EEF2FB] hover:text-[#5478C8]"
                                >
                                  <Eye size={16} />
                                </button>
                              </div>
                            </div>

                            <div className="mt-3">
                              <label className="mb-1 block text-[10px] font-medium text-[#939BAB]">
                                Update stage
                              </label>

                              <select
                                value={deal.stage}
                                disabled={updatingDealId === deal.id}
                                onChange={(e) =>
                                  void updateDealStage(
                                    deal.id,
                                    e.target.value as DealStage
                                  )
                                }
                                className="w-full rounded-lg border border-[#E9E5DC] bg-white px-2 py-2 text-xs font-medium text-[#687386] outline-none focus:border-[#5478C8] disabled:cursor-wait disabled:opacity-60"
                              >
                                {stages.map((item) => (
                                  <option key={item.name}>
                                    {item.name}
                                  </option>
                                ))}
                              </select>

                              {updatingDealId === deal.id && (
                                <p className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-[#5478C8]">
                                  <Loader2
                                    size={12}
                                    className="animate-spin"
                                  />
                                  Saving stage...
                                </p>
                              )}
                            </div>
                          </div>
                        ))}

                        {stageDeals.length === 0 && (
                          <div className="rounded-xl border border-dashed border-[#E2DED5] px-3 py-8 text-center">
                            <BriefcaseBusiness
                              size={21}
                              className="mx-auto text-[#C2C7D0]"
                            />

                            <p className="mt-2 text-xs text-[#A8AFBC]">
                              No deals here
                            </p>

                            <p className="mt-1 text-[10px] text-[#B5BBC5]">
                              Drop a deal here
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* DEAL DETAILS MODAL */}

            {selectedDeal && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-[#182235]/40 p-4 backdrop-blur-sm"
                onClick={() => setSelectedDeal(null)}
              >
                <div
                  className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span
                        className={`inline-flex rounded-lg px-3 py-1.5 text-xs font-semibold ${getStageStyle(selectedDeal.stage)}`}
                      >
                        {selectedDeal.stage}
                      </span>

                      <h2 className="mt-3 text-xl font-bold text-[#202C40]">
                        Deal Details
                      </h2>

                      <p className="mt-1 text-sm text-[#939BAB]">
                        Complete opportunity information.
                      </p>
                    </div>

                    <button
                      onClick={() => setSelectedDeal(null)}
                      aria-label="Close modal"
                      className="rounded-lg p-2 text-[#939BAB] transition hover:bg-[#F7F5EF] hover:text-[#202C40]"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="mt-6 rounded-xl bg-[#F7F5EF] p-4">
                    <p className="text-xs font-medium text-[#939BAB]">
                      Deal Name
                    </p>

                    <h3 className="mt-1 text-lg font-bold text-[#202C40]">
                      {selectedDeal.title}
                    </h3>

                    <p className="mt-1 text-sm text-[#687386]">
                      {selectedDeal.client}
                    </p>

                    <p className="mt-4 text-2xl font-bold text-[#5478C8]">
                      {formatCurrency(selectedDeal.value)}
                    </p>
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <DetailItem
                      icon={Building2}
                      label="Client"
                      value={selectedDeal.client}
                    />

                    <DetailItem
                      icon={UserRound}
                      label="Contact Person"
                      value={selectedDeal.contact}
                    />

                    <DetailItem
                      icon={BriefcaseBusiness}
                      label="Product / Service"
                      value={selectedDeal.productService || "Not available"}
                    />

                    <DetailItem
                      icon={CalendarDays}
                      label="Expected Close"
                      value={formatDate(selectedDeal.expectedClose)}
                    />

                    <DetailItem
                      icon={MapPin}
                      label="Location"
                      value={selectedDeal.location}
                    />
                  </div>

                  <div className="mt-6 rounded-xl border border-[#E9E5DC] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#939BAB]">
                        Deal Probability
                      </p>

                      <p className="text-sm font-bold text-[#5478C8]">
                        {selectedDeal.probability}%
                      </p>
                    </div>

                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EDF0F5]">
                      <div
                        className="h-full rounded-full bg-[#5478C8]"
                        style={{
                          width: `${selectedDeal.probability}%`,
                        }}
                      />
                    </div>

                    <p className="mt-4 text-xs font-semibold text-[#939BAB]">
                      Description
                    </p>

                    <p className="mt-2 text-sm leading-6 text-[#687386]">
                      {selectedDeal.description || "No description available."}
                    </p>
                  </div>

                  <div className="mt-6">
                    <label className="mb-2 block text-xs font-semibold text-[#687386]">
                      Change Deal Stage
                    </label>

                    <select
                      value={selectedDeal.stage}
                      disabled={updatingDealId === selectedDeal.id}
                      onChange={(e) =>
                        void updateDealStage(
                          selectedDeal.id,
                          e.target.value as DealStage
                        )
                      }
                      className="w-full rounded-xl border border-[#E9E5DC] bg-white px-3 py-3 text-sm text-[#687386] outline-none focus:border-[#5478C8] disabled:cursor-wait disabled:opacity-60"
                    >
                      {stages.map((stage) => (
                        <option key={stage.name}>{stage.name}</option>
                      ))}
                    </select>

                    {updatingDealId === selectedDeal.id && (
                      <p className="mt-2 flex items-center gap-2 text-xs font-medium text-[#5478C8]">
                        <Loader2 size={14} className="animate-spin" />
                        Saving stage...
                      </p>
                    )}
                  </div>

                  <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#F0EEE9] pt-5 sm:flex-row sm:justify-between">
                    <button
                      onClick={() => setSelectedDeal(null)}
                      className="rounded-xl border border-[#E9E5DC] px-5 py-2.5 text-sm font-semibold text-[#687386] transition hover:bg-[#F7F5EF]"
                    >
                      Close
                    </button>

                    <button
                      type="button"
                      onClick={() => void openEditDealModal(selectedDeal)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4166B5]"
                    >
                      <Pencil size={16} />
                      Edit Deal
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ADD DEAL MODAL */}

        {showAddModal && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#182235]/50 p-4 backdrop-blur-sm"
            onClick={() => {
              if (!savingDeal) setShowAddModal(false);
            }}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#F0EEE9] bg-white px-6 py-5 sm:px-7">
                <div>
                  <h2 className="text-xl font-bold text-[#202C40]">
                    Create New Deal
                  </h2>

                  <p className="mt-1 text-sm text-[#939BAB]">
                    Add a new opportunity to your sales pipeline.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={savingDeal}
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-2 text-[#939BAB] transition hover:bg-[#F7F5EF] hover:text-[#202C40] disabled:opacity-50"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddDeal} className="space-y-5 p-6 sm:p-7">
                {addDealError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                    <AlertCircle
                      size={17}
                      className="mt-0.5 shrink-0 text-red-500"
                    />

                    <p className="text-sm text-red-700">
                      {addDealError}
                    </p>
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Select Client <span className="text-red-500">*</span>
                  </label>

                  <select
                    required
                    value={form.clientId}
                    disabled={clientsLoading || savingDeal}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        clientId: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10 disabled:bg-[#F7F5EF]"
                  >
                    <option value="">
                      {clientsLoading
                        ? "Loading your clients..."
                        : clients.length === 0
                          ? "No clients available"
                          : "Choose a client"}
                    </option>

                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                        {client.company ? ` - ${client.company}` : ""}
                      </option>
                    ))}
                  </select>

                  {!clientsLoading && clients.length === 0 && (
                    <p className="mt-2 text-xs text-[#939BAB]">
                      Add a client in My Clients before creating a deal.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Deal Name <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    required
                    maxLength={255}
                    placeholder="Enter deal name"
                    value={form.title}
                    disabled={savingDeal}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Product / Service <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    required
                    maxLength={255}
                    placeholder="Enter product or service"
                    value={form.productService}
                    disabled={savingDeal}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        productService: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Deal Value (₹) <span className="text-red-500">*</span>
                    </label>

                    <div className="relative">
                      <IndianRupee
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
                      />

                      <input
                        type="number"
                        required
                        min="1"
                        step="0.01"
                        placeholder="Enter amount"
                        value={form.amount}
                        disabled={savingDeal}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            amount: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E9E5DC] bg-white py-3 pl-10 pr-4 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Expected Closing Date
                    </label>

                    <input
                      type="date"
                      value={form.expectedClose}
                      disabled={savingDeal}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          expectedClose: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Deal Stage <span className="text-red-500">*</span>
                  </label>

                  <select
                    required
                    value={form.stage}
                    disabled={savingDeal}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        stage: e.target.value as DealStage,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  >
                    {stages.map((stage) => (
                      <option key={stage.name} value={stage.name}>
                        {stage.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Description / Notes
                  </label>

                  <textarea
                    rows={4}
                    maxLength={1000}
                    placeholder="Add details about this deal..."
                    value={form.description}
                    disabled={savingDeal}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="w-full resize-none rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  />
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-[#F0EEE9] pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={savingDeal}
                    onClick={() => setShowAddModal(false)}
                    className="rounded-xl border border-[#E9E5DC] bg-white px-5 py-3 text-sm font-semibold text-[#687386] transition hover:bg-[#F7F5EF] disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      savingDeal || clientsLoading || clients.length === 0
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4166B5] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingDeal ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        Saving Deal...
                      </>
                    ) : (
                      <>
                        <Plus size={17} />
                        Save Deal
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* EDIT DEAL MODAL */}

        {showEditModal && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#182235]/50 p-4 backdrop-blur-sm"
            onClick={() => {
              if (!savingEdit) {
                setShowEditModal(false);
                setEditingDealId(null);
              }
            }}
          >
            <div
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#F0EEE9] bg-white px-6 py-5 sm:px-7">
                <div>
                  <div className="mb-2 inline-flex items-center gap-2 rounded-lg bg-[#EEF2FB] px-3 py-1.5 text-xs font-semibold text-[#5478C8]">
                    <Pencil size={13} />
                    Edit Opportunity
                  </div>

                  <h2 className="text-xl font-bold text-[#202C40]">
                    Edit Deal
                  </h2>

                  <p className="mt-1 text-sm text-[#939BAB]">
                    Update your deal information and save changes.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingDealId(null);
                  }}
                  className="rounded-lg p-2 text-[#939BAB] transition hover:bg-[#F7F5EF] hover:text-[#202C40] disabled:opacity-50"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleEditDeal} className="space-y-5 p-6 sm:p-7">
                {editDealError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
                    <AlertCircle
                      size={17}
                      className="mt-0.5 shrink-0 text-red-500"
                    />

                    <p className="text-sm text-red-700">
                      {editDealError}
                    </p>
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Select Client <span className="text-red-500">*</span>
                  </label>

                  <select
                    required
                    value={editForm.clientId}
                    disabled={clientsLoading || savingEdit}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        clientId: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10 disabled:bg-[#F7F5EF]"
                  >
                    <option value="">
                      {clientsLoading
                        ? "Loading your clients..."
                        : clients.length === 0
                          ? "No clients available"
                          : "Choose a client"}
                    </option>

                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                        {client.company ? ` - ${client.company}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Deal Name <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    required
                    maxLength={255}
                    placeholder="Enter deal name"
                    value={editForm.title}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Product / Service <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    required
                    maxLength={255}
                    placeholder="Enter product or service"
                    value={editForm.productService}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        productService: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Deal Value (₹) <span className="text-red-500">*</span>
                    </label>

                    <div className="relative">
                      <IndianRupee
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
                      />

                      <input
                        type="number"
                        required
                        min="1"
                        step="0.01"
                        placeholder="Enter amount"
                        value={editForm.amount}
                        disabled={savingEdit}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            amount: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E9E5DC] bg-white py-3 pl-10 pr-4 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Expected Closing Date
                    </label>

                    <input
                      type="date"
                      value={editForm.expectedClose}
                      disabled={savingEdit}
                      onChange={(e) =>
                        setEditForm((prev) => ({
                          ...prev,
                          expectedClose: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Deal Stage <span className="text-red-500">*</span>
                  </label>

                  <select
                    required
                    value={editForm.stage}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        stage: e.target.value as DealStage,
                      }))
                    }
                    className="w-full rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  >
                    {stages.map((stage) => (
                      <option key={stage.name} value={stage.name}>
                        {stage.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Description / Notes
                  </label>

                  <textarea
                    rows={4}
                    maxLength={1000}
                    placeholder="Add details about this deal..."
                    value={editForm.description}
                    disabled={savingEdit}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="w-full resize-none rounded-xl border border-[#E9E5DC] bg-white px-4 py-3 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10"
                  />

                  <p className="mt-1 text-right text-xs text-[#A8AFBC]">
                    {editForm.description.length}/1000
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-[#F0EEE9] pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => {
                      setShowEditModal(false);
                      setEditingDealId(null);
                    }}
                    className="rounded-xl border border-[#E9E5DC] bg-white px-5 py-3 text-sm font-semibold text-[#687386] transition hover:bg-[#F7F5EF] disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      savingEdit ||
                      clientsLoading ||
                      clients.length === 0
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4166B5] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingEdit ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        Updating Deal...
                      </>
                    ) : (
                      <>
                        <Pencil size={17} />
                        Save Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </EmployeeDashboardLayout>
  );
}