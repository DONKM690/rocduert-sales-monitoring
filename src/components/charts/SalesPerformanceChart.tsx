"use client";

import { motion } from "framer-motion";
import {
  Target,
  TrendingUp,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";

const performanceData = [
  {
    label: "Revenue Target",
    value: 78,
    color: "#5478C8",
    lightColor: "#EAF0FF",
    icon: TrendingUp,
    detail: "₹7.8L of ₹10L",
  },
  {
    label: "Deals Closed",
    value: 64,
    color: "#A99AE5",
    lightColor: "#F0ECFC",
    icon: CheckCircle2,
    detail: "64 of 100 deals",
  },
  {
    label: "Lead Conversion",
    value: 42,
    color: "#65A987",
    lightColor: "#EAF5EE",
    icon: Target,
    detail: "42% conversion rate",
  },
];

export default function SalesPerformanceChart() {
  const overallPerformance = 61;

  const radius = 72;

  return (
    <div className="crm-card h-full min-w-0 overflow-hidden p-5 sm:p-6">
      {/* HEADER */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-[#202C40] sm:text-base">
            Sales Performance
          </h3>
          <p className="mt-1 text-[12px] text-[#939BAB]">
            Overall team achievement
          </p>
        </div>

        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E9E5DC] bg-white text-[#687386] transition hover:bg-[#F7F5EF]"
          aria-label="Sales performance details"
        >
          <ArrowUpRight size={17} />
        </button>
      </div>

      {/* MULTI-RING CHART */}
      <div className="flex justify-center py-5">
        <div className="relative flex h-[230px] w-[230px] items-center justify-center">
          <svg
            viewBox="0 0 230 230"
            className="h-full w-full -rotate-90"
          >
            {performanceData.map((item, index) => {
              const currentRadius = radius - index * 20;
              const currentCircumference =
                2 * Math.PI * currentRadius;

              return (
                <g key={item.label}>
                  {/* Background ring */}
                  <circle
                    cx="115"
                    cy="115"
                    r={currentRadius}
                    fill="none"
                    stroke={item.lightColor}
                    strokeWidth="12"
                  />

                  {/* Progress ring */}
                  <motion.circle
                    cx="115"
                    cy="115"
                    r={currentRadius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={currentCircumference}
                    initial={{
                      strokeDashoffset: currentCircumference,
                    }}
                    animate={{
                      strokeDashoffset:
                        currentCircumference *
                        (1 - item.value / 100),
                    }}
                    transition={{
                      duration: 1.2,
                      delay: index * 0.2,
                      ease: "easeOut",
                    }}
                  />
                </g>
              );
            })}
          </svg>

          {/* CENTER CONTENT */}
          <div className="absolute flex flex-col items-center justify-center text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[1.3px] text-[#939BAB]">
              Overall
            </p>

            <motion.h2
              className="mt-1 text-[34px] font-bold tracking-tight text-[#202C40]"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
            >
              {overallPerformance}%
            </motion.h2>

            <span className="mt-1 rounded-full bg-[#EAF5EE] px-2.5 py-1 text-[10px] font-semibold text-[#65A987]">
              On Track
            </span>
          </div>
        </div>
      </div>

      {/* PERFORMANCE LEGEND */}
      <div className="space-y-4">
        {performanceData.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="flex items-center gap-3"
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: item.lightColor,
                  color: item.color,
                }}
              >
                <Icon size={17} strokeWidth={2} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[12px] font-medium text-[#687386]">
                    {item.label}
                  </p>

                  <p className="shrink-0 text-[13px] font-bold text-[#202C40]">
                    {item.value}%
                  </p>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="text-[10px] text-[#939BAB]">
                    {item.detail}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}