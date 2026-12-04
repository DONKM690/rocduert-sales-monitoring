"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import {
  TrendingUp,
  ArrowUpRight,
  CalendarDays,
} from "lucide-react";

const revenueData = [
  { month: "Jan", revenue: 32000 },
  { month: "Feb", revenue: 45000 },
  { month: "Mar", revenue: 38000 },
  { month: "Apr", revenue: 58000 },
  { month: "May", revenue: 52000 },
  { month: "Jun", revenue: 72000 },
  { month: "Jul", revenue: 65000 },
  { month: "Aug", revenue: 85000 },
  { month: "Sep", revenue: 76000 },
  { month: "Oct", revenue: 98000 },
  { month: "Nov", revenue: 90000 },
  { month: "Dec", revenue: 118000 },
];

export default function RevenueChart() {
  return (
    <div className="relative min-w-0 overflow-hidden rounded-[22px] border border-[#E9E5DC] bg-white p-5 shadow-[0_4px_20px_rgba(32,44,64,0.04)] sm:p-6">

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FC]">
            <TrendingUp size={19} className="text-[#5478C8]" />
          </div>

          <div>
            <h2 className="text-[16px] font-semibold tracking-tight text-[#202C40] sm:text-[17px]">
              Revenue Analytics
            </h2>

            <p className="mt-1 text-[12px] text-[#939BAB]">
              Monthly revenue performance
            </p>
          </div>
        </div>

        {/* Period Button */}
        <button
          type="button"
          className="flex h-9 w-fit items-center gap-2 rounded-lg border border-[#E9E5DC] bg-[#FAFAF8] px-3 text-[12px] font-medium text-[#687386] transition-colors hover:bg-[#F1F4F8]"
        >
          <CalendarDays size={14} className="text-[#5478C8]" />
          This Year
        </button>
      </div>

      {/* Revenue Summary */}
      <div className="mt-7 flex flex-wrap items-end justify-between gap-4">

        <div>
          <p className="text-[11px] font-medium uppercase tracking-[1px] text-[#939BAB]">
            Total Revenue
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-3">
            <h3 className="text-[28px] font-bold tracking-tight text-[#202C40] sm:text-[34px]">
              ₹7,20,000
            </h3>

            <span className="mb-1 flex items-center gap-1 rounded-full bg-[#EAF5EE] px-2.5 py-1 text-[11px] font-semibold text-[#65A987]">
              <ArrowUpRight size={13} />
              18.6%
            </span>
          </div>

          <p className="mt-1.5 text-[12px] text-[#939BAB]">
            Compared to previous year
          </p>
        </div>

        {/* Performance */}
        <div className="rounded-xl border border-[#E9F1E9] bg-[#F4F9F5] px-4 py-2.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#939BAB]">
            Performance
          </p>

          <p className="mt-1 text-[14px] font-semibold text-[#65A987]">
            Excellent
          </p>
        </div>
      </div>

      {/* Chart */}
      <div className="mt-7 h-[250px] w-full min-w-0 sm:h-[300px]">

        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={revenueData}
            margin={{
              top: 10,
              right: 8,
              left: -15,
              bottom: 0,
            }}
          >
            <defs>
              <linearGradient
                id="revenueGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="#5478C8"
                  stopOpacity={0.22}
                />

                <stop
                  offset="65%"
                  stopColor="#8DB7E8"
                  stopOpacity={0.10}
                />

                <stop
                  offset="100%"
                  stopColor="#8DB7E8"
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>

            {/* Grid */}
            <CartesianGrid
              stroke="#F0EEE9"
              strokeDasharray="4 5"
              vertical={false}
            />

            {/* X Axis */}
            <XAxis
              dataKey="month"
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#939BAB",
                fontSize: 11,
              }}
              dy={10}
              padding={{ left: 5, right: 5 }}
            />

            {/* Y Axis */}
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#939BAB",
                fontSize: 10,
              }}
              tickFormatter={(value) => `${value / 1000}k`}
              width={42}
            />

            {/* Tooltip */}
            <Tooltip
              cursor={{
                stroke: "#5478C8",
                strokeDasharray: "4 4",
              }}
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #E9E5DC",
                borderRadius: "12px",
                padding: "10px 14px",
                boxShadow: "0 6px 20px rgba(32,44,64,0.08)",
              }}
              labelStyle={{
                color: "#687386",
                fontSize: 11,
                marginBottom: 5,
              }}
              itemStyle={{
                color: "#5478C8",
                fontSize: 12,
                fontWeight: 600,
              }}
              formatter={(value) => [
                `₹${Number(value).toLocaleString("en-IN")}`,
                "Revenue",
              ]}
            />

            {/* Revenue Area */}
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#5478C8"
              strokeWidth={2.8}
              fill="url(#revenueGradient)"
              activeDot={{
                r: 5,
                fill: "#5478C8",
                stroke: "#FFFFFF",
                strokeWidth: 3,
              }}
              dot={false}
              animationDuration={1200}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EEE9] pt-4">

        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#5478C8]" />

          <span className="text-[11px] font-medium text-[#687386]">
            Revenue Overview
          </span>
        </div>

        <span className="text-[11px] text-[#939BAB]">
          January – December
        </span>
      </div>
    </div>
  );
}