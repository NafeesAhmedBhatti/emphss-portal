"use client";

import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Loader2, ShieldAlert, Sparkles, Volume2 } from "lucide-react";

interface AiControlData {
  settings: {
    enabled: boolean;
    modelName: string;
    dailyUserLimit: number;
    voiceEnabled: boolean;
  };
  hasGeminiKey: boolean;
  stats: {
    totalRequests: number;
    blockedRequests: number;
    llmRequests: number;
    deterministicRequests: number;
  };
  recentLogs: {
    id: string;
    userRole: string;
    userRef: string;
    language: string;
    intent: string;
    wasBlocked: boolean;
    usedLlm: boolean;
    latencyMs: number;
    createdAt: string;
  }[];
}

export function AdminAiControlPanel() {
  const [data, setData] = useState<AiControlData | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/ai-settings", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  async function updateSetting(patch: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/ai-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) await load();
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading EMPHSS AI Control Panel...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] to-[#0B2034] p-5 text-white shadow-sm">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase">
          <Sparkles className="h-4 w-4" />
          ₹0 Free-Tier AI Engine
        </div>
        <h1 className="font-heading mt-1 text-xl font-extrabold sm:text-2xl">
          EMPHSS AI Control Panel
        </h1>
        <p className="mt-1 text-xs text-slate-300">
          Manage AI availability, voice assistant, security audit logs, and free-tier usage.
        </p>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold text-slate-500">Total AI Queries</p>
          <p className="font-heading mt-1 text-2xl font-extrabold text-[#0F2942]">
            {data.stats.totalRequests}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold text-slate-500">Zero-Cost Direct</p>
          <p className="font-heading mt-1 text-2xl font-extrabold text-emerald-700">
            {data.stats.deterministicRequests}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold text-slate-500">Gemini Flash-Lite</p>
          <p className="font-heading mt-1 text-2xl font-extrabold text-sky-700">
            {data.stats.llmRequests}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-bold text-slate-500">Blocked Security</p>
          <p className="font-heading mt-1 text-2xl font-extrabold text-rose-700">
            {data.stats.blockedRequests}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Bot className="h-5 w-5 text-[#0F2942]" />
            <div>
              <p className="text-sm font-extrabold text-[#0F2942]">
                EMPHSS AI Assistant
              </p>
              <p className="text-xs text-slate-500">
                {data.settings.enabled ? "Active across portal" : "Paused"}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => updateSetting({ enabled: !data.settings.enabled })}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold text-white ${
              data.settings.enabled ? "bg-emerald-600" : "bg-slate-400"
            }`}
          >
            {data.settings.enabled ? "Enabled" : "Disabled"}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Volume2 className="h-5 w-5 text-amber-600" />
            <div>
              <p className="text-sm font-extrabold text-[#0F2942]">
                Voice Input &amp; Speech
              </p>
              <p className="text-xs text-slate-500">
                Browser-native Web Speech API (₹0)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              updateSetting({ voiceEnabled: !data.settings.voiceEnabled })
            }
            className={`rounded-xl px-4 py-2 text-xs font-extrabold text-white ${
              data.settings.voiceEnabled ? "bg-emerald-600" : "bg-slate-400"
            }`}
          >
            {data.settings.voiceEnabled ? "On" : "Off"}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
        <p className="font-bold text-[#0F2942]">
          Provider Status:{" "}
          {data.hasGeminiKey ? (
            <span className="text-emerald-700">
              Gemini Free Tier ({data.settings.modelName}) Connected + Rule Fallback Active
            </span>
          ) : (
            <span className="text-amber-700">
              Built-in ₹0 Deterministic + Live-DB Engine Active (Add GEMINI_API_KEY in Vercel to enable Gemini Flash-Lite)
            </span>
          )}
        </p>
      </div>

      {/* Privacy-Preserving Audit Log */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
          Recent AI Activity &amp; Security Audit Log
        </h2>
        <div className="mt-3 divide-y divide-slate-100">
          {data.recentLogs.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">No AI queries logged yet.</p>
          ) : (
            data.recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  {log.wasBlocked ? (
                    <ShieldAlert className="h-4 w-4 text-rose-600" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                  <span className="font-extrabold text-[#0F2942] uppercase">
                    {log.userRole}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                    {log.intent}
                  </span>
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                    {log.language}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {log.latencyMs}ms • {log.usedLlm ? "Gemini" : "Direct ₹0"}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
