"use client";
import { useState } from "react";
import { Activity, History, ShieldCheck, RefreshCw } from "lucide-react";

type Result = {
  events?: { area: string; actor: string; action: string; at: string }[];
  self?: {teacherId:string};
  staff?: {
    id: string;
    fullName: string;
    roleSummary: string;
    feePermission: string | null;
  }[];
  checks?: Record<string, string>;
  pending?: Record<string, number>;
  at?: string;
};
const tabs = ["School health", "Staff activity", "Fee access"],
  icons = [Activity, History, ShieldCheck];
const clock = (date: string) =>
  new Date(date).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export default function SchoolOperations({feesOnly=false}:{feesOnly?:boolean}={}) {
  const [tab, select] = useState(-1),
    [data, set] = useState<Result>({}),
    [busy, wait] = useState(false),
    [error, say] = useState(""),
    [filter, search] = useState("");
  async function open(t: number) {
    select(t);
    wait(true);
    set({});
    say("");
    search("");
    try {
      const r = await fetch(
        [
          "/api/admin/operations",
          "/api/admin/operations?view=history",
          "/api/fees/permissions",
        ][t],
        { cache: "no-store", signal: AbortSignal.timeout(12000) },
      );
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      set(d);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function assign(
    teacherId: string,
    name: string,
    permission: string | null,
  ) {
    if (
      !confirm(
        (permission
          ? "Assign " + permission.replaceAll("_", " ") + " to "
          : "Remove fee access for ") +
          name +
          "?",
      )
    )
      return;
    wait(true);
    say("");
    try {
      const r = await fetch("/api/fees/permissions", {
        method: permission ? "PUT" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teacherId, permission }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      await open(2);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const events = data.events?.filter((x) =>
    [x.actor, x.area, x.action]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0F2942] shadow-sm">
      <div className={feesOnly ? "grid p-1" : "grid grid-cols-2 gap-1 p-1.5"}>
        {tabs.map((title, i) => {
          if ((i === 2) !== feesOnly) return null;
          const Icon = icons[i];
          return (
            <button
              key={title}
              aria-expanded={tab === i}
              disabled={busy}
              className={
                "flex flex-col items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-bold sm:flex-row sm:text-sm " +
                (tab === i ? "bg-[#0F2942] text-white" : "hover:bg-slate-50")
              }
              onClick={() => (tab === i ? select(-1) : open(i))}
            >
              <Icon
                size={17}
                className={tab === i ? "text-amber-300" : "text-slate-500"}
              />
              {title}
            </button>
          );
        })}
      </div>
      {tab >= 0 && (
        <div className="space-y-3 border-t border-slate-100 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              {busy ? "Checking…" : tabs[tab]}
            </h2>
            <button
              type="button"
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60"
              onClick={() => open(tab)}
            >
              <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-rose-800">
              {error}
            </p>
          )}
          {data.checks && (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                {Object.entries(data.checks).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-3 text-xs">
                    {k}
                    <p
                      className={
                        "mt-1 font-bold " +
                        (/^(Online|Connected|Reachable)/.test(v)
                          ? "text-emerald-800"
                          : "text-amber-800")
                      }
                    >
                      {v}
                    </p>
                  </div>
                ))}
              </div>
              <div className="divide-y divide-slate-100">
                {Object.entries(data.pending || {}).map(([k, v]) => (
                  <p className="flex justify-between py-2 text-sm" key={k}>
                    {k}
                    <b>{v}</b>
                  </p>
                ))}
              </div>
              <p className="text-xs text-slate-500">
                Last checked {clock(data.at!)} IST
              </p>
            </>
          )}
          {events && (
            <>
              <input
                placeholder="Search staff or activity"
                aria-label="Search staff activity"
                className="w-full rounded-xl border border-slate-200 p-2.5 text-sm"
                value={filter}
                onChange={(e) => search(e.target.value)}
              />
              <p className="text-xs text-slate-500">
                Latest 40 records per source · India time
              </p>
              <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {events.map((x, i) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                    key={i}
                  >
                    <div>
                      <b>
                        {x.actor} · {x.area}
                      </b>
                      <p className="mt-1 text-slate-600">{x.action}</p>
                    </div>
                    <time>{clock(x.at)}</time>
                  </div>
                ))}
                {!events.length && (
                  <p className="py-3 text-sm">No matching activity.</p>
                )}
              </div>
            </>
          )}
          {data.staff && (
            <>
              <p className="text-xs text-slate-600">
                Fees and budget only. Staff cannot pass access on. Changing a staff role resets this access.
              </p>
              {data.staff.map((x) => {
                return data.self?.teacherId !== x.id ? (
                  <div
                    key={x.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm"
                  >
                    <div>
                      <b>{x.fullName}</b>
                      <p className="text-xs text-slate-500">
                        {x.roleSummary} ·{" "}
                        {x.feePermission === "FEE_RECORD"
                          ? "Read and write"
                          : x.feePermission
                            ? "Read only"
                            : "No access"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(["FEE_READ","FEE_RECORD",null] as const).map(permission=>{
                        const selected=permission==="FEE_READ" ? x.feePermission?.endsWith("_READ") : x.feePermission===permission;
                        return <button key={permission||"none"} disabled={busy||!!selected} aria-pressed={!!selected}
                          className={"rounded-lg border px-3 py-2 text-xs font-bold "+(selected?"bg-[#0F2942] text-white":"border-slate-200")}
                          onClick={()=>assign(x.id,x.fullName,permission)}>
                          {permission==="FEE_RECORD"?"Read and write":permission?"Read only":x.feePermission?"Revoke":"No access"}
                        </button>
                      })}
                    </div>
                  </div>
                ) : null;
              })}
            </>
          )}
        </div>
      )}
    </section>
  );
}
