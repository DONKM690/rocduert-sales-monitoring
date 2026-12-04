"use client";

import {
  ArrowRight,
  ArrowUpRight,
  MoreHorizontal,
  Users,
  Trophy,
} from "lucide-react";

const employees = [
  {
    id: 1,
    name: "Arjun Menon",
    email: "arjun@rocduert.com",
    initials: "AM",
    avatar: "#E8F0FC",
    avatarText: "#5478C8",
    clients: 42,
    deals: 18,
    achieved: 92000,
    target: 100000,
    status: "On Track",
  },
  {
    id: 2,
    name: "Sarah Thomas",
    email: "sarah@rocduert.com",
    initials: "ST",
    avatar: "#F0EAFB",
    avatarText: "#8B72C9",
    clients: 36,
    deals: 15,
    achieved: 85000,
    target: 100000,
    status: "On Track",
  },
  {
    id: 3,
    name: "Rahul Nair",
    email: "rahul@rocduert.com",
    initials: "RN",
    avatar: "#E8F5EF",
    avatarText: "#65A987",
    clients: 29,
    deals: 11,
    achieved: 62000,
    target: 100000,
    status: "Needs Focus",
  },
  {
    id: 4,
    name: "Anjali Kumar",
    email: "anjali@rocduert.com",
    initials: "AK",
    avatar: "#FFF1E5",
    avatarText: "#D99452",
    clients: 51,
    deals: 24,
    achieved: 118000,
    target: 100000,
    status: "Exceeded",
  },
  {
    id: 5,
    name: "Vishnu Raj",
    email: "vishnu@rocduert.com",
    initials: "VR",
    avatar: "#FCEAF1",
    avatarText: "#C66E95",
    clients: 31,
    deals: 13,
    achieved: 76000,
    target: 100000,
    status: "On Track",
  },
];

const formatCurrency = (value: number) =>
  `₹${value.toLocaleString("en-IN")}`;

const statusStyles: Record<string, string> = {
  "On Track": "bg-[#EEF3FC] text-[#5478C8]",
  "Needs Focus": "bg-[#FFF5E2] text-[#C38B28]",
  Exceeded: "bg-[#EAF5EE] text-[#65A987]",
};

export default function EmployeeTable() {
  const totalRevenue = employees.reduce(
    (total, employee) => total + employee.achieved,
    0
  );

  return (
    <section className="min-w-0 overflow-hidden rounded-[22px] border border-[#E9E5DC] bg-white shadow-[0_4px_20px_rgba(32,44,64,0.04)]">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#F0EEE9] px-4 py-4 sm:px-6 sm:py-5">

        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FC]">
            <Users size={18} className="text-[#5478C8]" />
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold tracking-tight text-[#202C40] sm:text-[17px]">
              Employee Performance
            </h2>

            <p className="mt-1 text-[11px] text-[#939BAB] sm:text-[12px]">
              Team sales achievements & progress
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Employee table options"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E9E5DC] bg-[#FAFAF8] text-[#687386] transition hover:bg-[#F1F4F8] hover:text-[#202C40]"
        >
          <MoreHorizontal size={18} />
        </button>
      </div>

      {/* Team Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">

        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F4F8]">
            <Users size={18} className="text-[#687386]" />
          </div>

          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-[#202C40]">
              {employees.length} Team Members
            </p>

            <p className="mt-0.5 text-[11px] text-[#939BAB]">
              Individual performance overview
            </p>
          </div>
        </div>

        {/* Team Revenue */}
        <div className="flex items-center gap-2.5 rounded-xl border border-[#E9F1E9] bg-[#F4F9F5] px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E5F1E8]">
            <Trophy size={15} className="text-[#65A987]" />
          </div>

          <div>
            <p className="text-[10px] text-[#939BAB]">
              Team Revenue
            </p>

            <p className="mt-0.5 text-[12px] font-bold text-[#65A987]">
              {formatCurrency(totalRevenue)}
            </p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="w-full overflow-x-auto overscroll-x-contain">
        <table className="w-full min-w-[790px] border-collapse text-left">

          {/* Table Header */}
          <thead>
            <tr className="border-y border-[#F0EEE9] bg-[#FAFAF8]">
              <th className="px-5 py-3.5 text-[10px] font-semibold uppercase tracking-[0.8px] text-[#939BAB] sm:px-6">
                Employee
              </th>

              <th className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.8px] text-[#939BAB]">
                Clients
              </th>

              <th className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.8px] text-[#939BAB]">
                Deals Closed
              </th>

              <th className="px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.8px] text-[#939BAB]">
                Revenue
              </th>

              <th className="min-w-[175px] px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[0.8px] text-[#939BAB]">
                Target Progress
              </th>

              <th className="px-5 py-3.5 text-[10px] font-semibold uppercase tracking-[0.8px] text-[#939BAB] sm:px-6">
                Status
              </th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody>
            {employees.map((employee) => {
              const percentage = Math.round(
                (employee.achieved / employee.target) * 100
              );

              const progressWidth = Math.min(percentage, 100);

              const progressColor =
                percentage >= 100
                  ? "#65A987"
                  : percentage >= 75
                    ? "#5478C8"
                    : "#D9A441";

              return (
                <tr
                  key={employee.id}
                  className="border-b border-[#F0EEE9] transition-colors hover:bg-[#FAFAF8] last:border-b-0"
                >
                  {/* Employee */}
                  <td className="px-5 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold"
                        style={{
                          backgroundColor: employee.avatar,
                          color: employee.avatarText,
                        }}
                      >
                        {employee.initials}
                      </div>

                      <div className="min-w-0">
                        <p className="whitespace-nowrap text-[12px] font-semibold text-[#202C40]">
                          {employee.name}
                        </p>

                        <p className="mt-1 whitespace-nowrap text-[10px] text-[#939BAB]">
                          {employee.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Clients */}
                  <td className="px-4 py-4">
                    <span className="text-[12px] font-semibold text-[#405069]">
                      {employee.clients}
                    </span>
                  </td>

                  {/* Deals */}
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12px] font-semibold text-[#405069]">
                        {employee.deals}
                      </span>

                      <ArrowUpRight
                        size={12}
                        className="text-[#65A987]"
                      />
                    </div>
                  </td>

                  {/* Revenue */}
                  <td className="px-4 py-4">
                    <p className="whitespace-nowrap text-[12px] font-semibold text-[#202C40]">
                      {formatCurrency(employee.achieved)}
                    </p>
                  </td>

                  {/* Target Progress */}
                  <td className="px-4 py-4">
                    <div className="w-full max-w-[155px]">

                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#405069]">
                          {percentage}%
                        </span>

                        <span className="whitespace-nowrap text-[10px] text-[#939BAB]">
                          {formatCurrency(employee.target)}
                        </span>
                      </div>

                      <div className="h-[6px] w-full overflow-hidden rounded-full bg-[#F0F2F5]">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${progressWidth}%`,
                            backgroundColor: progressColor,
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Status */}
                  <td className="px-5 py-4 sm:px-6">
                    <span
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[employee.status]}`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {employee.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EEE9] px-4 py-4 sm:px-6">

        <p className="text-[11px] text-[#939BAB]">
          Showing {employees.length} of {employees.length} employees
        </p>

        <button
          type="button"
          className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5478C8] transition hover:text-[#4166B5]"
        >
          View All Employees

          <ArrowRight
            size={14}
            className="transition-transform group-hover:translate-x-1"
          />
        </button>
      </div>
    </section>
  );
}