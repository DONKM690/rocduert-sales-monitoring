"use client";

import {
  ArrowRight,
  BriefcaseBusiness,
  MoreHorizontal,
  TrendingUp,
} from "lucide-react";

const pipelineData = [
  {
    name: "New Leads",
    count: 128,
    value: 1280000,
    percentage: 100,
    color: "#94A3B8",
    background: "#EEF1F5",
  },
  {
    name: "Contacted",
    count: 96,
    value: 960000,
    percentage: 75,
    color: "#60A5FA",
    background: "#EDF4FD",
  },
  {
    name: "Qualified",
    count: 72,
    value: 720000,
    percentage: 56,
    color: "#818CF8",
    background: "#F0F0FE",
  },
  {
    name: "Proposal Sent",
    count: 48,
    value: 480000,
    percentage: 38,
    color: "#A78BFA",
    background: "#F5F0FD",
  },
  {
    name: "Negotiation",
    count: 32,
    value: 320000,
    percentage: 25,
    color: "#D9A441",
    background: "#FFF6E6",
  },
  {
    name: "Closed Won",
    count: 24,
    value: 240000,
    percentage: 19,
    color: "#65A987",
    background: "#EAF5EE",
  },
];

const formatCurrency = (value: number) => {
  return `₹${(value / 100000).toFixed(1)}L`;
};

export default function PipelineChart() {
  return (
    <section className="relative min-w-0 overflow-hidden rounded-[22px] border border-[#E9E5DC] bg-white p-5 shadow-[0_4px_20px_rgba(32,44,64,0.04)] sm:p-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-3">

        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EEFC]">
            <BriefcaseBusiness size={18} className="text-[#8874C9]" />
          </div>

          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold tracking-tight text-[#202C40] sm:text-[17px]">
              Sales Pipeline
            </h2>

            <p className="mt-1 text-[12px] text-[#939BAB]">
              Opportunities by sales stage
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="More pipeline options"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E9E5DC] bg-[#FAFAF8] text-[#687386] transition hover:bg-[#F1F4F8] hover:text-[#202C40]"
        >
          <MoreHorizontal size={18} />
        </button>
      </div>

      {/* Summary Card */}
      <div className="mt-6 rounded-[16px] border border-[#E8EDF6] bg-gradient-to-br from-[#F3F6FC] via-[#F8FAFD] to-[#F7F5FB] p-4 sm:p-5">

        <div className="flex items-center justify-between gap-3">

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[1px] text-[#939BAB]">
              Total Opportunities
            </p>

            <h3 className="mt-1.5 text-[28px] font-bold tracking-tight text-[#202C40]">
              400
            </h3>

            <div className="mt-1 flex items-center gap-1.5">
              <TrendingUp size={13} className="text-[#65A987]" />

              <span className="text-[11px] font-semibold text-[#65A987]">
                Pipeline Active
              </span>
            </div>
          </div>

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5ECFA]">
            <BriefcaseBusiness size={20} className="text-[#5478C8]" />
          </div>
        </div>

        {/* Summary Details */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#E5EAF2] pt-3">

          <div>
            <p className="text-[11px] text-[#939BAB]">
              Pipeline Value
            </p>

            <p className="mt-1 text-[18px] font-bold tracking-tight text-[#5478C8]">
              ₹40.0L
            </p>
          </div>

          <div className="border-l border-[#E5EAF2] pl-4">
            <p className="text-[11px] text-[#939BAB]">
              Closed Deals
            </p>

            <p className="mt-1 text-[18px] font-bold tracking-tight text-[#65A987]">
              24
            </p>
          </div>
        </div>
      </div>

      {/* Pipeline Stages */}
      <div className="mt-7 space-y-5">

        {pipelineData.map((stage) => (
          <div key={stage.name} className="group/stage">

            {/* Stage Header */}
            <div className="mb-2 flex items-center justify-between gap-3">

              <div className="flex min-w-0 items-center gap-2">

                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: stage.color }}
                />

                <span className="truncate text-[12px] font-semibold text-[#405069] transition-colors group-hover/stage:text-[#202C40]">
                  {stage.name}
                </span>

                <span className="shrink-0 rounded-md bg-[#F5F6F8] px-1.5 py-0.5 text-[10px] font-medium text-[#687386]">
                  {stage.count}
                </span>
              </div>

              <span className="shrink-0 text-[11px] font-semibold text-[#687386]">
                {formatCurrency(stage.value)}
              </span>
            </div>

            {/* Progress Bar */}
            <div
              className="h-[8px] w-full overflow-hidden rounded-full"
              style={{ backgroundColor: stage.background }}
            >
              <div
                className="h-full rounded-full transition-all duration-700 ease-out group-hover/stage:brightness-105"
                style={{
                  width: `${stage.percentage}%`,
                  backgroundColor: stage.color,
                }}
              />
            </div>

            {/* Conversion Percentage */}
            <div className="mt-1.5 flex justify-end">
              <span className="text-[10px] font-medium text-[#939BAB]">
                {stage.percentage}% conversion
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EEE9] pt-4">

        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF5EE]">
            <TrendingUp size={13} className="text-[#65A987]" />
          </div>

          <span className="text-[11px] font-medium text-[#687386]">
            24 deals successfully closed
          </span>
        </div>

        <button
          type="button"
          className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5478C8] transition hover:text-[#4166B5]"
        >
          View Pipeline
          <ArrowRight
            size={13}
            className="transition-transform group-hover:translate-x-1"
          />
        </button>
      </div>
    </section>
  );
}