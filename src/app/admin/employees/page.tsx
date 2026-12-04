"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import { account } from "@/lib/appwrite";

import {
  Search,
  Plus,
  Users,
  UserCheck,
  UserX,
  TrendingUp,
  Eye,
  Pencil,
  Trash2,
  Download,
  Mail,
  Phone,
  X,
  BriefcaseBusiness,
  CalendarDays,
  Filter,
  EyeOff,
  LockKeyhole,
  UserRound,
} from "lucide-react";

type Employee = {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  role: string;
  clients: number;
  revenue: number;
  target: number;
  status: "Active" | "Inactive";
  joined: string;
  initials: string;
};

type EmployeeForm = Omit<
  Employee,
  "id" | "initials" | "clients" | "revenue" | "target"
>;

type EmployeeCredentials = {
  username: string;
  password: string;
  confirmPassword: string;
};

type EmployeeApiRecord = {
  $id: string;
  $createdAt: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  is_active: boolean;
};

type EmployeeApiResponse = {
  success: boolean;
  message: string;
  employees: EmployeeApiRecord[];
  total: number;
};

type TargetApiRecord = {
  $id: string;
  $createdAt?: string;
  employee_id: string;
  employee_name?: string;
  user_id: string;
  target_value: number;
  achieved_value?: number;
  status: string;
  start_date: string;
  end_date: string;
  target_type?: string;
};

type TargetApiResponse = {
  success: boolean;
  message?: string;
  targets: TargetApiRecord[];
  count?: number;
};

const EMPLOYEES_API = "/api/employees";
const TARGETS_API = "/api/targets";

const emptyEmployee: EmployeeForm = {
  name: "",
  email: "",
  phone: "",
  department: "Sales",
  role: "",
  status: "Active",
  joined: "",
};

const emptyCredentials: EmployeeCredentials = {
  username: "",
  password: "",
  confirmPassword: "",
};

async function readApiResponse(response: Response) {
  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      `Server returned an invalid response (${response.status}). Please check the API route.`
    );
  }
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function getPerformance(revenue: number, target: number) {
  if (!target || target <= 0) return 0;

  return Math.round((revenue / target) * 100);
}

function formatJoinedDate(date: string) {
  if (!date) return "Date not available";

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

// ==========================================
// CHECK WHETHER TARGET IS CURRENTLY ACTIVE
// ==========================================

function isCurrentActiveTarget(target: TargetApiRecord) {
  if (target.status?.toLowerCase() !== "active") {
    return false;
  }

  const now = new Date();

  const startDate = target.start_date
    ? new Date(target.start_date)
    : null;

  const endDate = target.end_date
    ? new Date(target.end_date)
    : null;

  if (
    startDate &&
    !Number.isNaN(startDate.getTime()) &&
    startDate.getTime() > now.getTime()
  ) {
    return false;
  }

  if (endDate && !Number.isNaN(endDate.getTime())) {
    // Target end date is inclusive.
    // Appwrite stores date-only values at midnight UTC.
    endDate.setUTCHours(23, 59, 59, 999);

    if (endDate.getTime() < now.getTime()) {
      return false;
    }
  }

  return true;
}

export default function AdminEmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);

  const [isLoadingEmployees, setIsLoadingEmployees] =
    useState(true);

  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");

  const [departmentFilter, setDepartmentFilter] =
    useState("All Departments");

  const [statusFilter, setStatusFilter] =
    useState("All Status");

  const [modal, setModal] = useState<
    "add" | "edit" | "view" | null
  >(null);

  const [selectedEmployee, setSelectedEmployee] =
    useState<Employee | null>(null);

  const [form, setForm] = useState<EmployeeForm>({
    ...emptyEmployee,
  });

  const [credentials, setCredentials] =
    useState<EmployeeCredentials>({
      ...emptyCredentials,
    });

  const [showPassword, setShowPassword] = useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deletingEmployeeId, setDeletingEmployeeId] =
    useState<string | null>(null);

  const [updatingStatusEmployeeId, setUpdatingStatusEmployeeId] =
    useState<string | null>(null);

  const [notice, setNotice] = useState("");

  const [formError, setFormError] = useState("");

  // ==========================================
  // FETCH EMPLOYEES AND ASSIGNED TARGETS
  // ==========================================

  const loadEmployees = useCallback(async () => {
    try {
      setIsLoadingEmployees(true);
      setLoadError("");

      const jwtResponse = await account.createJWT();

      const headers = {
        Authorization: `Bearer ${jwtResponse.jwt}`,
      };

      // Fetch Employees and Targets together.
      const [employeeResponse, targetResponse] =
        await Promise.all([
          fetch(EMPLOYEES_API, {
            method: "GET",
            headers,
            cache: "no-store",
          }),

          fetch(TARGETS_API, {
            method: "GET",
            headers,
            cache: "no-store",
          }),
        ]);

      const [employeeResult, targetResult]: [
        EmployeeApiResponse,
        TargetApiResponse
      ] = await Promise.all([
        readApiResponse(employeeResponse),
        readApiResponse(targetResponse),
      ]);

      if (
        !employeeResponse.ok ||
        !employeeResult.success
      ) {
        throw new Error(
          employeeResult.message ||
            "Unable to load employees."
        );
      }

      if (
        !targetResponse.ok ||
        !targetResult.success
      ) {
        throw new Error(
          targetResult.message ||
            "Unable to load employee targets."
        );
      }

      const allTargets = targetResult.targets || [];

      const mappedEmployees: Employee[] =
        (employeeResult.employees || []).map((item) => {
          // Find targets assigned to this employee.
          // API employee_id matches Employees table $id.

          const employeeTargets = allTargets
            .filter(
              (target) =>
                target.employee_id === item.$id &&
                isCurrentActiveTarget(target)
            )
            .sort((a, b) => {
              const dateA = new Date(
                a.$createdAt || a.start_date || 0
              ).getTime();

              const dateB = new Date(
                b.$createdAt || b.start_date || 0
              ).getTime();

              return dateB - dateA;
            });

          // Use the latest currently active assigned target.
          const assignedTarget = employeeTargets[0];

          const actualTarget = assignedTarget
            ? Number(assignedTarget.target_value) || 0
            : 0;

          return {
            id: item.$id,
            name: item.full_name,
            email: item.email,
            phone: item.phone || "",
            department: item.department || "",
            role: item.designation || "",
            clients: 0,
            revenue: 0,
            target: actualTarget,
            status: item.is_active ? "Active" : "Inactive",
            joined: item.$createdAt || "",
            initials: getInitials(item.full_name),
          };
        });

      setEmployees(mappedEmployees);

      // Keep the currently opened Employee Details modal updated.
      setSelectedEmployee((previous) => {
        if (!previous) return previous;

        return (
          mappedEmployees.find(
            (employee) => employee.id === previous.id
          ) || null
        );
      });
    } catch (error) {
      console.error("EMPLOYEE FETCH ERROR:", error);

      setLoadError(
        error instanceof Error
          ? error.message
          : "Unable to load employees."
      );
    } finally {
      setIsLoadingEmployees(false);
    }
  }, []);

  // LINT FIX: Defer the initial fetch outside the synchronous effect.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadEmployees();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadEmployees]);

  // ==========================================
  // AUTO DISMISS NOTIFICATION
  // ==========================================

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => {
      setNotice("");
    }, 3000);

    return () => clearTimeout(timer);
  }, [notice]);

  // ==========================================
  // SEARCH AND FILTERS
  // ==========================================

  const filteredEmployees = useMemo(() => {
    return employees.filter((employee) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        employee.name.toLowerCase().includes(searchText) ||
        employee.email.toLowerCase().includes(searchText) ||
        employee.role.toLowerCase().includes(searchText);

      const matchesDepartment =
        departmentFilter === "All Departments" ||
        employee.department === departmentFilter;

      const matchesStatus =
        statusFilter === "All Status" ||
        employee.status === statusFilter;

      return (
        matchesSearch &&
        matchesDepartment &&
        matchesStatus
      );
    });
  }, [
    employees,
    search,
    departmentFilter,
    statusFilter,
  ]);

  // ==========================================
  // SUMMARY VALUES
  // ==========================================

  const totalEmployees = employees.length;

  const activeEmployees = employees.filter(
    (employee) => employee.status === "Active"
  ).length;

  const inactiveEmployees = employees.filter(
    (employee) => employee.status === "Inactive"
  ).length;

  const avgPerformance =
    employees.length > 0
      ? Math.round(
          employees.reduce(
            (sum, employee) =>
              sum +
              getPerformance(
                employee.revenue,
                employee.target
              ),
            0
          ) / employees.length
        )
      : 0;

  // ==========================================
  // OPEN ADD MODAL
  // ==========================================

  const openAddModal = () => {
    setForm({ ...emptyEmployee });
    setCredentials({ ...emptyCredentials });
    setSelectedEmployee(null);
    setFormError("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setModal("add");
  };

  // ==========================================
  // OPEN EDIT MODAL
  // ==========================================

  const openEditModal = (employee: Employee) => {
    setSelectedEmployee(employee);

    setForm({
      name: employee.name,
      email: employee.email,
      phone: employee.phone,
      department: employee.department,
      role: employee.role,
      status: employee.status,
      joined: employee.joined
        ? employee.joined.slice(0, 10)
        : "",
    });

    setFormError("");
    setModal("edit");
  };

  // ==========================================
  // OPEN VIEW MODAL
  // ==========================================

  const openViewModal = (employee: Employee) => {
    setSelectedEmployee(employee);
    setModal("view");
  };

  // ==========================================
  // CLOSE MODAL
  // ==========================================

  const closeModal = () => {
    if (isSubmitting) return;

    setModal(null);
    setSelectedEmployee(null);
    setFormError("");
    setCredentials({ ...emptyCredentials });
  };

  // ==========================================
  // CREATE EMPLOYEE ACCOUNT
  // ==========================================

  const createEmployeeAccount = async () => {
    const username = credentials.username
      .trim()
      .toLowerCase();

    const password = credentials.password;

    if (!username || !password) {
      throw new Error(
        "Please enter username and password."
      );
    }

    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
      throw new Error(
        "Username must be 3-30 characters. Letters, numbers, dots, underscores and hyphens are allowed."
      );
    }

    if (password.length < 8) {
      throw new Error(
        "Password must contain at least 8 characters."
      );
    }

    if (password !== credentials.confirmPassword) {
      throw new Error("Passwords do not match.");
    }

    const jwtResponse = await account.createJWT();

    const response = await fetch(EMPLOYEES_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${jwtResponse.jwt}`,
      },
      body: JSON.stringify({
        full_name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        username,
        password,
        phone: form.phone.trim(),
        department: form.department,
        designation: form.role.trim(),
      }),
    });

    const result = await readApiResponse(response);

    if (!response.ok || !result.success) {
      throw new Error(
        result.message ||
          "Unable to create employee account."
      );
    }

    return result;
  };

  // ==========================================
  // UPDATE EMPLOYEE ACCOUNT
  // ==========================================

  const updateEmployeeAccount = async () => {
    if (!selectedEmployee) {
      throw new Error("Please select an employee.");
    }

    const jwtResponse = await account.createJWT();

    const response = await fetch(EMPLOYEES_API, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${jwtResponse.jwt}`,
      },
      body: JSON.stringify({
        employeeId: selectedEmployee.id,
        full_name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        department: form.department,
        designation: form.role.trim(),
        is_active: form.status === "Active",
      }),
    });

    const result = await readApiResponse(response);

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Unable to update employee."
      );
    }

    return result;
  };

  // ==========================================
  // SAVE EMPLOYEE
  // ==========================================

  const handleSaveEmployee = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setFormError("");

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.role.trim()
    ) {
      setFormError(
        "Please fill in all required fields."
      );
      return;
    }

    const duplicateEmail = employees.some(
      (employee) =>
        employee.email.toLowerCase() ===
          form.email.trim().toLowerCase() &&
        employee.id !== selectedEmployee?.id
    );

    if (duplicateEmail) {
      setFormError(
        "An employee with this email already exists in this list."
      );
      return;
    }

    if (modal === "edit" && selectedEmployee) {
      try {
        setIsSubmitting(true);

        await updateEmployeeAccount();

        setModal(null);
        setSelectedEmployee(null);

        setNotice("Employee updated successfully.");

        await loadEmployees();
      } catch (error) {
        console.error("EMPLOYEE UPDATE ERROR:", error);

        setFormError(
          error instanceof Error
            ? error.message
            : "Unable to update employee. Please try again."
        );
      } finally {
        setIsSubmitting(false);
      }

      return;
    }

    if (modal === "add") {
      try {
        setIsSubmitting(true);

        await createEmployeeAccount();

        setModal(null);
        setSelectedEmployee(null);
        setCredentials({ ...emptyCredentials });
        setForm({ ...emptyEmployee });

        setNotice(
          "Employee account created successfully!"
        );

        await loadEmployees();
      } catch (error) {
        console.error("EMPLOYEE CREATE ERROR:", error);

        setFormError(
          error instanceof Error
            ? error.message
            : "Unable to create employee. Please try again."
        );
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  // ==========================================
  // DELETE EMPLOYEE
  // ==========================================

  const handleDeleteEmployee = async (
    employee: Employee
  ) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete ${employee.name}?\n\nThis will delete the employee login account and employee record. This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingEmployeeId(employee.id);
      setLoadError("");

      const jwtResponse = await account.createJWT();

      const response = await fetch(EMPLOYEES_API, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({
          employeeId: employee.id,
        }),
      });

      const result = await readApiResponse(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to delete employee."
        );
      }

      if (selectedEmployee?.id === employee.id) {
        setModal(null);
        setSelectedEmployee(null);
      }

      setNotice(
        `${employee.name} deleted successfully.`
      );

      await loadEmployees();
    } catch (error) {
      console.error("EMPLOYEE DELETE ERROR:", error);

      setNotice(
        error instanceof Error
          ? error.message
          : "Unable to delete employee. Please try again."
      );
    } finally {
      setDeletingEmployeeId(null);
    }
  };

  // ==========================================
  // CHANGE EMPLOYEE STATUS
  // ==========================================

  const toggleEmployeeStatus = async (
    employee: Employee
  ) => {
    if (
      updatingStatusEmployeeId !== null ||
      deletingEmployeeId !== null
    ) {
      return;
    }

    const newStatus =
      employee.status === "Active"
        ? "Inactive"
        : "Active";

    try {
      setUpdatingStatusEmployeeId(employee.id);
      setNotice("");

      const jwtResponse = await account.createJWT();

      const response = await fetch(EMPLOYEES_API, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtResponse.jwt}`,
        },
        body: JSON.stringify({
          employeeId: employee.id,
          is_active: newStatus === "Active",
        }),
      });

      const result = await readApiResponse(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            "Unable to update employee status."
        );
      }

      await loadEmployees();

      setNotice(
        `${employee.name} is now ${newStatus}.`
      );
    } catch (error) {
      console.error("EMPLOYEE STATUS UPDATE ERROR:", error);

      setNotice(
        error instanceof Error
          ? error.message
          : "Unable to update employee status. Please try again."
      );
    } finally {
      setUpdatingStatusEmployeeId(null);
    }
  };

  // ==========================================
  // EXPORT EMPLOYEE DATA TO CSV
  // ==========================================

  const exportEmployees = () => {
    if (filteredEmployees.length === 0) {
      setNotice("No employees available to export.");
      return;
    }

    const headers = [
      "Name",
      "Email",
      "Phone",
      "Department",
      "Role",
      "Clients",
      "Revenue",
      "Target",
      "Performance",
      "Status",
      "Joined",
    ];

    const escapeCSV = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;

    const rows = filteredEmployees.map((employee) => [
      employee.name,
      employee.email,
      employee.phone,
      employee.department,
      employee.role,
      employee.clients,
      employee.revenue,
      employee.target,
      `${getPerformance(
        employee.revenue,
        employee.target
      )}%`,
      employee.status,
      formatJoinedDate(employee.joined),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCSV).join(","))
      .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "rocduert-employees.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    setNotice("Employee CSV exported successfully.");
  };

  // ==========================================
  // PERFORMANCE COLOR
  // ==========================================

  const performanceColor = (performance: number) => {
    if (performance >= 100) return "#65836C";
    if (performance >= 75) return "#A97048";
    return "#C48B48";
  };

  const inputStyle =
    "w-full rounded-xl border border-[#E8DED3] bg-[#FFFCF9] px-3.5 py-2.5 text-sm text-[#3D3027] outline-none transition focus:border-[#A97048] focus:ring-2 focus:ring-[#A97048]/10";

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-[#FAF7F3] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">

          {/* Header */}

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#30251E]">
                Employees
              </h1>

              <p className="mt-1 text-sm text-[#88796E]">
                Manage your team, employee details and performance.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={exportEmployees}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5D8CB] bg-white px-4 py-2.5 text-sm font-semibold text-[#75553E] transition hover:bg-[#F5EDE6]"
              >
                <Download size={17} />
                Export
              </button>

              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-2 rounded-xl bg-[#A97048] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#925D3B]"
              >
                <Plus size={17} />
                Add Employee
              </button>
            </div>
          </div>

          {/* Toast Notification */}

          {notice && (
            <div className="flex items-center justify-between rounded-xl border border-[#D9E5D8] bg-[#EFF5EE] px-4 py-3 text-sm font-medium text-[#53745A]">
              <span>{notice}</span>

              <button
                onClick={() => setNotice("")}
                aria-label="Close notification"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Loading Error */}

          {loadError && (
            <div className="flex flex-col gap-3 rounded-xl border border-[#E9CFC7] bg-[#FFF3F0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#A34E3C]">
                {loadError}
              </p>

              <button
                onClick={loadEmployees}
                disabled={isLoadingEmployees}
                className="text-sm font-semibold text-[#A34E3C] hover:underline disabled:opacity-50"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Summary Cards */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total Employees",
                value: totalEmployees,
                icon: Users,
                bg: "#F3E8DE",
                color: "#A97048",
              },
              {
                label: "Active Employees",
                value: activeEmployees,
                icon: UserCheck,
                bg: "#EAF1E8",
                color: "#63806A",
              },
              {
                label: "Inactive Employees",
                value: inactiveEmployees,
                icon: UserX,
                bg: "#F5E8E5",
                color: "#B87565",
              },
              {
                label: "Avg. Performance",
                value: `${avgPerformance}%`,
                icon: TrendingUp,
                bg: "#F3EBDD",
                color: "#A88743",
              },
            ].map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-[#EAE1D8] bg-white p-5 shadow-[0_2px_10px_rgba(70,45,25,0.03)]"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-[#897A6D]">
                        {card.label}
                      </p>

                      <h2 className="mt-2 text-2xl font-bold text-[#352820]">
                        {card.value}
                      </h2>
                    </div>

                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: card.bg,
                        color: card.color,
                      }}
                    >
                      <Icon size={21} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Employee Table */}

          <div className="overflow-hidden rounded-2xl border border-[#EAE1D8] bg-white shadow-[0_2px_10px_rgba(70,45,25,0.03)]">

            {/* Filters */}

            <div className="flex flex-col gap-3 border-b border-[#EFE8E0] p-4 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A39486]"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search employees..."
                  className="w-full rounded-xl border border-[#EAE1D8] bg-[#FFFCFA] py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#A97048] focus:ring-2 focus:ring-[#A97048]/10"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="relative">
                  <Filter
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9B8878]"
                  />

                  <select
                    value={departmentFilter}
                    onChange={(e) =>
                      setDepartmentFilter(e.target.value)
                    }
                    className="appearance-none rounded-xl border border-[#EAE1D8] bg-white py-2.5 pl-9 pr-8 text-sm text-[#6B5544] outline-none focus:border-[#A97048]"
                  >
                    <option>All Departments</option>
                    <option>Sales</option>
                    <option>Marketing</option>
                    <option>Support</option>
                    <option>HR</option>
                    <option>Finance</option>
                  </select>
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-[#EAE1D8] bg-white px-3 py-2.5 text-sm text-[#6B5544] outline-none focus:border-[#A97048]"
                >
                  <option>All Status</option>
                  <option>Active</option>
                  <option>Inactive</option>
                </select>
              </div>
            </div>

            {/* Table */}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead className="bg-[#FAF7F3]">
                  <tr className="text-xs font-semibold uppercase tracking-wide text-[#89796D]">
                    <th className="px-5 py-4">Employee</th>
                    <th className="px-5 py-4">Department</th>
                    <th className="px-5 py-4">Clients</th>
                    <th className="px-5 py-4">Revenue</th>
                    <th className="px-5 py-4">Performance</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#F0EAE3]">

                  {isLoadingEmployees && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-16 text-center"
                      >
                        <div className="flex flex-col items-center gap-3">
                          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E8DED3] border-t-[#A97048]" />

                          <p className="text-sm text-[#897A6D]">
                            Loading employees...
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}

                  {!isLoadingEmployees &&
                    filteredEmployees.map((employee) => {
                      const performance = getPerformance(
                        employee.revenue,
                        employee.target
                      );

                      const isDeleting =
                        deletingEmployeeId === employee.id;

                      const isUpdatingStatus =
                        updatingStatusEmployeeId === employee.id;

                      return (
                        <tr
                          key={employee.id}
                          className="transition hover:bg-[#FFFCFA]"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2E6DC] text-sm font-bold text-[#A97048]">
                                {employee.initials}
                              </div>

                              <div>
                                <p className="text-sm font-semibold text-[#44352A]">
                                  {employee.name}
                                </p>

                                <p className="mt-0.5 text-xs text-[#958579]">
                                  {employee.email}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <span className="rounded-lg bg-[#F5EDE6] px-2.5 py-1 text-xs font-medium text-[#8E6245]">
                              {employee.department}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-sm font-medium text-[#514338]">
                            {employee.clients}
                          </td>

                          <td className="px-5 py-4 text-sm font-semibold text-[#554131]">
                            {formatCurrency(employee.revenue)}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#F0E9E2]">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${Math.min(
                                      performance,
                                      100
                                    )}%`,
                                    backgroundColor:
                                      performanceColor(performance),
                                  }}
                                />
                              </div>

                              <span
                                className="text-xs font-semibold"
                                style={{
                                  color: performanceColor(performance),
                                }}
                              >
                                {performance}%
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <button
                              onClick={() =>
                                toggleEmployeeStatus(employee)
                              }
                              disabled={
                                updatingStatusEmployeeId !== null ||
                                deletingEmployeeId !== null
                              }
                              title="Click to change status"
                              className={`inline-flex min-w-[82px] items-center justify-center gap-2 rounded-full px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                employee.status === "Active"
                                  ? "bg-[#EAF1E8] text-[#5D7D63] hover:bg-[#DDE9DA]"
                                  : "bg-[#F5E8E5] text-[#B87565] hover:bg-[#F0DCD7]"
                              }`}
                            >
                              {isUpdatingStatus ? (
                                <>
                                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                                  Updating
                                </>
                              ) : (
                                employee.status
                              )}
                            </button>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() =>
                                  openViewModal(employee)
                                }
                                disabled={
                                  updatingStatusEmployeeId !== null ||
                                  deletingEmployeeId !== null
                                }
                                title="View Employee Details"
                                aria-label="View employee details"
                                className="rounded-lg p-2 text-[#8D7865] transition hover:bg-[#F5EDE6] hover:text-[#A97048] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Eye size={16} />
                              </button>

                              <button
                                onClick={() =>
                                  handleDeleteEmployee(employee)
                                }
                                disabled={
                                  deletingEmployeeId !== null ||
                                  updatingStatusEmployeeId !== null
                                }
                                title="Delete Employee"
                                aria-label="Delete employee"
                                className="rounded-lg p-2 text-[#B77A6D] transition hover:bg-[#F8EAE7] hover:text-[#A34E3C] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {isDeleting ? (
                                  <span className="block h-4 w-4 animate-spin rounded-full border-2 border-[#B77A6D]/30 border-t-[#A34E3C]" />
                                ) : (
                                  <Trash2 size={16} />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>

              {!isLoadingEmployees &&
                !loadError &&
                filteredEmployees.length === 0 && (
                  <div className="px-6 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3E8DE] text-[#A97048]">
                      <Users size={22} />
                    </div>

                    <h3 className="mt-3 font-semibold text-[#46352A]">
                      No employees found
                    </h3>

                    <p className="mt-1 text-sm text-[#958579]">
                      Try changing your search or filters.
                    </p>

                    <button
                      onClick={() => {
                        setSearch("");
                        setDepartmentFilter("All Departments");
                        setStatusFilter("All Status");
                      }}
                      className="mt-4 text-sm font-semibold text-[#A97048] hover:underline"
                    >
                      Clear filters
                    </button>
                  </div>
                )}
            </div>

            {/* Footer */}

            <div className="flex flex-col justify-between gap-2 border-t border-[#EFE8E0] bg-[#FFFCFA] px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-sm text-[#897A6D]">
                Showing{" "}
                <span className="font-semibold text-[#544336]">
                  {filteredEmployees.length}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-[#544336]">
                  {employees.length}
                </span>{" "}
                employees
              </p>

              <button
                onClick={openAddModal}
                className="text-sm font-semibold text-[#A97048] transition hover:text-[#925D3B]"
              >
                + Add another employee
              </button>
            </div>
          </div>
        </div>

        {/* Add / Edit Employee Modal */}

        {(modal === "add" || modal === "edit") && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#21180F]/50 p-4 backdrop-blur-sm">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">

              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EFE5DC] bg-white px-6 py-4">
                <div>
                  <h2 className="text-lg font-bold text-[#382B23]">
                    {modal === "add"
                      ? "Add Employee"
                      : "Edit Employee"}
                  </h2>

                  <p className="mt-1 text-xs text-[#938276]">
                    {modal === "add"
                      ? "Create employee details and login credentials."
                      : "Update the employee details below."}
                  </p>
                </div>

                <button
                  onClick={closeModal}
                  disabled={isSubmitting}
                  className="rounded-lg p-2 text-[#8B7766] transition hover:bg-[#F5EDE6] disabled:opacity-50"
                  aria-label="Close modal"
                >
                  <X size={19} />
                </button>
              </div>

              <form
                onSubmit={handleSaveEmployee}
                className="space-y-5 p-6"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#594638]">
                      Full Name *
                    </label>

                    <input
                      required
                      value={form.name}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      placeholder="Employee name"
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#594638]">
                      Email *
                    </label>

                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      placeholder="employee@rocduert.com"
                      className={inputStyle}
                    />
                  </div>

                  {modal === "add" && (
                    <>
                      <div>
                        <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-[#594638]">
                          <UserRound size={15} />
                          Username *
                        </label>

                        <input
                          required
                          autoComplete="off"
                          value={credentials.username}
                          onChange={(e) =>
                            setCredentials((prev) => ({
                              ...prev,
                              username: e.target.value
                                .toLowerCase()
                                .replace(/\s/g, ""),
                            }))
                          }
                          placeholder="e.g. arjun.menon"
                          className={inputStyle}
                        />

                        <p className="mt-1 text-[11px] text-[#A08F80]">
                          3-30 characters. Letters, numbers, dot, underscore and hyphen.
                        </p>
                      </div>

                      <div>
                        <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-[#594638]">
                          <LockKeyhole size={15} />
                          Password *
                        </label>

                        <div className="relative">
                          <input
                            required
                            type={
                              showPassword ? "text" : "password"
                            }
                            autoComplete="new-password"
                            value={credentials.password}
                            onChange={(e) =>
                              setCredentials((prev) => ({
                                ...prev,
                                password: e.target.value,
                              }))
                            }
                            placeholder="Minimum 8 characters"
                            className={`${inputStyle} pr-11`}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setShowPassword((prev) => !prev)
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B8878]"
                            aria-label={
                              showPassword
                                ? "Hide password"
                                : "Show password"
                            }
                          >
                            {showPassword ? (
                              <EyeOff size={17} />
                            ) : (
                              <Eye size={17} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1.5 flex items-center gap-2 text-sm font-medium text-[#594638]">
                          <LockKeyhole size={15} />
                          Confirm Password *
                        </label>

                        <div className="relative">
                          <input
                            required
                            type={
                              showConfirmPassword
                                ? "text"
                                : "password"
                            }
                            autoComplete="new-password"
                            value={credentials.confirmPassword}
                            onChange={(e) =>
                              setCredentials((prev) => ({
                                ...prev,
                                confirmPassword: e.target.value,
                              }))
                            }
                            placeholder="Re-enter password"
                            className={`${inputStyle} pr-11`}
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setShowConfirmPassword(
                                (prev) => !prev
                              )
                            }
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B8878]"
                            aria-label={
                              showConfirmPassword
                                ? "Hide confirm password"
                                : "Show confirm password"
                            }
                          >
                            {showConfirmPassword ? (
                              <EyeOff size={17} />
                            ) : (
                              <Eye size={17} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-2 rounded-xl border border-[#E8DED3] bg-[#FAF7F3] px-4 py-3 text-xs leading-5 text-[#806B59]">
                        Login credentials will be used by the employee to access the Rocduert employee dashboard. The password is sent securely to the server and is not saved in the employee profile.
                      </div>
                    </>
                  )}

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#594638]">
                      Phone *
                    </label>

                    <input
                      required
                      type="tel"
                      value={form.phone}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      placeholder="+91 XXXXX XXXXX"
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#594638]">
                      Department
                    </label>

                    <select
                      value={form.department}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          department: e.target.value,
                        }))
                      }
                      className={inputStyle}
                    >
                      <option>Sales</option>
                      <option>Marketing</option>
                      <option>Support</option>
                      <option>HR</option>
                      <option>Finance</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#594638]">
                      Designation *
                    </label>

                    <input
                      required
                      value={form.role}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          role: e.target.value,
                        }))
                      }
                      placeholder="e.g. Sales Executive"
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#594638]">
                      Joined Date
                    </label>

                    <input
                      type="date"
                      value={form.joined}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          joined: e.target.value,
                        }))
                      }
                      className={inputStyle}
                    />
                  </div>

                  {modal === "edit" && (
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-[#594638]">
                        Status
                      </label>

                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            status: e.target.value as
                              | "Active"
                              | "Inactive",
                          }))
                        }
                        className={inputStyle}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                  )}
                </div>

                {formError && (
                  <div className="rounded-xl border border-[#E9CFC7] bg-[#FFF3F0] px-4 py-3 text-sm text-[#A34E3C]">
                    {formError}
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-[#EFE5DC] pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={isSubmitting}
                    className="rounded-xl border border-[#E5D8CB] px-4 py-2.5 text-sm font-semibold text-[#75553E] transition hover:bg-[#F5EDE6] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#A97048] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#925D3B] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        {modal === "edit"
                          ? "Saving Changes..."
                          : "Creating Account..."}
                      </>
                    ) : modal === "add" ? (
                      "Create Employee Account"
                    ) : (
                      "Save Changes"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Employee Details Modal */}

        {modal === "view" && selectedEmployee && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#21180F]/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">

              <div className="flex items-center justify-between border-b border-[#EFE5DC] px-6 py-4">
                <h2 className="text-lg font-bold text-[#382B23]">
                  Employee Details
                </h2>

                <button
                  onClick={closeModal}
                  className="rounded-lg p-2 text-[#8B7766] transition hover:bg-[#F5EDE6]"
                  aria-label="Close details"
                >
                  <X size={19} />
                </button>
              </div>

              <div className="p-6">

                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F2E6DC] text-xl font-bold text-[#A97048]">
                    {selectedEmployee.initials}
                  </div>

                  <div>
                    <h3 className="text-xl font-bold text-[#382B23]">
                      {selectedEmployee.name}
                    </h3>

                    <p className="mt-1 text-sm text-[#8D7C6E]">
                      {selectedEmployee.role}
                    </p>

                    <span
                      className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        selectedEmployee.status === "Active"
                          ? "bg-[#EAF1E8] text-[#5D7D63]"
                          : "bg-[#F5E8E5] text-[#B87565]"
                      }`}
                    >
                      {selectedEmployee.status}
                    </span>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FAF7F3] p-4">
                    <p className="text-xs text-[#907F70]">
                      Revenue
                    </p>

                    <p className="mt-1 font-bold text-[#594333]">
                      {formatCurrency(selectedEmployee.revenue)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#FAF7F3] p-4">
                    <p className="text-xs text-[#907F70]">
                      Target
                    </p>

                    <p className="mt-1 font-bold text-[#594333]">
                      {formatCurrency(selectedEmployee.target)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#FAF7F3] p-4">
                    <p className="text-xs text-[#907F70]">
                      Clients
                    </p>

                    <p className="mt-1 font-bold text-[#594333]">
                      {selectedEmployee.clients}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#FAF7F3] p-4">
                    <p className="text-xs text-[#907F70]">
                      Performance
                    </p>

                    <p className="mt-1 font-bold text-[#A97048]">
                      {getPerformance(
                        selectedEmployee.revenue,
                        selectedEmployee.target
                      )}
                      %
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  <div className="flex items-center gap-3 text-sm text-[#675545]">
                    <Mail
                      size={16}
                      className="text-[#A97048]"
                    />
                    {selectedEmployee.email}
                  </div>

                  <div className="flex items-center gap-3 text-sm text-[#675545]">
                    <Phone
                      size={16}
                      className="text-[#A97048]"
                    />
                    {selectedEmployee.phone || "No phone number"}
                  </div>

                  <div className="flex items-center gap-3 text-sm text-[#675545]">
                    <BriefcaseBusiness
                      size={16}
                      className="text-[#A97048]"
                    />
                    {selectedEmployee.department}
                  </div>

                  <div className="flex items-center gap-3 text-sm text-[#675545]">
                    <CalendarDays
                      size={16}
                      className="text-[#A97048]"
                    />
                    Joined{" "}
                    {formatJoinedDate(selectedEmployee.joined)}
                  </div>
                </div>

                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() =>
                      openEditModal(selectedEmployee)
                    }
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#A97048] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#925D3B]"
                  >
                    <Pencil size={16} />
                    Edit Employee
                  </button>

                  <button
                    onClick={closeModal}
                    className="rounded-xl border border-[#E5D8CB] px-4 py-2.5 text-sm font-semibold text-[#75553E] transition hover:bg-[#F5EDE6]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}