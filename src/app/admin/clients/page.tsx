"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { account } from "@/lib/appwrite";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Search,
  Users,
  Building2,
  IndianRupee,
  UserRound,
  Mail,
  Phone,
  MapPin,
  Trash2,
  Eye,
  X,
  Filter,
  ChevronDown,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
} from "lucide-react";

type ClientStatus = "Active" | "Inactive" | "Prospect";

interface Client {
  id: string;
  company: string;
  contact: string;
  email: string;
  phone: string;
  location: string;
  employee: string;
  status: ClientStatus;
  totalDealValue: number;
  industry: string;
  createdAt: string;
  notes?: string;
}

const emptyForm = {
  company: "",
  contact: "",
  email: "",
  phone: "",
  location: "",
  employee: "",
  status: "Prospect" as ClientStatus,
  industry: "",
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function getStatusStyle(status: ClientStatus) {
  switch (status) {
    case "Active":
      return "bg-green-50 text-green-700 border-green-200";
    case "Inactive":
      return "bg-gray-100 text-gray-600 border-gray-200";
    case "Prospect":
      return "bg-orange-50 text-orange-700 border-orange-200";
  }
}

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingClientId, setDeletingClientId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  // Fetch clients from the protected Appwrite API.
  const loadClients = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");

    try {
      const jwtResponse = await account.createJWT();

      const headers = {
        Authorization: `Bearer ${jwtResponse.jwt}`,
      };

      const [clientsResponse, salesResponse] = await Promise.all([
        fetch("/api/clients", {
          method: "GET",
          headers,
          cache: "no-store",
        }),
        fetch("/api/admin/sales", {
          method: "GET",
          headers,
          cache: "no-store",
        }),
      ]);

      const [clientsResult, salesResult] = await Promise.all([
        clientsResponse.json(),
        salesResponse.json(),
      ]);

      if (!clientsResponse.ok || !clientsResult.success) {
        throw new Error(clientsResult.message || "Unable to load clients.");
      }

      if (!salesResponse.ok || !salesResult.success) {
        throw new Error(salesResult.message || "Unable to load deal values.");
      }

      const rows = Array.isArray(clientsResult.clients)
        ? clientsResult.clients
        : [];

      const sales = Array.isArray(salesResult.sales)
        ? salesResult.sales
        : [];

      // Calculate each client's total from its non-archived deals only.
      const dealTotals = new Map<string, number>();

      sales.forEach((sale: Record<string, unknown>) => {
        if (sale.isArchived === true) return;

        const clientId = String(sale.client_id ?? "");
        if (!clientId) return;

        const amount = Number(sale.value ?? sale.amount ?? 0);
        if (!Number.isFinite(amount)) return;

        dealTotals.set(
          clientId,
          (dealTotals.get(clientId) ?? 0) + amount
        );
      });

      const mappedClients: Client[] = rows.map(
        (row: Record<string, unknown>) => {
          const id = String(row.$id ?? "");

          return {
            id,
            company: String(row.company ?? ""),
            contact: String(row.name ?? ""),
            email: String(row.email ?? ""),
            phone: String(row.phone ?? ""),
            location: String(row.location ?? ""),
            employee: String(row.employee ?? ""),
            status: (
              ["Active", "Inactive", "Prospect"].includes(
                String(row.status)
              )
                ? String(row.status)
                : "Prospect"
            ) as ClientStatus,
            totalDealValue: dealTotals.get(id) ?? 0,
            industry: String(row.industry ?? ""),
            notes: String(row.notes ?? ""),
            createdAt: row.$createdAt
              ? new Date(String(row.$createdAt)).toLocaleDateString("en-IN")
              : "—",
          };
        }
      );

      setClients(mappedClients);
    } catch (err) {
      console.error("CLIENT FETCH ERROR:", err);

      setLoadError(
        err instanceof Error
          ? err.message
          : "Unable to load clients. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Defer loading outside the synchronous effect execution.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadClients();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadClients]);

  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      const searchMatch =
        client.company.toLowerCase().includes(search.toLowerCase()) ||
        client.contact.toLowerCase().includes(search.toLowerCase()) ||
        client.email.toLowerCase().includes(search.toLowerCase()) ||
        client.employee.toLowerCase().includes(search.toLowerCase());

      const statusMatch =
        filterStatus === "All" || client.status === filterStatus;

      return searchMatch && statusMatch;
    });
  }, [clients, search, filterStatus]);

  const activeClients = clients.filter(
    (client) => client.status === "Active"
  );

  const prospects = clients.filter(
    (client) => client.status === "Prospect"
  );

  const totalValue = clients.reduce(
    (sum, client) => sum + client.totalDealValue,
    0
  );

  // VIEW CLIENT DETAILS
  function openDetails(client: Client) {
    setSelectedClient(client);
    setDetailsOpen(true);
    setEditingClient(null);
    setError("");
  }

  // OPEN EDIT MODE FROM DETAILS
  function openEditModal(client: Client) {
    setEditingClient(client);

    setForm({
      company: client.company,
      contact: client.contact,
      email: client.email,
      phone: client.phone,
      location: client.location,
      employee: client.employee,
      status: client.status,
      industry: client.industry,
    });

    setError("");
  }

  // CLOSE DETAILS
  function closeDetails() {
    setDetailsOpen(false);
    setSelectedClient(null);
    setEditingClient(null);
    setError("");
  }

  // SAVE EDITED CLIENT TO APPWRITE
  async function handleSaveClient(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (
      !form.company.trim() ||
      !form.contact.trim() ||
      !form.email.trim() ||
      !form.phone.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    const duplicateEmail = clients.some(
      (client) =>
        client.email.toLowerCase() === form.email.trim().toLowerCase() &&
        client.id !== editingClient?.id
    );

    if (duplicateEmail) {
      setError("A client with this email already exists.");
      return;
    }

    if (!editingClient) return;

    setIsSaving(true);
    setError("");

    try {
      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/clients", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({
          clientId: editingClient.id,
          company: form.company.trim(),
          name: form.contact.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          location: form.location.trim(),
          employee: form.employee.trim(),
          status: form.status,
          industry: form.industry.trim() || "Other",
          notes: editingClient.notes ?? "",
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update client.");
      }

      const updatedClient: Client = {
        ...editingClient,
        company: form.company.trim(),
        contact: form.contact.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        location: form.location.trim(),
        employee: form.employee.trim(),
        status: form.status,
        industry: form.industry.trim() || "Other",
      };

      setClients((previous) =>
        previous.map((client) =>
          client.id === editingClient.id ? updatedClient : client
        )
      );

      setSelectedClient(updatedClient);
      setEditingClient(null);
      setError("");
    } catch (err) {
      console.error("CLIENT UPDATE ERROR:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update client. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  }

  // DELETE CLIENT FROM APPWRITE
  async function handleDeleteClient(client: Client) {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${client.company}?`
    );

    if (!confirmed) return;

    setDeletingClientId(client.id);

    try {
      const jwtResponse = await account.createJWT();

      const response = await fetch("/api/clients", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({ clientId: client.id }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete client.");
      }

      setClients((previous) =>
        previous.filter((item) => item.id !== client.id)
      );

      if (selectedClient?.id === client.id) {
        closeDetails();
      }
    } catch (err) {
      console.error("CLIENT DELETE ERROR:", err);

      window.alert(
        err instanceof Error
          ? err.message
          : "Unable to delete client. Please try again."
      );
    } finally {
      setDeletingClientId(null);
    }
  }

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#f5f0e6] px-4 py-6 sm:px-6 lg:px-8">
        {/* HEADER */}
        <div className="mb-7">
          <div>
            <p className="mb-1 text-sm text-[#8c8374]">
              Admin / Clients
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-[#38352d] sm:text-3xl">
              Client Management
            </h1>

            <p className="mt-1 text-sm text-[#777064]">
              Monitor clients, relationships and business accounts.
            </p>
          </div>
        </div>

        {/* SUMMARY CARDS */}
        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Clients"
            value={clients.length.toString()}
            icon={<Users size={19} />}
            subtitle="All registered clients"
          />

          <SummaryCard
            title="Active Clients"
            value={activeClients.length.toString()}
            icon={<CheckCircle2 size={19} />}
            subtitle="Currently active"
          />

          <SummaryCard
            title="Prospects"
            value={prospects.length.toString()}
            icon={<UserRound size={19} />}
            subtitle="Potential clients"
          />

          <SummaryCard
            title="Total Deal Value"
            value={formatCurrency(totalValue)}
            icon={<IndianRupee size={19} />}
            subtitle="Sum of all active deals"
          />
        </div>

        {loadError && (
          <div className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
            <span>{loadError}</span>

            <button
              type="button"
              onClick={() => void loadClients()}
              className="w-fit rounded-lg border border-red-200 px-3 py-1.5 font-semibold hover:bg-red-100"
            >
              Try Again
            </button>
          </div>
        )}

        {/* TABLE CARD */}
        <div className="overflow-hidden rounded-2xl border border-[#e8dfd0] bg-[#fffcf5] shadow-sm">
          {/* SEARCH AND FILTER */}
          <div className="flex flex-col gap-4 border-b border-[#e8dfd0] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold text-[#38352d]">
                All Clients
              </h2>

              <p className="mt-1 text-sm text-[#8c8374]">
                {filteredClients.length} clients found
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8c8374]"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search clients..."
                  className="w-full rounded-xl border border-[#e8dfd0] bg-white py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-[#a56b45] sm:w-64"
                />
              </div>

              <div className="relative">
                <Filter
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8c8374]"
                />

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-[#e8dfd0] bg-white py-2.5 pl-9 pr-9 text-sm outline-none focus:border-[#a56b45] sm:w-40"
                >
                  <option value="All">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Prospect">Prospect</option>
                </select>

                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8c8374]"
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-[#8c8374]">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#d8c7b2] border-t-[#a56b45]" />
              Loading clients...
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[950px] text-left">
                  <thead className="bg-[#f7f2e9]">
                    <tr className="text-xs uppercase tracking-wider text-[#8c8374]">
                      <th className="px-5 py-4 font-semibold">Company</th>
                      <th className="px-5 py-4 font-semibold">Contact</th>
                      <th className="px-5 py-4 font-semibold">Assigned To</th>
                      <th className="px-5 py-4 font-semibold">Total Deal Value</th>
                      <th className="px-5 py-4 font-semibold">Status</th>
                      <th className="px-5 py-4 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#eee6d9]">
                    {filteredClients.map((client) => (
                      <tr
                        key={client.id}
                        className="transition hover:bg-[#faf6ef]"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eee5d7] text-[#a56b45]">
                              <Building2 size={18} />
                            </div>

                            <div>
                              <p className="font-semibold text-[#38352d]">
                                {client.company}
                              </p>

                              <p className="mt-1 text-xs text-[#8c8374]">
                                {client.industry}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-[#38352d]">
                            {client.contact}
                          </p>

                          <p className="mt-1 text-xs text-[#8c8374]">
                            {client.email}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eae9df] text-xs font-semibold text-[#66685b]">
                              {client.employee
                                ? client.employee
                                    .split(" ")
                                    .map((name) => name[0])
                                    .join("")
                                : "NA"}
                            </div>

                            <span className="text-sm text-[#625d50]">
                              {client.employee || "Unassigned"}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span className="font-semibold text-[#38352d]">
                            {formatCurrency(client.totalDealValue)}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${getStatusStyle(
                              client.status
                            )}`}
                          >
                            {client.status}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1">
                            <ActionButton
                              title="View Details / Edit"
                              onClick={() => openDetails(client)}
                            >
                              <Eye size={16} />
                            </ActionButton>

                            <ActionButton
                              title="Delete Client"
                              danger
                              onClick={() => void handleDeleteClient(client)}
                            >
                              {deletingClientId === client.id ? (
                                <span className="block h-4 w-4 animate-spin rounded-full border-2 border-red-300 border-t-red-600" />
                              ) : (
                                <Trash2 size={16} />
                              )}
                            </ActionButton>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {filteredClients.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-16 text-center">
                          <Users
                            size={35}
                            className="mx-auto mb-3 text-[#c4b8a5]"
                          />

                          <p className="font-medium text-[#625d50]">
                            No clients found
                          </p>

                          <p className="mt-1 text-sm text-[#8c8374]">
                            Try adjusting your search or filter.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARDS */}
              <div className="space-y-3 p-3 md:hidden">
                {filteredClients.map((client) => (
                  <div
                    key={client.id}
                    className="rounded-xl border border-[#e8dfd0] bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eee5d7] text-[#a56b45]">
                          <Building2 size={18} />
                        </div>

                        <div className="min-w-0">
                          <h3 className="truncate font-semibold text-[#38352d]">
                            {client.company}
                          </h3>

                          <p className="text-xs text-[#8c8374]">
                            {client.industry}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${getStatusStyle(
                          client.status
                        )}`}
                      >
                        {client.status}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 text-sm text-[#625d50]">
                      <p className="flex items-center gap-2">
                        <UserRound size={15} />
                        {client.contact}
                      </p>

                      <p className="flex items-center gap-2 break-all">
                        <Mail size={15} />
                        {client.email}
                      </p>

                      <p className="flex items-center gap-2">
                        <Phone size={15} />
                        {client.phone}
                      </p>

                      <p className="flex items-center gap-2">
                        <MapPin size={15} />
                        {client.location || "Location not specified"}
                      </p>

                      <p className="flex items-center gap-2">
                        <BriefcaseBusiness size={15} />
                        {client.employee || "Unassigned"}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#eee6d9] pt-3">
                      <div>
                        <p className="text-xs text-[#8c8374]">
                          Total Deal Value
                        </p>

                        <p className="mt-1 font-bold text-[#38352d]">
                          {formatCurrency(client.totalDealValue)}
                        </p>
                      </div>

                      <div className="flex gap-1">
                        <ActionButton
                          title="View Details / Edit"
                          onClick={() => openDetails(client)}
                        >
                          <Eye size={16} />
                        </ActionButton>

                        <ActionButton
                          title="Delete"
                          danger
                          onClick={() => void handleDeleteClient(client)}
                        >
                          {deletingClientId === client.id ? (
                            <span className="block h-4 w-4 animate-spin rounded-full border-2 border-red-300 border-t-red-600" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </ActionButton>
                      </div>
                    </div>
                  </div>
                ))}

                {filteredClients.length === 0 && (
                  <div className="py-12 text-center">
                    <Users
                      size={32}
                      className="mx-auto mb-3 text-[#c4b8a5]"
                    />

                    <p className="font-medium text-[#625d50]">
                      No clients found
                    </p>

                    <p className="mt-1 text-sm text-[#8c8374]">
                      Try another search.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* CLIENT DETAILS / EDIT MODAL */}
        {detailsOpen && selectedClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm">
            <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[#fffcf5] shadow-2xl">
              {/* MODAL HEADER */}
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e8dfd0] bg-[#fffcf5] p-5">
                <div>
                  <h2 className="text-lg font-bold text-[#38352d]">
                    {editingClient ? "Edit Client" : "Client Details"}
                  </h2>

                  <p className="mt-1 text-sm text-[#8c8374]">
                    {editingClient
                      ? "Update client information"
                      : "View client information"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeDetails}
                  className="rounded-lg p-2 text-[#777064] transition hover:bg-[#eee5d7]"
                >
                  <X size={20} />
                </button>
              </div>

              {/* EDIT MODE */}
              {editingClient ? (
                <form
                  onSubmit={handleSaveClient}
                  className="space-y-4 p-5"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField label="Company Name *">
                      <input
                        value={form.company}
                        onChange={(e) =>
                          setForm({ ...form, company: e.target.value })
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Contact Person *">
                      <input
                        value={form.contact}
                        onChange={(e) =>
                          setForm({ ...form, contact: e.target.value })
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Email Address *">
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) =>
                          setForm({ ...form, email: e.target.value })
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Phone Number *">
                      <input
                        value={form.phone}
                        onChange={(e) =>
                          setForm({ ...form, phone: e.target.value })
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Industry">
                      <input
                        value={form.industry}
                        onChange={(e) =>
                          setForm({ ...form, industry: e.target.value })
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Location">
                      <input
                        value={form.location}
                        onChange={(e) =>
                          setForm({ ...form, location: e.target.value })
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Assigned Employee">
                      <input
                        value={form.employee}
                        onChange={(e) =>
                          setForm({ ...form, employee: e.target.value })
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Client Status">
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            status: e.target.value as ClientStatus,
                          })
                        }
                        className="form-input"
                      >
                        <option value="Prospect">Prospect</option>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </FormField>
                  </div>

                  {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                      {error}
                    </div>
                  )}

                  <div className="flex flex-col-reverse gap-3 border-t border-[#e8dfd0] pt-4 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClient(null);
                        setError("");
                      }}
                      className="rounded-xl border border-[#e8dfd0] px-5 py-2.5 text-sm font-medium text-[#625d50] transition hover:bg-[#f5f0e6]"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={isSaving}
                      className="rounded-xl bg-[#a56b45] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#8f5938] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSaving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </form>
              ) : (
                /* VIEW MODE */
                <div className="p-5">
                  <div className="mb-5 flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eee5d7] text-[#a56b45]">
                      <Building2 size={24} />
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-[#38352d]">
                        {selectedClient.company}
                      </h3>

                      <p className="text-sm text-[#8c8374]">
                        {selectedClient.industry}
                      </p>
                    </div>
                  </div>

                  <div className="mb-5 flex items-center justify-between rounded-xl bg-[#f5f0e6] p-4">
                    <div>
                      <p className="text-xs text-[#8c8374]">
                        Total Deal Value
                      </p>

                      <p className="mt-1 text-xl font-bold text-[#38352d]">
                        {formatCurrency(selectedClient.totalDealValue)}
                      </p>
                    </div>

                    <span
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium ${getStatusStyle(
                        selectedClient.status
                      )}`}
                    >
                      {selectedClient.status}
                    </span>
                  </div>

                  <div className="space-y-4">
                    <DetailRow
                      icon={<UserRound size={17} />}
                      label="Contact Person"
                      value={selectedClient.contact}
                    />

                    <DetailRow
                      icon={<Mail size={17} />}
                      label="Email"
                      value={selectedClient.email}
                    />

                    <DetailRow
                      icon={<Phone size={17} />}
                      label="Phone"
                      value={selectedClient.phone}
                    />

                    <DetailRow
                      icon={<MapPin size={17} />}
                      label="Location"
                      value={selectedClient.location || "Not specified"}
                    />

                    <DetailRow
                      icon={<BriefcaseBusiness size={17} />}
                      label="Assigned Employee"
                      value={selectedClient.employee || "Unassigned"}
                    />

                    <DetailRow
                      icon={<Clock3 size={17} />}
                      label="Created Date"
                      value={selectedClient.createdAt}
                    />
                  </div>

                  <div className="mt-6 flex gap-3">
                    <button
                      type="button"
                      onClick={() => openEditModal(selectedClient)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#a56b45] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#8f5938]"
                    >
                      Edit Client Details
                    </button>

                    <button
                      type="button"
                      onClick={closeDetails}
                      className="rounded-xl border border-[#e8dfd0] px-4 py-3 text-sm font-medium text-[#625d50] hover:bg-[#f5f0e6]"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* INPUT STYLES */}
        <style jsx>{`
          .form-input {
            width: 100%;
            border: 1px solid #e8dfd0;
            background: white;
            border-radius: 10px;
            padding: 11px 12px;
            font-size: 14px;
            color: #38352d;
            outline: none;
            transition: border 0.2s;
          }

          .form-input:focus {
            border-color: #a56b45;
            box-shadow: 0 0 0 3px rgba(165, 107, 69, 0.08);
          }

          .form-input::placeholder {
            color: #a49a8b;
          }
        `}</style>
      </div>
    </DashboardLayout>
  );
}

/* SUMMARY CARD */

function SummaryCard({
  title,
  value,
  icon,
  subtitle,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  subtitle: string;
}) {
  return (
    <div className="rounded-2xl border border-[#e8dfd0] bg-[#fffcf5] p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-[#8c8374]">{title}</p>

          <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#38352d]">
            {value}
          </h3>

          <p className="mt-1 text-xs text-[#8c8374]">{subtitle}</p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eee5d7] text-[#a56b45]">
          {icon}
        </div>
      </div>
    </div>
  );
}

/* FORM FIELD */

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-[#625d50]">
        {label}
      </label>

      {children}
    </div>
  );
}

/* ACTION BUTTON */

function ActionButton({
  children,
  onClick,
  title,
  danger = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded-lg p-2 transition ${
        danger
          ? "text-red-500 hover:bg-red-50"
          : "text-[#777064] hover:bg-[#eee5d7] hover:text-[#a56b45]"
      }`}
    >
      {children}
    </button>
  );
}

/* DETAILS ROW */

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-[#a56b45]">{icon}</div>

      <div className="min-w-0 flex-1">
        <p className="text-xs text-[#8c8374]">{label}</p>

        <p className="mt-1 break-words text-sm font-medium text-[#38352d]">
          {value}
        </p>
      </div>
    </div>
  );
}