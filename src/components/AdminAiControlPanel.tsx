"use client";

import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Loader2, ShieldAlert, Volume2 } from "lucide-react";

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
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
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
        <Loader2 className="h-4 w-4 animate-spin" /> Loading AI Assistant settings...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Clean Plain-English Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] to-[#0B2034] p-4 text-white shadow-sm sm:p-5">
        <h1 className="font-heading text-lg font-extrabold sm:text-xl">
          School AI Assistant
        </h1>
        <p className="mt-0.5 text-xs text-slate-300">
          Turn the website helper chatbot on or off for students, parents, and teachers.
        </p>
      </div>

      {/* Simple On / Off Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0F2942]">
              <Bot className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Website AI Helper
              </p>
              <p className="text-xs text-slate-500">
                {data.settings.enabled
                  ? "Visible to students & parents on the portal"
                  : "Currently hidden from the portal"}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => updateSetting({ enabled: !data.settings.enabled })}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-extrabold text-white transition-colors ${
              data.settings.enabled
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-slate-400 hover:bg-slate-500"
            }`}
          >
            {data.settings.enabled ? "On" : "Off"}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Volume2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-[#0F2942]">
                Voice Questions
              </p>
              <p className="text-xs text-slate-500">
                Allow speaking questions using microphone
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              updateSetting({ voiceEnabled: !data.settings.voiceEnabled })
            }
            className={`shrink-0 rounded-xl px-4 py-2 text-xs font-extrabold text-white transition-colors ${
              data.settings.voiceEnabled
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-slate-400 hover:bg-slate-500"
            }`}
          >
            {data.settings.voiceEnabled ? "On" : "Off"}
          </button>
        </div>
      </div>

      {/* Simple Summary Numbers */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-2xs">
          <p className="text-[11px] font-bold text-slate-500">Total Questions</p>
          <p className="font-heading mt-0.5 text-xl font-extrabold text-[#0F2942]">
            {data.stats.totalRequests}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-2xs">
          <p className="text-[11px] font-bold text-emerald-700">Answered</p>
          <p className="font-heading mt-0.5 text-xl font-extrabold text-emerald-700">
            {Math.max(0, data.stats.totalRequests - data.stats.blockedRequests)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center shadow-2xs">
          <p className="text-[11px] font-bold text-rose-700">Blocked</p>
          <p className="font-heading mt-0.5 text-xl font-extrabold text-rose-700">
            {data.stats.blockedRequests}
          </p>
        </div>
      </div>

      {/* Recent Questions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
          Recent Questions Activity
        </h2>
        <div className="mt-2.5 divide-y divide-slate-100">
          {data.recentLogs.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">
              No questions asked yet.
            </p>
          ) : (
            data.recentLogs.slice(0, 15).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {log.wasBlocked ? (
                    <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  <span className="font-extrabold text-[#0F2942] capitalize">
                    {log.userRole}
                  </span>
                  <span className="truncate rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                    {log.intent.replace(/_/g, " ")}
                  </span>
                </div>
                <span className="shrink-0 text-[10.5px] font-bold text-slate-400 uppercase">
                  {log.language}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
