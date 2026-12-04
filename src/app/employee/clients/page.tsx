"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ElementType,
  type FormEvent,
} from "react";

import EmployeeDashboardLayout from "@/components/layout/EmployeeDashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Users,
  UserCheck,
  UserPlus,
  UserX,
  Search,
  Plus,
  Download,
  Eye,
  X,
  Building2,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  Filter,
  BriefcaseBusiness,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Pencil,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Globe,
  UserRound,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type ClientStatus =
  | "New"
  | "Contacted"
  | "Interested"
  | "Not Interested"
  | "Active"
  | "Inactive";

type Client = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  industry: string;
  location: string;
  status: ClientStatus;
  lead_source: string;
  employee: string;
  joinedDate: string;
  totalDealValue: number;
  notes: string;
};

type ClientFormData = {
  name: string;
  company: string;
  email: string;
  phone: string;
  industry: string;
  location: string;
  status: ClientStatus;
  lead_source: string;
  notes: string;
};

type AppwriteClient = {
  $id: string;
  $createdAt?: string;
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  industry?: string;
  location?: string;
  status?: string;
  lead_source?: string;
  employee?: string;
  totalDealValue?: number;
  notes?: string;
};

// ==========================================
// CONSTANTS
// ==========================================

const industries = [
  "Technology",
  "IT Services",
  "Consulting",
  "Media",
  "Marketing",
  "Manufacturing",
  "Healthcare",
  "Education",
  "Finance",
  "Retail",
  "Other",
];

const statuses: ClientStatus[] = [
  "New",
  "Contacted",
  "Interested",
  "Not Interested",
  "Active",
  "Inactive",
];

const leadSources = [
  "Website",
  "Referral",
  "Social Media",
  "Other",
];

const initialFormData: ClientFormData = {
  name: "",
  company: "",
  email: "",
  phone: "",
  industry: "",
  location: "",
  status: "New",
  lead_source: "Website",
  notes: "",
};

const PAGE_SIZE = 8;

// ==========================================
// HELPERS
// ==========================================

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(date: string) {
  if (!date) return "—";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "—";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function mapAppwriteClient(row: AppwriteClient): Client {
  const legacyStatus =
    row.status === "Prospect" || row.status === "Potential"
      ? "New"
      : row.status;

  const validStatus = statuses.includes(
    legacyStatus as ClientStatus
  )
    ? (legacyStatus as ClientStatus)
    : "New";

  return {
    id: row.$id,
    name: row.name || "",
    company: row.company || "",
    email: row.email || "",
    phone: row.phone || "",
    industry: row.industry || "Other",
    location: row.location || "",
    status: validStatus,
    lead_source: row.lead_source || "Other",
    employee: row.employee || "",
    joinedDate: row.$createdAt || "",
    totalDealValue: Number(row.totalDealValue) || 0,
    notes: row.notes || "",
  };
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// ==========================================
// SUMMARY CARD
// ==========================================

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
  icon: ElementType;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-[#939BAB]">
            {title}
          </p>

          <h3 className="mt-2 text-2xl font-bold text-[#202C40]">
            {value.toString().padStart(2, "0")}
          </h3>
        </div>

        <div className={`rounded-xl p-3 ${color}`}>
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
// STATUS BADGE
// ==========================================

function StatusBadge({ status }: { status: ClientStatus }) {
  const styles: Record<ClientStatus, string> = {
    New: "bg-indigo-50 text-indigo-700",
    Contacted: "bg-sky-50 text-sky-700",
    Interested: "bg-purple-50 text-purple-700",
    "Not Interested": "bg-rose-50 text-rose-700",
    Active: "bg-emerald-50 text-emerald-700",
    Inactive: "bg-gray-100 text-gray-600",
  };

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}

// ==========================================
// DETAIL ITEM
// ==========================================

function DetailItem({
  icon: Icon,
  label,
  value,
}: {
  icon: ElementType;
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
          {value || "—"}
        </p>
      </div>
    </div>
  );
}

// ==========================================
// MAIN PAGE
// ==========================================

export default function EmployeeClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState("");
  const [industryFilter, setIndustryFilter] = useState("All Industries");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const [formData, setFormData] =
    useState<ClientFormData>(initialFormData);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ======================================
  // FETCH AUTHENTICATED CLIENTS
  // ======================================

  const fetchClients = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage("");

      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/clients", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to load clients."
        );
      }

      const fetchedClients: Client[] = (
        result.clients || []
      ).map((row: AppwriteClient) => mapAppwriteClient(row));

      setClients(fetchedClients);
    } catch (error) {
      console.error("FETCH CLIENTS ERROR:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load clients. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // FIX 1: Avoid synchronous state updates inside useEffect.

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchClients();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchClients]);

  // ======================================
  // FILTER AND SORT CLIENTS
  // ======================================

  const filteredClients = useMemo(() => {
    let result = clients.filter((client) => {
      const searchValue = search.toLowerCase().trim();

      const matchesSearch =
        client.name.toLowerCase().includes(searchValue) ||
        client.company.toLowerCase().includes(searchValue) ||
        client.email.toLowerCase().includes(searchValue) ||
        client.phone.toLowerCase().includes(searchValue);

      const matchesIndustry =
        industryFilter === "All Industries" ||
        client.industry === industryFilter;

      const matchesStatus =
        statusFilter === "All Status" ||
        client.status === statusFilter;

      const createdDate = client.joinedDate
        ? new Date(client.joinedDate)
        : null;

      const matchesDateFrom =
        !dateFrom ||
        (createdDate !== null &&
          createdDate >= new Date(`${dateFrom}T00:00:00`));

      const matchesDateTo =
        !dateTo ||
        (createdDate !== null &&
          createdDate <= new Date(`${dateTo}T23:59:59`));

      return (
        matchesSearch &&
        matchesIndustry &&
        matchesStatus &&
        matchesDateFrom &&
        matchesDateTo
      );
    });

    result = [...result].sort((a, b) => {
      if (sortBy === "newest") {
        return (
          new Date(b.joinedDate).getTime() -
          new Date(a.joinedDate).getTime()
        );
      }

      if (sortBy === "oldest") {
        return (
          new Date(a.joinedDate).getTime() -
          new Date(b.joinedDate).getTime()
        );
      }

      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }

      return 0;
    });

    return result;
  }, [
    clients,
    search,
    industryFilter,
    statusFilter,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  // ======================================
  // RESET PAGINATION WHEN FILTERS CHANGE
  // ======================================

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCurrentPage(1);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    search,
    industryFilter,
    statusFilter,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  // ======================================
  // SUMMARY COUNTS
  // ======================================

  const newCount = clients.filter(
    (client) => client.status === "New"
  ).length;

  const interestedCount = clients.filter(
    (client) => client.status === "Interested"
  ).length;

  const activeCount = clients.filter(
    (client) => client.status === "Active"
  ).length;

  const inactiveCount = clients.filter(
    (client) => client.status === "Inactive"
  ).length;

  // ======================================
  // PAGINATION
  // ======================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredClients.length / PAGE_SIZE)
  );

  const paginatedClients = filteredClients.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // ======================================
  // FORM HANDLERS
  // ======================================

  function handleInputChange(
    field: keyof ClientFormData,
    value: string
  ) {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function openAddModal() {
    setEditingClient(null);
    setFormData(initialFormData);
    setErrorMessage("");
    setShowFormModal(true);
  }

  function openEditModal(client: Client) {
    setEditingClient(client);

    setFormData({
      name: client.name,
      company: client.company,
      email: client.email,
      phone: client.phone,
      industry: client.industry,
      location: client.location,
      status: client.status,
      lead_source: leadSources.includes(client.lead_source)
        ? client.lead_source
        : "Other",
      notes: client.notes,
    });

    setSelectedClient(null);
    setErrorMessage("");
    setShowFormModal(true);
  }

  function closeFormModal() {
    if (submitting) return;

    setShowFormModal(false);
    setEditingClient(null);
    setFormData(initialFormData);
    setErrorMessage("");
  }

  // ======================================
  // CREATE / UPDATE CLIENT
  // ======================================

  async function handleSubmitClient(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    try {
      setSubmitting(true);
      setErrorMessage("");
      setSuccessMessage("");

      const jwtResponse = await account.createJWT();

      const isEditing = Boolean(editingClient);

      const response = await fetch("/api/clients", {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({
          ...(isEditing ? { clientId: editingClient?.id } : {}),
          name: formData.name.trim(),
          company: formData.company.trim(),
          email: formData.email.trim().toLowerCase(),
          phone: formData.phone.trim(),
          industry: formData.industry,
          location: formData.location.trim(),
          status: formData.status,
          lead_source: formData.lead_source,
          notes: formData.notes.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ||
            (isEditing
              ? "Unable to update client."
              : "Unable to create client.")
        );
      }

      // Refresh clients so the calculated deal value stays current.
      await fetchClients();

      setSuccessMessage(
        isEditing
          ? "Client updated successfully."
          : "Client added successfully."
      );

      setShowFormModal(false);
      setEditingClient(null);
      setFormData(initialFormData);

      window.setTimeout(() => {
        setSuccessMessage("");
      }, 4000);
    } catch (error) {
      console.error("SAVE CLIENT ERROR:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to save client. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ======================================
  // CLEAR FILTERS
  // ======================================

  function clearFilters() {
    setSearch("");
    setIndustryFilter("All Industries");
    setStatusFilter("All Status");
    setDateFrom("");
    setDateTo("");
    setSortBy("newest");
    setCurrentPage(1);
  }

  // ======================================
  // EXPORT CSV
  // ======================================

  const exportCSV = () => {
    if (filteredClients.length === 0) {
      setErrorMessage("There are no clients to export.");
      return;
    }

    const headers = [
      "Name",
      "Company",
      "Email",
      "Phone",
      "Industry",
      "Location",
      "Status",
      "Lead Source",
      "Employee",
      "Joined Date",
      "Total Deal Value",
      "Notes",
    ];

    const rows = filteredClients.map((client) => [
      client.name,
      client.company,
      client.email,
      client.phone,
      client.industry,
      client.location,
      client.status,
      client.lead_source,
      client.employee,
      client.joinedDate,
      client.totalDealValue,
      client.notes,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value ?? "").replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "my-clients.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  // ======================================
  // INPUT STYLE
  // ======================================

  const inputClass =
    "w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#202C40] outline-none transition placeholder:text-[#A8AFBC] focus:border-[#5478C8] focus:ring-2 focus:ring-[#5478C8]/10";

  const selectClass =
    "w-full rounded-xl border border-[#E9E5DC] bg-[#FCFBF9] px-4 py-3 text-sm text-[#687386] outline-none focus:border-[#5478C8]";

  // ======================================
  // RENDER
  // ======================================

  return (
    <EmployeeDashboardLayout>
      <div className="min-h-screen space-y-6 bg-[#F7F5EF] p-4 sm:p-6 lg:p-8">

        {/* HEADER */}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#939BAB]">
              <span>Employee</span>
              <span>/</span>
              <span className="text-[#5478C8]">
                My Clients
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#202C40] sm:text-3xl">
              My Clients
            </h1>

            <p className="mt-1 text-sm text-[#687386]">
              Manage your clients and build stronger business relationships.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={exportCSV}
              disabled={loading || filteredClients.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E9E5DC] bg-white px-4 py-2.5 text-sm font-semibold text-[#687386] transition hover:bg-[#F9FAFC] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={17} />
              Export
            </button>

            <button
              onClick={openAddModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4166B5]"
            >
              <Plus size={18} />
              Add Client
            </button>
          </div>
        </div>

        {/* SUCCESS MESSAGE */}

        {successMessage && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <CheckCircle2 size={19} />
            {successMessage}
          </div>
        )}

        {/* ERROR MESSAGE */}

        {errorMessage && !showFormModal && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <div className="flex items-center gap-2">
              <AlertCircle size={18} />
              {errorMessage}
            </div>

            <button
              onClick={() => setErrorMessage("")}
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* SUMMARY */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard
            title="Total Clients"
            value={clients.length}
            subtitle="All assigned clients"
            icon={Users}
            color="bg-blue-50 text-blue-600"
          />

          <SummaryCard
            title="New Clients"
            value={newCount}
            subtitle="Recently added clients"
            icon={UserPlus}
            color="bg-indigo-50 text-indigo-600"
          />

          <SummaryCard
            title="Interested Clients"
            value={interestedCount}
            subtitle="Interested opportunities"
            icon={UserCheck}
            color="bg-purple-50 text-purple-600"
          />

          <SummaryCard
            title="Active Clients"
            value={activeCount}
            subtitle="Currently active clients"
            icon={BriefcaseBusiness}
            color="bg-emerald-50 text-emerald-600"
          />

          <SummaryCard
            title="Inactive Clients"
            value={inactiveCount}
            subtitle="Inactive client records"
            icon={UserX}
            color="bg-orange-50 text-orange-600"
          />
        </div>

        {/* CLIENT DIRECTORY */}

        <div className="rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-sm sm:p-6">

          <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#202C40]">
                Client Directory
              </h2>

              <p className="mt-1 text-sm text-[#939BAB]">
                View and manage your assigned clients.
              </p>
            </div>

            <span className="text-xs font-medium text-[#939BAB]">
              {filteredClients.length} clients found
            </span>
          </div>

          {/* SEARCH AND FILTERS */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">

            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
              />

              <input
                type="text"
                placeholder="Search name, company, email, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${inputClass} py-2.5 pl-10`}
              />
            </div>

            <div className="relative">
              <Filter
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
              />

              <select
                value={industryFilter}
                onChange={(e) => setIndustryFilter(e.target.value)}
                className={`${selectClass} py-2.5 pl-9`}
              >
                <option>All Industries</option>

                {industries.map((industry) => (
                  <option key={industry} value={industry}>
                    {industry}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${selectClass} py-2.5`}
            >
              <option>All Status</option>

              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            {/* DATE FROM */}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#939BAB]">
                From Date
              </label>

              <input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                className={`${inputClass} py-2.5`}
              />
            </div>

            {/* DATE TO */}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#939BAB]">
                To Date
              </label>

              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                className={`${inputClass} py-2.5`}
              />
            </div>

            {/* SORT */}

            <div className="relative">
              <ArrowUpDown
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#939BAB]"
              />

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className={`${selectClass} py-2.5 pl-9`}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">Name A-Z</option>
              </select>
            </div>
          </div>

          {/* TABLE */}

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[950px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#F0EEE9] bg-[#FCFBF9]">
                  <th className="rounded-l-lg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Client
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Industry
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Lead Source
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Location
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Total Deal Value
                  </th>

                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Status
                  </th>

                  <th className="rounded-r-lg px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>

                {/* LOADING */}

                {loading && (
                  <tr>
                    <td colSpan={7} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <Loader2
                          size={27}
                          className="animate-spin text-[#5478C8]"
                        />

                        <p className="text-sm text-[#939BAB]">
                          Loading your clients...
                        </p>
                      </div>
                    </td>
                  </tr>
                )}

                {/* CLIENT ROWS */}

                {!loading &&
                  paginatedClients.map((client) => (
                    <tr
                      key={client.id}
                      className="border-b border-[#F0EEE9] transition hover:bg-[#FCFBF9]"
                    >
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF2FB] text-sm font-bold text-[#5478C8]">
                            {getInitials(client.name)}
                          </div>

                          <div>
                            <p className="text-sm font-semibold text-[#202C40]">
                              {client.name}
                            </p>

                            <p className="mt-1 text-xs text-[#939BAB]">
                              {client.company}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-lg bg-[#F7F5EF] px-2.5 py-1.5 text-xs font-medium text-[#687386]">
                          {client.industry || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-sm text-[#687386]">
                        {client.lead_source || "—"}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5 text-sm text-[#687386]">
                          <MapPin
                            size={14}
                            className="shrink-0 text-[#939BAB]"
                          />

                          {client.location || "—"}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-sm font-semibold text-[#202C40]">
                        {formatCurrency(client.totalDealValue)}
                      </td>

                      <td className="px-4 py-4">
                        <StatusBadge status={client.status} />
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setSelectedClient(client)}
                            aria-label={`View ${client.name}`}
                            title="View Details"
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:border-[#5478C8] hover:bg-[#EEF2FB] hover:text-[#5478C8]"
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            onClick={() => openEditModal(client)}
                            aria-label={`Edit ${client.name}`}
                            title="Edit Client"
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-600"
                          >
                            <Pencil size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                {/* EMPTY STATE */}

                {!loading && paginatedClients.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-16 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7F5EF] text-[#939BAB]">
                        <Search size={21} />
                      </div>

                      <p className="mt-3 text-sm font-semibold text-[#202C40]">
                        {clients.length === 0
                          ? "No clients added yet"
                          : "No clients found"}
                      </p>

                      <p className="mt-1 text-xs text-[#939BAB]">
                        {clients.length === 0
                          ? "Start building your client directory by adding your first client."
                          : "Try changing your search or filters."}
                      </p>

                      {clients.length === 0 && (
                        <button
                          onClick={openAddModal}
                          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#5478C8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4166B5]"
                        >
                          <Plus size={17} />
                          Add Your First Client
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* PAGINATION */}

          <div className="mt-4 flex flex-col justify-between gap-4 border-t border-[#F0EEE9] pt-4 sm:flex-row sm:items-center">
            <p className="text-xs text-[#939BAB]">
              Showing{" "}
              <span className="font-semibold text-[#202C40]">
                {filteredClients.length === 0
                  ? 0
                  : (currentPage - 1) * PAGE_SIZE + 1}
              </span>
              {" - "}
              <span className="font-semibold text-[#202C40]">
                {Math.min(
                  currentPage * PAGE_SIZE,
                  filteredClients.length
                )}
              </span>
              {" of "}
              <span className="font-semibold text-[#202C40]">
                {filteredClients.length}
              </span>{" "}
              clients
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={clearFilters}
                className="mr-2 text-xs font-semibold text-[#5478C8] hover:text-[#4166B5]"
              >
                Clear Filters
              </button>

              <button
                onClick={() =>
                  setCurrentPage((previous) =>
                    Math.max(1, previous - 1)
                  )
                }
                disabled={currentPage === 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:bg-[#F7F5EF] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>

              <span className="px-2 text-xs font-semibold text-[#202C40]">
                Page {currentPage} of {totalPages}
              </span>

              <button
                onClick={() =>
                  setCurrentPage((previous) =>
                    Math.min(totalPages, previous + 1)
                  )
                }
                disabled={currentPage >= totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9E5DC] text-[#687386] transition hover:bg-[#F7F5EF] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </div>

        {/* ==================================
            ADD / EDIT CLIENT MODAL
        ================================== */}

        {showFormModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#182235]/50 p-4 backdrop-blur-sm"
            onClick={closeFormModal}
          >
            <div
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#202C40]">
                    {editingClient ? "Edit Client" : "Add New Client"}
                  </h2>

                  <p className="mt-1 text-sm text-[#939BAB]">
                    {editingClient
                      ? "Update the client information."
                      : "Enter the client details to add them to your directory."}
                  </p>
                </div>

                <button
                  onClick={closeFormModal}
                  disabled={submitting}
                  aria-label="Close modal"
                  className="rounded-lg p-2 text-[#939BAB] transition hover:bg-[#F7F5EF] hover:text-[#202C40] disabled:opacity-50"
                >
                  <X size={20} />
                </button>
              </div>

              {errorMessage && (
                <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form
                onSubmit={handleSubmitClient}
                className="mt-6 space-y-5"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  {/* CONTACT NAME */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Contact Name <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="text"
                      required
                      maxLength={255}
                      value={formData.name}
                      onChange={(e) =>
                        handleInputChange("name", e.target.value)
                      }
                      placeholder="Enter contact name"
                      className={inputClass}
                    />
                  </div>

                  {/* COMPANY */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Company Name <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="text"
                      required
                      maxLength={255}
                      value={formData.company}
                      onChange={(e) =>
                        handleInputChange("company", e.target.value)
                      }
                      placeholder="Enter company name"
                      className={inputClass}
                    />
                  </div>

                  {/* EMAIL */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Email Address <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="email"
                      required
                      maxLength={255}
                      value={formData.email}
                      onChange={(e) =>
                        handleInputChange("email", e.target.value)
                      }
                      placeholder="example@company.com"
                      className={inputClass}
                    />
                  </div>

                  {/* PHONE */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Phone Number <span className="text-red-500">*</span>
                    </label>

                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={formData.phone}
                      onChange={(e) =>
                        handleInputChange("phone", e.target.value)
                      }
                      placeholder="+91 98765 43210"
                      className={inputClass}
                    />
                  </div>

                  {/* INDUSTRY */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Industry <span className="text-red-500">*</span>
                    </label>

                    <select
                      required
                      value={formData.industry}
                      onChange={(e) =>
                        handleInputChange("industry", e.target.value)
                      }
                      className={selectClass}
                    >
                      <option value="">Select industry</option>

                      {industries.map((industry) => (
                        <option key={industry} value={industry}>
                          {industry}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* LOCATION */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Location
                    </label>

                    <input
                      type="text"
                      maxLength={500}
                      value={formData.location}
                      onChange={(e) =>
                        handleInputChange("location", e.target.value)
                      }
                      placeholder="City, State"
                      className={inputClass}
                    />
                  </div>

                  {/* LEAD SOURCE */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Lead Source <span className="text-red-500">*</span>
                    </label>

                    <select
                      required
                      value={formData.lead_source}
                      onChange={(e) =>
                        handleInputChange("lead_source", e.target.value)
                      }
                      className={selectClass}
                    >
                      {leadSources.map((source) => (
                        <option key={source} value={source}>
                          {source}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* STATUS */}

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                      Client Status
                    </label>

                    <select
                      value={formData.status}
                      onChange={(e) =>
                        handleInputChange("status", e.target.value)
                      }
                      className={selectClass}
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* NOTES */}

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#202C40]">
                    Client Notes
                  </label>

                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={formData.notes}
                    onChange={(e) =>
                      handleInputChange("notes", e.target.value)
                    }
                    placeholder="Add important client details, requirements or follow-up notes..."
                    className={`${inputClass} resize-none`}
                  />

                  <p className="mt-1 text-right text-xs text-[#939BAB]">
                    {formData.notes.length}/1000
                  </p>
                </div>

                {/* ACTIONS */}

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-[#F0EEE9] pt-5 sm:flex-row">
                  <button
                    type="button"
                    onClick={closeFormModal}
                    disabled={submitting}
                    className="rounded-xl border border-[#E9E5DC] bg-white px-5 py-2.5 text-sm font-semibold text-[#687386] transition hover:bg-[#F7F5EF] disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4166B5] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2
                          size={17}
                          className="animate-spin"
                        />
                        Saving...
                      </>
                    ) : (
                      <>
                        {editingClient ? (
                          <Pencil size={17} />
                        ) : (
                          <Plus size={17} />
                        )}

                        {editingClient ? "Update Client" : "Save Client"}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================================
            CLIENT DETAILS MODAL
        ================================== */}

        {selectedClient && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#182235]/40 p-4 backdrop-blur-sm"
            onClick={() => setSelectedClient(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-7"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#202C40]">
                    Client Details
                  </h2>

                  <p className="mt-1 text-sm text-[#939BAB]">
                    Complete client information.
                  </p>
                </div>

                <button
                  onClick={() => setSelectedClient(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-2 text-[#939BAB] transition hover:bg-[#F7F5EF] hover:text-[#202C40]"
                >
                  <X size={20} />
                </button>
              </div>

              {/* CLIENT HEADER */}

              <div className="mt-6 flex items-center gap-4 rounded-xl bg-[#F7F5EF] p-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#DDE7FC] text-lg font-bold text-[#5478C8]">
                  {getInitials(selectedClient.name)}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-bold text-[#202C40]">
                    {selectedClient.name}
                  </h3>

                  <p className="mt-1 truncate text-sm text-[#687386]">
                    {selectedClient.company}
                  </p>

                  <div className="mt-2">
                    <StatusBadge status={selectedClient.status} />
                  </div>
                </div>
              </div>

              {/* DETAILS */}

              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <DetailItem
                  icon={Mail}
                  label="Email Address"
                  value={selectedClient.email}
                />

                <DetailItem
                  icon={Phone}
                  label="Phone Number"
                  value={selectedClient.phone}
                />

                <DetailItem
                  icon={Building2}
                  label="Industry"
                  value={selectedClient.industry}
                />

                <DetailItem
                  icon={MapPin}
                  label="Location"
                  value={selectedClient.location}
                />

                <DetailItem
                  icon={Globe}
                  label="Lead Source"
                  value={selectedClient.lead_source}
                />

                <DetailItem
                  icon={CalendarDays}
                  label="Joined Date"
                  value={formatDate(selectedClient.joinedDate)}
                />

                <DetailItem
                  icon={BriefcaseBusiness}
                  label="Total Deal Value"
                  value={formatCurrency(selectedClient.totalDealValue)}
                />

                <DetailItem
                  icon={UserRound}
                  label="Assigned Employee"
                  value={selectedClient.employee}
                />
              </div>

              {/* NOTES */}

              <div className="mt-6 rounded-xl border border-[#E9E5DC] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#939BAB]">
                  Client Notes
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#687386]">
                  {selectedClient.notes || "No notes added."}
                </p>
              </div>

              {/* ACTIONS */}

              <div className="mt-7 flex flex-col-reverse justify-end gap-3 border-t border-[#F0EEE9] pt-5 sm:flex-row">
                <button
                  onClick={() => setSelectedClient(null)}
                  className="rounded-xl border border-[#E9E5DC] px-5 py-2.5 text-sm font-semibold text-[#687386] transition hover:bg-[#F7F5EF]"
                >
                  Close
                </button>

                <button
                  onClick={() => openEditModal(selectedClient)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5478C8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4166B5]"
                >
                  <Pencil size={16} />
                  Edit Client
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </EmployeeDashboardLayout>
  );
}