"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "@/components/IntentLink";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Database,
  HardDrive,
  History,
  Loader2,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";

type ActivityEvent = {
  area: string;
  actor: string;
  action: string;
  at: string;
};

type HealthPayload = {
  checks?: Record<string, string>;
  pending?: Record<string, number>;
  at?: string;
  error?: string;
};

type HistoryPayload = {
  events?: ActivityEvent[];
  error?: string;
};

function formatIstDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return `${get("day")}-${get("month")}-${get("year")} • ${get("hour")}:${get("minute")} ${get("dayPeriod").toUpperCase()}`;
}

function getPendingRoute(label: string): string | null {
  const l = label.toLowerCase();
  if (l.includes("student")) return "/admin/students";
  if (l.includes("leave")) return "/admin/leaves";
  if (l.includes("certificate")) return "/admin/certificates";
  if (l.includes("roll")) return "/admin/students";
  if (l.includes("attendance")) return "/admin/attendance";
  return null;
}

function getAreaBadgeClass(area: string): string {
  switch (area) {
    case "Fees":
    case "Budget":
      return "bg-emerald-100 text-emerald-900";
    case "Attendance":
      return "bg-sky-100 text-sky-900";
    case "Payroll":
    case "Leave":
      return "bg-amber-100 text-amber-900";
    case "Records":
      return "bg-indigo-100 text-indigo-900";
    case "Awards":
    case "Ratings":
      return "bg-purple-100 text-purple-900";
    case "Access":
      return "bg-rose-100 text-rose-900";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

function getCheckIcon(key: string) {
  const k = key.toLowerCase();
  if (k.includes("database")) return Database;
  if (k.includes("storage")) return HardDrive;
  if (k.includes("api")) return Server;
  return ShieldCheck;
}

export function AdminOperationsClient({
  view,
}: {
  view: "health" | "activity";
}) {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedArea, setSelectedArea] = useState("All");
  const [visibleCount, setVisibleCount] = useState(20);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const endpoint =
        view === "activity"
          ? "/api/admin/operations?view=history"
          : "/api/admin/operations";
      const res = await fetch(endpoint, {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to load status.");
      }
      if (view === "activity") {
        const hist = data as HistoryPayload;
        setEvents(Array.isArray(hist.events) ? hist.events : []);
      } else {
        setHealth(data as HealthPayload);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect to server."
      );
    } finally {
      setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const availableAreas = useMemo(() => {
    const set = new Set<string>();
    for (const ev of events) {
      if (ev.area) set.add(ev.area);
    }
    return ["All", ...Array.from(set)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (selectedArea !== "All" && ev.area !== selectedArea) return false;
      if (!q) return true;
      return `${ev.actor} ${ev.area} ${ev.action}`.toLowerCase().includes(q);
    });
  }, [events, searchQuery, selectedArea]);

  if (view === "health") {
    const checks = health?.checks ? Object.entries(health.checks) : [];
    const pending = health?.pending ? Object.entries(health.pending) : [];

    return (
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Clean Executive Page Header */}
        <div className="relative overflow-hidden rounded-3xl border border-amber-400/50 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-md sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-[#0F2942] shadow-sm">
                <Activity className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold tracking-widest text-amber-300 uppercase">
                  System Diagnostics
                </p>
                <h1 className="font-heading truncate text-lg font-black text-white sm:text-2xl">
                  School Health
                </h1>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadData()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-white transition hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-amber-300 ${loading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>
          {health?.at && (
            <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
              <Clock className="h-3.5 w-3.5 text-amber-300" />
              Last checked {formatIstDateTime(health.at)} IST
            </p>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && !health ? (
          <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-14 text-xs font-semibold text-slate-500 shadow-xs">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Running live system health checks...
          </div>
        ) : (
          <>
            {/* Live Infrastructure Status Grid */}
            <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Portal &amp; Cloud Services
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
                {checks.map(([label, status]) => {
                  const Icon = getCheckIcon(label);
                  const isHealthy = /^(Online|Connected|Reachable)/i.test(
                    status
                  );
                  const isInfo = /^(Not verified|Provider only|Not monitored)/i.test(
                    status
                  );
                  return (
                    <div
                      key={label}
                      className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5"
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isHealthy
                            ? "bg-emerald-100 text-emerald-800"
                            : isInfo
                              ? "bg-slate-200/80 text-slate-600"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-slate-500">
                          {label}
                        </p>
                        <p
                          className={`mt-0.5 truncate text-xs font-extrabold sm:text-sm ${
                            isHealthy
                              ? "text-emerald-800"
                              : isInfo
                                ? "text-slate-600"
                                : "text-amber-800"
                          }`}
                        >
                          {status}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Pending Queues & Data Integrity */}
            <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xs">
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
                <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Pending Actions &amp; Data Integrity
                </h2>
              </div>
              <div className="divide-y divide-slate-100 px-4 sm:px-5">
                {pending.map(([label, count]) => {
                  const route = getPendingRoute(label);
                  const clean = count === 0;
                  const row = (
                    <div className="flex items-center justify-between gap-3 py-3.5">
                      <span className="text-xs font-bold text-[#0F2942] sm:text-sm">
                        {label}
                      </span>
                      <div className="flex items-center gap-2">
                        {clean ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            0 • Clear
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-black text-amber-900">
                            {count}
                          </span>
                        )}
                        {route && (
                          <ArrowUpRight className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </div>
                  );
                  return route ? (
                    <Link
                      key={label}
                      href={route}
                      className="block transition hover:bg-slate-50/70"
                    >
                      {row}
                    </Link>
                  ) : (
                    <div key={label}>{row}</div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    );
  }

  // STAFF ACTIVITY AUDIT VIEW
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Clean Executive Header */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-400/50 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] p-4 text-white shadow-md sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-[#0F2942] shadow-sm">
              <History className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold tracking-widest text-amber-300 uppercase">
                Live Audit Trail
              </p>
              <h1 className="font-heading truncate text-lg font-black text-white sm:text-2xl">
                Staff Activity
              </h1>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-amber-300 ${loading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Area Filters */}
      <div className="space-y-2.5 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(20);
            }}
            placeholder="Search by staff name, area, or action..."
            aria-label="Search staff activity"
            className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50/50 pr-3 pl-10 text-xs font-semibold text-[#0F2942] outline-none transition focus:border-[#0F2942] focus:bg-white sm:text-sm"
          />
        </div>

        {availableAreas.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {availableAreas.map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => {
                  setSelectedArea(area);
                  setVisibleCount(20);
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold whitespace-nowrap transition ${
                  selectedArea === area
                    ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {area}
              </button>
            ))}
          </div>
        )}

        {/* Activity Feed */}
        {loading && events.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-xs font-semibold text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
            Loading recent staff activity...
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 py-10 text-center text-xs font-semibold text-slate-500">
            No matching staff activity found.
          </div>
        ) : (
          <>
          <div className="divide-y divide-slate-100 pt-1">
            {filteredEvents.slice(0, visibleCount).map((ev, idx) => (
              <div
                key={`${ev.area}-${ev.at}-${idx}`}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${getAreaBadgeClass(
                        ev.area
                      )}`}
                    >
                      {ev.area}
                    </span>
                    <span className="truncate text-xs font-extrabold text-[#0F2942]">
                      {ev.actor}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {ev.action}
                  </p>
                </div>
                <time className="shrink-0 text-[10.5px] font-semibold whitespace-nowrap text-slate-400">
                  {formatIstDateTime(ev.at)}
                </time>
              </div>
            ))}
          </div>
          {filteredEvents.length > visibleCount && (
            <div className="pt-3 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 20)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-[#0F2942] shadow-2xs hover:bg-slate-50"
              >
                Load More ({filteredEvents.length - visibleCount} remaining)
              </button>
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
}
