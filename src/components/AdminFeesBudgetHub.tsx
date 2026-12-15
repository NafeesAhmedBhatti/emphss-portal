"use client";

import { useState } from "react";
import { IndianRupee, Wallet } from "lucide-react";
import { FeeManagementWorkspace } from "@/components/FeeManagementWorkspace";
import { SchoolFinancePanel } from "@/components/SchoolFinancePanel";

export function AdminFeesBudgetHub({
  readOnly = false,
}: {
  readOnly?: boolean;
} = {}) {
  const [section, setSection] = useState<"fees" | "budget">("fees");

  const tabs = [
    {
      key: "fees" as const,
      icon: IndianRupee,
      title: "Student Fees",
      sub: "Set fee & collect payment",
    },
    {
      key: "budget" as const,
      icon: Wallet,
      title: "Daily Budget",
      sub: "Income, expenses & profit",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSection(t.key)}
              className={`flex min-h-14 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors active:scale-[0.98] ${
                active
                  ? "bg-[#0F2942] text-amber-300 shadow-xs"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  active ? "bg-amber-400 text-[#0F2942]" : "bg-white text-slate-500"
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-extrabold sm:text-sm">
                  {t.title}
                </span>
                <span
                  className={`block truncate text-[10px] font-medium sm:text-[11px] ${
                    active ? "text-slate-300" : "text-slate-400"
                  }`}
                >
                  {t.sub}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {section === "fees" ? (
        <FeeManagementWorkspace
          showDemoSwitcher={false}
          embedded
          forceReadOnly={readOnly}
        />
      ) : (
        <SchoolFinancePanel readOnly={readOnly} />
      )}
    </div>
  );
}
