"use client";

import {
  UserPlus,
  Phone,
  Mail,
  FileText,
  Trophy,
  CheckCircle2,
  ArrowRight,
  Activity,
} from "lucide-react";

const activities = [
  {
    id: 1,
    name: "Anjali Kumar",
    action: "closed a new deal with",
    target: "Acme Technologies",
    time: "10 minutes ago",
    icon: Trophy,
    iconColor: "text-[#65A987]",
    iconBackground: "bg-[#EAF5EE]",
  },
  {
    id: 2,
    name: "Arjun Menon",
    action: "added a new client",
    target: "Bright Solutions",
    time: "35 minutes ago",
    icon: UserPlus,
    iconColor: "text-[#5478C8]",
    iconBackground: "bg-[#EEF3FC]",
  },
  {
    id: 3,
    name: "Sarah Thomas",
    action: "completed a client call with",
    target: "Global Enterprises",
    time: "1 hour ago",
    icon: Phone,
    iconColor: "text-[#9275CB]",
    iconBackground: "bg-[#F1ECFA]",
  },
  {
    id: 4,
    name: "Rahul Nair",
    action: "sent a proposal to",
    target: "Nova Digital",
    time: "2 hours ago",
    icon: FileText,
    iconColor: "text-[#D9A441]",
    iconBackground: "bg-[#FFF5E2]",
  },
  {
    id: 5,
    name: "Vishnu Raj",
    action: "sent an email to",
    target: "Vertex Systems",
    time: "3 hours ago",
    icon: Mail,
    iconColor: "text-[#5D9DBB]",
    iconBackground: "bg-[#EAF4F8]",
  },
  {
    id: 6,
    name: "Anjali Kumar",
    action: "achieved her weekly sales target",
    target: "",
    time: "Yesterday",
    icon: CheckCircle2,
    iconColor: "text-[#65A987]",
    iconBackground: "bg-[#EAF5EE]",
  },
];

export default function RecentActivities() {
  return (
    <section className="flex h-full min-w-0 flex-col rounded-[20px] border border-[#E9E5DC] bg-white p-4 shadow-[0_2px_10px_rgba(32,44,64,0.03)] sm:p-5 lg:p-6">

      {/* HEADER */}
      <div className="flex items-start justify-between gap-3">

        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FC]">
              <Activity size={17} className="text-[#5478C8]" />
            </div>

            <h2 className="text-[14px] font-semibold tracking-tight text-[#202C40] sm:text-[16px]">
              Recent Activities
            </h2>
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-[#939BAB] sm:text-[12px]">
            Latest updates from your sales team
          </p>
        </div>

        {/* LIVE BADGE */}
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DCEEE3] bg-[#EAF5EE] px-2.5 py-1 text-[9px] font-semibold tracking-wide text-[#438362] sm:text-[10px]">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#65A987]" />
          LIVE
        </span>
      </div>

      {/* ACTIVITY TIMELINE */}
      <div className="mt-6 flex-1">

        {activities.map((activity, index) => {
          const Icon = activity.icon;
          const isLast = index === activities.length - 1;

          return (
            <div
              key={activity.id}
              className={`relative flex gap-3 sm:gap-3.5 ${
                isLast ? "pb-1" : "pb-5"
              }`}
            >
              {/* TIMELINE LINE */}
              {!isLast && (
                <div className="absolute left-[15px] top-9 h-[calc(100%-18px)] border-l border-dashed border-[#E4E7EC] sm:left-[17px]" />
              )}

              {/* ICON */}
              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${activity.iconBackground} transition-transform duration-200 hover:scale-105 sm:h-9 sm:w-9`}
              >
                <Icon
                  size={15}
                  className={activity.iconColor}
                  strokeWidth={1.9}
                />
              </div>

              {/* CONTENT */}
              <div className="min-w-0 flex-1 pt-0.5">

                <p className="break-words text-[11px] leading-[1.8] text-[#687386] sm:text-[12px]">
                  <span className="font-semibold text-[#202C40]">
                    {activity.name}
                  </span>{" "}
                  {activity.action}{" "}
                  {activity.target && (
                    <span className="font-medium text-[#5478C8]">
                      {activity.target}
                    </span>
                  )}
                </p>

                {/* TIME */}
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span className="h-1 w-1 shrink-0 rounded-full bg-[#C3C9D2]" />

                  <p className="text-[10px] font-medium text-[#A0A7B3] sm:text-[11px]">
                    {activity.time}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* FOOTER */}
      <button
        type="button"
        className="group/button mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#E9E5DC] bg-[#FAFAF8] py-3 text-[11px] font-semibold text-[#687386] transition-all duration-200 hover:border-[#D5DFEF] hover:bg-[#EEF3FC] hover:text-[#5478C8] sm:text-[12px]"
      >
        View All Activities

        <ArrowRight
          size={14}
          className="transition-transform duration-200 group-hover/button:translate-x-1"
        />
      </button>
    </section>
  );
}