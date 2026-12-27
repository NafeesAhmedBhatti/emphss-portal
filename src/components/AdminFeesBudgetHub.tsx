"use client";

import { useSearchParams } from "next/navigation";
import { IndianRupee, Wallet } from "lucide-react";
import { FeeManagementWorkspace } from "@/components/FeeManagementWorkspace";
import { SchoolFinancePanel } from "@/components/SchoolFinancePanel";

export function AdminFeesBudgetHub({
  readOnly = false,
}: {
  readOnly?: boolean;
} = {}) {
  const section = useSearchParams().get("hub") === "budget" ? "budget" : "fees";
  function setSection(next: string) {
    const url = new URL(window.location.href);
    url.searchParams.set("hub", next);
    window.history.replaceState(null, "", url.toString());
  }

  const tabs = [
    {
      key: "fees" as const,
      icon: IndianRupee,
      title: "Student Fees",
      sub: readOnly ? "View Reports" : "Collect & Reports",
    },
    {
      key: "budget" as const,
      icon: Wallet,
      title: "Daily Budget",
      sub: "Income & Expense",
    },
  ];

  return (
    <div className="space-y-3.5">
      {/* Compact Executive Header + Clean 2-Hub Switcher in One Unified Card */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 bg-gradient-to-r from-[#0F2942] via-[#133454] to-[#0B2034] px-4 py-3.5 text-white sm:flex-row sm:items-center sm:px-5 sm:py-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-300">
              <Wallet className="h-3 w-3" />
              {readOnly ? "Accounts Monitoring (View Only)" : "Accounts & Budget Desk"}
            </span>
            <h1 className="font-heading mt-1 text-base font-extrabold tracking-tight text-white sm:text-xl">
              School Fees &amp; Daily Budget
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white/10 p-1 backdrop-blur-xs sm:w-72">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = section === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSection(t.key)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold transition-colors active:scale-[0.98] ${
                    active
                      ? "bg-amber-400 text-[#0F2942] shadow-xs"
                      : "text-slate-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Workspace */}
      {section === "fees" ? (
        <FeeManagementWorkspace
          showDemoSwitcher={false}
          embedded
          forceReadOnly={readOnly}
        />
      ) : (
        <SchoolFinancePanel readOnly={readOnly} embedded />
      )}
    </div>
  );
}
