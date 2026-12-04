"use client";

import { Download } from "lucide-react";

interface Sale {
  name: string;
  employee: string;
  amount: string;
  status: string;
  date: string;
}

interface ExportReportButtonProps {
  sales: Sale[];
}

export default function ExportReportButton({
  sales,
}: ExportReportButtonProps) {
  const handleExport = () => {
    const headers = [
      "Client",
      "Employee",
      "Amount",
      "Status",
      "Date",
    ];

    const rows = sales.map((sale) => [
      sale.name,
      sale.employee,
      sale.amount,
      sale.status,
      sale.date,
    ]);

    const csvContent = [
      headers,
      ...rows,
    ]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `rocduert-sales-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  return (
    <button
      onClick={handleExport}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
    >
      <Download size={17} />
      Export Report
    </button>
  );
}