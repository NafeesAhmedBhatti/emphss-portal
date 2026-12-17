"use client";

import { useEffect, useRef, useState } from "react";
import { IndianRupee, Wallet } from "lucide-react";
import { FeeManagementWorkspace } from "@/components/FeeManagementWorkspace";
import { SchoolFinancePanel } from "@/components/SchoolFinancePanel";

export function AdminFeesBudgetHub({
  readOnly = false,
}: {
  readOnly?: boolean;
} = {}) {
  const [section, setSection] = useState<"fees" | "budget">("fees");
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hub = new URLSearchParams(window.location.search).get("hub");
    if (hub === "budget") {
      setSection("budget");
    }
    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("hub") !== section) {
      url.searchParams.set("hub", section);
      window.history.replaceState(null, "", url.toString());
    }
  }, [section]);

  const tabs = [
    {
      key: "fees" as const,
      icon: IndianRupee,
      title: "Student Fees",
      sub: "Fee & Collect",
    },
    {
      key: "budget" as const,
      icon: Wallet,
      title: "Daily Budget",
      sub: "Income & Expense",
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. Top Navy Hero Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
          <Wallet className="h-3.5 w-3.5" />
          Accounts &amp; Budget Desk
        </span>
        <h1 className="font-heading mt-1.5 text-lg font-extrabold tracking-tight text-white sm:text-2xl">
          School Accounts, Fees &amp; Daily Budget
        </h1>
        <p className="mt-0.5 text-xs text-slate-300">
          Collect student fees and track daily school income, expenses &amp; profit in one place.
        </p>
      </div>

      {/* 2. Separate Clean White Switcher Card (Student Fees | Daily Budget) */}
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

      {/* 3. Active Section Below */}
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
