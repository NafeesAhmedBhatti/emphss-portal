"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/IntentLink";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  Save,
  Send,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { CustomSelect } from "./CustomSelect";
import { resolveStudentToken } from "@/lib/student-device";
import { CLASS_ORDER, type SchoolClass } from "@/lib/constants";
import TimetableGrid from "./TimetableGrid";
import {
  checkWeek,
  allocate,
  dailyLoads,
  type Limits,
  type Preference,
  type Course,
  generate,
  identity,
  type Week,
  type Plan,
  type Duty,
  fitHours,
  dailyCount,
  repeatsDaily,
  time,
} from "@/lib/timetable";

type Data = {
  session: string;
  closed?: boolean;
  admin?: boolean;
  monitor?: boolean;
  names: Record<string, string>;
  duties?: Duty[];
  courses?: Course[];
  excluded?: string[];
  draft?: Week;
  published?: Week;
  start: string;
  end: string;
  version?: string;
  date?: string;
  changes?: Change[];
  canCover?: boolean;
  limits?: Limits;
  nonTeaching?: string[];
  roster?: { id: string; choices: Preference[]; confirmed: boolean }[];
};
function Workload({ plan, data }: { plan: Plan; data: Data }) {
  const loads = dailyLoads(plan.duties),
    limits = data.limits || {};
  const ids = Object.keys(data.names);
  const regular = ids.filter(
    (id) => limits[id] === undefined && !data.nonTeaching?.includes(id),
  );
  const hours = regular.map((id) => loads.get(id) || 0);
  const high = Math.max(0, ...hours),
    low = Math.min(high, ...hours);
  const missing = plan.duties.filter((d) => !d.teacher);
  const over = ids.filter(
    (id) =>
      (loads.get(id) || 0) > Math.min(plan.count, limits[id] ?? plan.count),
  );
  const target = regular.length
    ? hours.reduce((n, h) => n + h, 0) / regular.length
    : 0;
  const needs = ids
    .filter((id) => limits[id] !== 0 && !data.nonTeaching?.includes(id))
    .filter((id) => !data.roster?.find((t) => t.id === id)?.confirmed);
  const imbalance = high - low;
  const groups = new Set(plan.duties.map((d) => d.group));
  const open = [...groups]
    .map((g) => ({
      g,
      n:
        plan.count -
        plan.duties
          .filter((d) => d.group === g && d.teacher)
          .reduce((sum, d) => sum + d.periods / 6, 0),
    }))
    .filter(({ n }) => n > 0);

  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <summary className="cursor-pointer text-sm font-extrabold text-[#0F2942]">
        Daily workload · {regular.length} regular teachers
        <span className="mt-1 block pl-4 text-xs font-medium text-slate-600">
          {missing.length ? missing.length + " assignments unresolved · " : ""}
          {over.length ? over.length + " above limit · " : ""}
          {!regular.length
            ? "No regular teaching staff"
            : imbalance
              ? low + "–" + high + " teaching periods"
              : "Equal load · " +
                (plan.count - high) +
                " free per teacher"}{" "}
          · Lunch excluded
          {open.length
            ? " · " + open.length + " classes with open periods"
            : ""}
          {data.admin && needs.length > 0
            ? " · " + needs.length + " profiles to review"
            : ""}
        </span>
      </summary>
      {!!open.length && (
        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
          <strong>Open periods per day</strong> ·{" "}
          {open.map(({ g, n }) => g + " (" + n + ")").join(", ")}.{" "}
          {data.admin ? "Review daily counts before publishing." : ""}
        </p>
      )}
      {imbalance > 0 && (
        <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
          {Number.isInteger(target)
            ? "Review eligible sections, specialist subjects and locked assignments."
            : "The current teaching periods do not divide equally across regular staff."}{" "}
          Average {target.toFixed(1)} per day.
          {imbalance > 1
            ? " Check the exceptions below before publishing."
            : ""}
        </div>
      )}
      <div className="mt-3 divide-y divide-slate-100">
        {ids
          .sort((a, b) => (loads.get(b) || 0) - (loads.get(a) || 0))
          .map((id) => {
            const n = loads.get(id) || 0,
              cap = Math.min(plan.count, limits[id] ?? plan.count);
            const staff = data.roster?.find((t) => t.id === id);
            const duties = plan.duties.filter((d) => d.teacher === id);
            const locked = duties.filter((d) => d.locked).length;
            const only = duties.filter(
              (d) =>
                data.courses?.find(
                  (c) => c.group === d.group && c.subject === d.subject,
                )?.eligible.length === 1,
            ).length;
            const eligible = data.courses?.filter(
              (c) =>
                c.eligible.includes(id) &&
                plan.duties.some(
                  (d) => d.group === c.group && d.subject === c.subject,
                ),
            ).length;
            return (
              <div
                key={id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-3 text-xs"
              >
                <div className="min-w-0 break-words font-bold text-[#0F2942]">
                  {data.names[id]}
                </div>
                <span
                  className={
                    n > cap
                      ? "font-bold text-rose-800"
                      : "font-semibold tabular-nums"
                  }
                >
                  {n} teaching ·{" "}
                  {data.nonTeaching?.includes(id)
                    ? "Administration"
                    : cap === 0
                      ? "Cover only"
                      : limits[id] != null
                        ? "Limit " + cap
                        : Math.max(0, plan.count - n) + " free"}
                </span>
                <div className="col-span-2 h-1.5 rounded-full bg-slate-100">
                  <div
                    className={
                      "h-full rounded-full " +
                      (n > cap ? "bg-rose-600" : "bg-[#245378]")
                    }
                    style={{
                      width:
                        Math.min(100, (100 * n) / Math.max(1, plan.count)) +
                        "%",
                    }}
                  />
                </div>
                {staff && (
                  <p className="col-span-2 text-[11px] leading-relaxed text-slate-600">
                    {staff.confirmed ? "Confirmed" : "Profile defaults"} ·{" "}
                    {staff.choices
                      .map(
                        (p) =>
                          p.subject +
                          " (" +
                          (p.groups.join(", ") || "sections needed") +
                          ")",
                      )
                      .join(" / ") || "No teaching subject"}
                    {cap > 0 ? " · " + eligible + " matching courses" : ""}
                    {locked ? " · " + locked + " locked" : ""}
                    {only ? " · " + only + " with no alternative" : ""}
                    {n > cap ? " · Above daily limit" : ""}
                  </p>
                )}
              </div>
            );
          })}
      </div>
    </details>
  );
}
type Change = {
  slot: number;
  duty: number;
  period: number;
  group: string;
  subject: string;
  name: string | null;
  original?: string;
  cover?: string;
  confirmed: boolean;
  options?: string[];
  supervision: boolean;
};
function CoverRow({
  entry,
  data,
  busy,
  confirm,
}: {
  entry: Change;
  data: Data;
  busy: boolean;
  confirm: (c: Change, id: string) => void;
}) {
  const [picked, pick] = useState("");
  const candidates = entry.options || [];
  const current = candidates.includes(picked) ? picked : entry.cover || "";
  const label = (id: string) =>
    data.names[id] + (data.limits?.[id] === 0 ? " · Supervision" : "");
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
      <div className="min-w-0 flex-1 basis-44">
        <p className="font-bold">
          P{entry.period + 1} · {time(data.published!.plan, entry.period)} ·{" "}
          {entry.group}
        </p>
        <p className="mt-1 text-slate-600">
          {entry.subject}
          {entry.original
            ? " · " + (data.names[entry.original] || "Unavailable staff")
            : ""}
        </p>
      </div>
      {entry.confirmed ? (
        <strong className="text-emerald-800">
          Confirmed · {entry.name}
          {entry.supervision ? " (supervision)" : ""}
        </strong>
      ) : data.canCover && candidates.length ? (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-60">
            <CustomSelect
              ariaLabel={
                "Available substitutes for " +
                entry.group +
                " P" +
                (entry.period + 1)
              }
              size="sm"
              value={current}
              placeholder="Select free staff"
              onChange={pick}
              options={candidates.map((id) => ({
                value: id,
                label: label(id),
                badge: entry.cover === id ? "Suggested" : undefined,
              }))}
            />
          </div>
          <button
            disabled={!current || busy}
            onClick={() => confirm(entry, current)}
            className="min-h-10 rounded-xl bg-[#0F2942] px-3 font-bold text-white disabled:opacity-50"
          >
            Confirm
          </button>
        </div>
      ) : (
        <strong className="text-amber-900">
          {!data.monitor
            ? "Cover pending"
            : entry.name
              ? "Suggested · " + entry.name
              : "No eligible teacher free · cover needed"}
        </strong>
      )}
    </div>
  );
}
async function fetchTimetable(student?: boolean) {
  const token = student ? await resolveStudentToken() : "";
  return fetch("/api/timetable" + (student ? "?view=student" : ""), {
    cache: "no-store",
    headers: token ? { "x-emphss-student-token": token } : {},
  });
}
const INPUT_CLS =
  "h-10 min-w-0 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942] sm:text-sm";

export default function SchoolTimetable({
  student = false,
}: {
  student?: boolean;
}) {
  const [data, setData] = useState<Data>();
  const [plan, setPlan] = useState<Plan>();
  const [week, setWeek] = useState<Week>();
  const [message, setMessage] = useState<{
    tone: "info" | "ok" | "err";
    text: string;
  } | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [showLive, setShowLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetchTimetable(student);
      const v = await r.json();
      if (!r.ok) throw Error(v.error || "Unable to load timetable.");
      setMessage((old) => (old?.tone === "ok" ? old : null));
      setPlan(undefined);
      setWeek(undefined);
      setShowLive(false);
      setStale(false);
      setData(v);
      if (v.admin) {
        setExcluded(v.excluded || []);
        const draft: Week | undefined = v.draft;
        const legacy = draft && !repeatsDaily(draft);
        const duties: Duty[] = v.duties.map(
          (d: Duty) =>
            draft?.plan.duties.find(
              (x) => identity(x) === identity(d) && x.periods === d.periods,
            ) || d,
        );
        const match =
          draft &&
          !legacy &&
          duties.length === draft.plan.duties.length &&
          duties.every((d) => draft.plan.duties.includes(d));
        setPlan(
          match
            ? draft.plan
            : {
                ...(draft?.plan || {
                  start: v.start,
                  end: v.end,
                  length: 40,
                  breakAfter: 4,
                  breakMinutes: 15,
                }),
                count: legacy
                  ? Math.max(draft.plan.count, dailyCount(v.courses || []))
                  : draft?.plan.count || dailyCount(v.courses || []),
                duties,
              },
        );
        setWeek(match ? draft : undefined);
        if (draft && !match) {
          setMessage({
            tone: "info",
            text: "Teaching assignments changed. Review daily periods and regenerate.",
          });
        }
      }
    } catch (e) {
      setMessage({
        tone: "err",
        text: (e as Error).message || "Unable to load timetable.",
      });
    }
  }, [student]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const published = !!data?.published;
  useEffect(() => {
    if (!published && !data?.session) return;
    let active = true;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const r = await fetchTimetable(student);
        if (r.status === 403 || r.status === 401) {
          if (active) {
            setData(undefined);
            setPlan(undefined);
            setWeek(undefined);
            setMessage({ tone: "err", text: "Access changed. Sign in again." });
          }
          return;
        }
        if (!r.ok) throw Error();
        const v = await r.json();
        if (!active) return;
        if (
          v.session !== data?.session ||
          (data?.admin && !v.admin && !v.closed)
        ) {
          await load();
          return;
        }
        if (data?.admin && v.version !== data.version) setStale(true);
        setData((old) =>
          old?.admin
            ? v.version === old.version && v.session === old.session
              ? { ...old, changes: v.changes, date: v.date, names: v.names }
              : { ...old, changes: [], date: undefined }
            : v,
        );
      } catch {
        if (active)
          setData((old) =>
            old ? { ...old, changes: [], date: undefined } : old,
          );
      }
    };
    const id = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [student, published, data?.session, data?.version, data?.admin, load]);

  function retime(next: Plan) {
    setPlan(next);
    setShowLive(false);
    try {
      const updated = fitHours(next);
      if (
        updated.breakMinutes < 10 ||
        updated.breakMinutes > 20 ||
        updated.breakAfter < 1 ||
        updated.breakAfter >= updated.count
      )
        throw Error("Choose a 10–20 minute lunch between periods.");
      if (week) {
        const timed = { ...week, plan: updated };
        checkWeek(timed);
        setWeek(timed);
      }
      setPlan(updated);
      setMessage(null);
    } catch (e) {
      setMessage({ tone: "err", text: (e as Error).message });
    }
  }
  function change(p: Plan) {
    setShowLive(false);
    setWeek(undefined);
    setPlan(p);
    setMessage(null);
  }

  function toggleCourse(key: string) {
    if (!plan || !data?.courses) return;
    const next = excluded.includes(key)
      ? excluded.filter((x) => x !== key)
      : [...excluded, key];
    setExcluded(next);
    const courses = data.courses.filter(
      (c) => !next.includes(c.group + "|" + c.subject),
    );
    const updated = {
      ...plan,
      duties: allocate(courses, plan.count, plan.duties, data.limits),
    };
    change(updated);
    if (updated.duties.length && updated.duties.every((d) => d.teacher))
      preview(() => generate(fitHours(updated)));
  }
  function preview(fn: () => Week) {
    try {
      const w = fn();
      setShowLive(false);
      if (
        w.plan.breakMinutes < 10 ||
        w.plan.breakMinutes > 20 ||
        w.plan.breakAfter >= w.plan.count
      )
        throw Error("Schedule 10–20 minutes for lunch between periods.");
      checkWeek(w);
      for (const [id, n] of dailyLoads(w.plan.duties))
        if (n > (data?.limits?.[id] ?? w.plan.count))
          throw Error(
            (data?.names[id] || "Teacher") +
              " exceeds the daily limit. Review locked assignments.",
          );
      setPlan(w.plan);
      setWeek(w);
      setMessage({
        tone: "ok",
        text: "Draft verified cleanly — zero class, teacher, or room clashes.",
      });
    } catch (e) {
      setMessage({ tone: "err", text: (e as Error).message });
    }
  }

  async function confirmCover(c: Change, id: string) {
    if (
      !data?.canCover ||
      busy ||
      !window.confirm(
        "Confirm " +
          data.names[id] +
          " for " +
          c.group +
          " P" +
          (c.period + 1) +
          " today and notify them?",
      )
    )
      return;
    setBusy(true);
    try {
      const r = await fetch("/api/timetable", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cover",
          date: data.date,
          session: data.session,
          version: data.version,
          slot: c.slot,
          duty: c.duty,
          teacher: id,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error || "Cover was not confirmed.");
      const refreshed = await fetchTimetable(false);
      if (!refreshed.ok)
        throw Error("Cover saved. Refresh before making more changes.");
      const v = await refreshed.json();
      if (
        data.admin &&
        (v.version !== result.version || v.session !== data.session)
      ) {
        setStale(true);
        throw Error(
          "Cover saved. Reload staff profiles before your next change.",
        );
      }
      setData((prev) =>
        prev?.admin
          ? { ...prev, changes: v.changes, date: v.date, version: v.version }
          : v,
      );
      setMessage({
        tone: result.warning ? "err" : "ok",
        text: result.warning || "Cover confirmed for today only.",
      });
    } catch (e) {
      setMessage({ tone: "err", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  async function save(action: string) {
    let review = "";
    if (action === "publish" && week && data) {
      const loads = dailyLoads(week.plan.duties);
      const regular = Object.keys(data.names).filter(
        (id) =>
          data.limits?.[id] === undefined && !data.nonTeaching?.includes(id),
      );
      const free = regular.map((id) => week.plan.count - (loads.get(id) || 0));
      const total = week.plan.duties.reduce((n, d) => n + d.periods / 6, 0);
      const gaps =
        new Set(data.courses?.map((c) => c.group)).size * week.plan.count -
        total;
      if (new Set(free).size > 1)
        review +=
          "Regular teachers have " +
          Math.min(...free) +
          " to " +
          Math.max(...free) +
          " free periods. Review daily workload for exceptions.\n";
      if (gaps > 0)
        review += gaps + " class periods per day will be unassigned.\n";
      if (review) review += "\n";
    }
    if (
      action !== "draft" &&
      !window.confirm(
        action === "publish"
          ? review + "Publish this timetable to students and staff?"
          : "Hide this timetable from students and staff?",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/timetable", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          excluded,
          session: data?.session,
          version: data?.version,
          week,
        }),
      });
      const res = await r.json();
      if (r.status === 409 && res.error?.includes("Reload")) setStale(true);
      if (!r.ok) throw Error(res.error);
      setMessage({
        tone: "ok",
        text:
          action === "draft"
            ? "Private draft saved."
            : action === "publish"
              ? "Timetable published live to students and staff!"
              : "Published timetable withdrawn.",
      });
      await load();
      setShowLive(action === "publish");
    } catch (e) {
      setMessage({ tone: "err", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="min-w-0 space-y-4">
      {/* Executive Royal Navy Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133454] to-[#0B2034] p-4 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-[#0F2942] shadow-sm">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10.5px] font-extrabold tracking-widest text-amber-300 uppercase">
                Academic Scheduling
              </p>
              <h1 className="font-heading text-lg font-extrabold text-white sm:text-2xl">
                {data?.monitor || data?.closed
                  ? "Smart School Timetable"
                  : student
                    ? "Class Timetable"
                    : "My Teaching Timetable"}
              </h1>
            </div>
          </div>

          {data && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                data.closed
                  ? "border border-amber-400/40 bg-amber-400/15 text-amber-300"
                  : data.published
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-slate-200"
              }`}
            >
              {data.closed ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              <span>
                Session {data.session} ·{" "}
                {data.closed
                  ? "Opens in 2027–28"
                  : data.published
                    ? "Published"
                    : "Draft Mode"}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Loading State */}
      {!data && !message && (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-xs font-semibold text-slate-500 shadow-xs">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0F2942]" />
          Loading school timetable...
        </div>
      )}

      {/* Clean Session-Locked State (Zero Dead Disabled Buttons!) */}
      {data?.closed && (
        <div className="rounded-3xl border border-amber-200 bg-white p-5 shadow-xs sm:p-7">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                <Lock className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <h2 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Smart Timetable Activates in Session 2027–28
                </h2>
                <p className="max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                  The active portal session is currently{" "}
                  <strong>{data.session}</strong>. As soon as you switch the
                  active academic session to <strong>2027–28</strong> in Portal
                  Controls, clash-free weekly scheduling, period editor, and
                  daily substitute cover will unlock automatically.
                </p>
              </div>
            </div>

            <Link
              href="/admin/settings?tab=controls"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold whitespace-nowrap text-amber-300 shadow-xs transition hover:bg-[#163B5E]"
            >
              <span>Open Portal Controls</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {data?.published && !!data.changes?.length && (
        <details
          open
          className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-[#0F2942]"
        >
          <summary className="cursor-pointer font-bold">
            <UserCheck className="mr-1 inline h-4 w-4" />
            Today’s cover · {data.date} ({data.changes.length})
          </summary>
          {data.canCover && (
            <p className="mt-2 text-slate-600">
              Only available staff appear here. Confirm to notify the teacher.
              The regular timetable stays unchanged.
            </p>
          )}
          {data.changes.map((c) => (
            <CoverRow
              key={data.date + "-" + c.group + "-" + c.period}
              entry={c}
              data={data}
              busy={busy}
              confirm={confirmCover}
            />
          ))}
        </details>
      )}
      {data?.monitor &&
        (showLive || !data.admin ? data.published?.plan : plan) && (
          <Workload
            data={data}
            plan={(showLive || !data.admin ? data.published?.plan : plan)!}
          />
        )}
      {data?.published && !data.date && (
        <p className="text-xs text-amber-900">
          Today’s cover could not be verified. Refresh to retry.
        </p>
      )}
      {stale && data?.admin && (
        <div
          role="alert"
          className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950"
        >
          Staff preferences or timetable changed. Review the latest data before
          saving.{" "}
          <button
            type="button"
            className="font-bold underline"
            onClick={() => {
              if (
                window.confirm("Reload and discard unsaved timetable changes?")
              )
                void load();
            }}
          >
            Reload profiles
          </button>
        </div>
      )}
      {/* Admin Timetable Builder */}
      {data?.admin && plan && (
        <details
          open={!week}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
        >
          <summary className="cursor-pointer text-sm font-bold text-[#0F2942]">
            Timings &amp; assignments · {plan.start}–{plan.end}
          </summary>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            Review teacher preferences before generating. Reloading replaces
            unsaved changes.
            <button
              type="button"
              disabled={busy}
              className="min-h-10 rounded-xl border px-3 font-bold text-[#0F2942]"
              onClick={() => {
                if (
                  window.confirm(
                    "Reload staff profiles and discard unsaved draft changes?",
                  )
                )
                  void load();
              }}
            >
              Reload profiles
            </button>
          </div>
          <fieldset disabled={busy} className="mt-4 min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {["08:30", "08:00"].map((start, i) => (
                <button
                  key={start}
                  type="button"
                  aria-pressed={plan.start === start && plan.end === "14:00"}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-bold text-[#0F2942] aria-pressed:bg-[#0F2942] aria-pressed:text-white"
                  onClick={() => retime({ ...plan, start, end: "14:00" })}
                >
                  {i ? "Summer" : "Winter"} · {start}–14:00
                </button>
              ))}
              <span>
                Change hours without moving lessons. Publish to apply.
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[
                { k: "start" as const, label: "School Start", type: "time" },
                { k: "end" as const, label: "School Finish", type: "time" },
                { k: "count" as const, label: "Periods / Day", type: "number" },

                {
                  k: "breakAfter" as const,
                  label: "Break After",
                  type: "number",
                },
                {
                  k: "breakMinutes" as const,
                  label: "Break (Min)",
                  type: "number",
                },
              ].map(({ k, label, type }) => (
                <label key={k} className="flex flex-col gap-1">
                  <span className="text-[11px] font-extrabold text-slate-600">
                    {label}
                  </span>
                  <input
                    type={type}
                    className={INPUT_CLS}
                    value={plan[k]}
                    onChange={(e) =>
                      (k === "count" ? change : retime)({
                        ...plan,
                        [k]:
                          type === "time"
                            ? e.target.value
                            : Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            </div>

            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600">
              Same periods Monday–Saturday. Use the same room name for shared
              labs.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={!plan.duties.length}
                onClick={() => {
                  const duties = allocate(
                    (data.courses || []).filter(
                      (c) => !excluded.includes(c.group + "|" + c.subject),
                    ),
                    plan.count,
                    plan.duties,
                    data.limits,
                  );
                  const next = { ...plan, duties };
                  change(next);
                  if (duties.every((d) => d.teacher))
                    preview(() => generate(fitHours(next)));
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4" />
                <span>Generate timetable</span>
              </button>
              {data.published && (
                <button
                  type="button"
                  onClick={() => save("withdraw")}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Withdraw timetable</span>
                </button>
              )}
            </div>
            {plan.duties.some((d) => !d.teacher) && (
              <p
                role="alert"
                className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
              >
                Missing subject or available teacher hours. Review profiles or
                daily periods before generating.{" "}
                {plan.duties
                  .filter((d) => !d.teacher)
                  .map((d) => d.group + " · " + d.subject)
                  .join(", ")}
              </p>
            )}
            <details className="rounded-xl border border-slate-200 p-3">
              <summary className="cursor-pointer text-xs font-bold text-[#0F2942]">
                Subjects, rooms &amp; daily counts ·{" "}
                {new Set(plan.duties.map((d) => d.group)).size} classes
              </summary>
              {excluded.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {excluded.map((k) => (
                    <button
                      key={k}
                      onClick={() => toggleCourse(k)}
                      className="rounded-xl border px-3 py-2 text-xs"
                    >
                      Restore {k.replace("|", " · ")}
                    </button>
                  ))}
                </div>
              )}
              {!plan.duties.length ? (
                <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-4 text-xs font-semibold text-amber-900">
                  No active subjects. Check enrolment or restore an excluded
                  subject.
                </div>
              ) : (
                <div className="space-y-2">
                  {[...new Set(plan.duties.map((d) => d.group))]
                    .sort(
                      (a, b) =>
                        CLASS_ORDER.indexOf(a as SchoolClass) -
                        CLASS_ORDER.indexOf(b as SchoolClass),
                    )
                    .map((g) => {
                      const classDuties = plan.duties.filter(
                        (d) => d.group === g,
                      );
                      const totalAssigned = classDuties.reduce(
                        (s, d) => s + d.periods,
                        0,
                      );
                      const maxWeekly = plan.count * 6;
                      return (
                        <details
                          key={g}
                          className="rounded-2xl border border-slate-200 bg-slate-50/40 px-3.5"
                        >
                          <summary className="flex cursor-pointer items-center justify-between py-3 text-xs font-extrabold text-[#0F2942] sm:text-sm">
                            <span>{g}</span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                                totalAssigned > maxWeekly
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-[#0F2942]/10 text-[#0F2942]"
                              }`}
                            >
                              {totalAssigned / 6} / {plan.count} per day
                            </span>
                          </summary>
                          <div className="divide-y divide-slate-200/70 border-t border-slate-200/70 pb-2">
                            {classDuties.map((d, i) => (
                              <div
                                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                                key={`${g}-${d.subject}-${i}`}
                              >
                                <div className="min-w-28 flex-1">
                                  <p className="font-extrabold text-[#0F2942]">
                                    {d.subject}
                                  </p>
                                  <div className="my-2 max-w-xs">
                                    <CustomSelect
                                      ariaLabel={
                                        g + " " + d.subject + " teacher"
                                      }
                                      size="sm"
                                      value={d.teacher}
                                      placeholder={
                                        d.locked
                                          ? "Locked teacher unavailable"
                                          : "Choose eligible teacher"
                                      }
                                      options={(
                                        data.courses?.find(
                                          (c) =>
                                            c.group === g &&
                                            c.subject === d.subject,
                                        )?.eligible || []
                                      ).map((id) => ({
                                        value: id,
                                        label: data.names[id],
                                      }))}
                                      onChange={(teacher) =>
                                        change({
                                          ...plan,
                                          duties: plan.duties.map((x) =>
                                            x === d
                                              ? { ...x, teacher, locked: true }
                                              : x,
                                          ),
                                        })
                                      }
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    aria-pressed={!!d.locked}
                                    disabled={!d.teacher && !d.locked}
                                    className="mr-3 min-h-9 rounded-lg bg-slate-100 px-2 font-semibold aria-pressed:bg-amber-100 disabled:opacity-50"
                                    onClick={() =>
                                      change({
                                        ...plan,
                                        duties: plan.duties.map((x) =>
                                          x === d
                                            ? { ...x, locked: !x.locked }
                                            : x,
                                        ),
                                      })
                                    }
                                  >
                                    {d.locked
                                      ? "Locked · unlock"
                                      : "Lock teacher"}
                                  </button>
                                  <button
                                    disabled={d.locked}
                                    className="min-h-9 text-xs font-bold text-rose-700 disabled:opacity-40"
                                    onClick={() =>
                                      toggleCourse(g + "|" + d.subject)
                                    }
                                  >
                                    Exclude subject
                                  </button>
                                </div>
                                <div className="flex items-center gap-2">
                                  <label className="text-[10.5px] font-bold text-slate-500">
                                    Daily
                                    <input
                                      type="number"
                                      min={1}
                                      max={plan.count}
                                      className="mt-0.5 block h-9 w-16 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-[#0F2942]"
                                      value={d.periods / 6}
                                      onChange={(e) =>
                                        change({
                                          ...plan,
                                          duties: plan.duties.map((x) =>
                                            x === d
                                              ? {
                                                  ...d,
                                                  periods: 6 * +e.target.value,
                                                }
                                              : x,
                                          ),
                                        })
                                      }
                                    />
                                  </label>
                                  <label className="text-[10.5px] font-bold text-slate-500">
                                    Room
                                    <input
                                      type="text"
                                      placeholder="Optional"
                                      className="mt-0.5 block h-9 w-24 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-[#0F2942]"
                                      value={d.room}
                                      onChange={(e) =>
                                        change({
                                          ...plan,
                                          duties: plan.duties.map((x) =>
                                            x === d
                                              ? { ...d, room: e.target.value }
                                              : x,
                                          ),
                                        })
                                      }
                                    />
                                  </label>
                                </div>
                              </div>
                            ))}
                          </div>
                        </details>
                      );
                    })}
                </div>
              )}
            </details>
          </fieldset>
        </details>
      )}

      {/* Status Message Banner */}
      {message && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            message.tone === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : message.tone === "err"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          {message.tone === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {week && data?.admin && data.published && (
        <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
          {["Edit draft", "Live timetable"].map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={showLive === !!i}
              className="rounded-lg px-4 py-2 aria-pressed:bg-white aria-pressed:shadow-sm"
              onClick={() => setShowLive(!!i)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {/* Private Draft Inspector */}
      {week && data?.admin && (!showLive || !data.published) && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Private Draft Preview
              </h2>
              <p className="text-[11px] text-slate-500">
                Select a lesson to swap it for all six days. Lock a teacher in
                Timings & assignments to keep them on regeneration.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || stale || week.plan !== plan}
                onClick={() => save("draft")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#0F2942] hover:bg-slate-50 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Draft</span>
              </button>
              <button
                type="button"
                disabled={busy || stale || week.plan !== plan}
                onClick={() => save("publish")}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Publish Timetable</span>
              </button>
            </div>
          </div>
          <TimetableGrid
            session={data.session}
            student={student}
            week={week}
            names={data.names}
            monitor
            edit={(w) => {
              if (!busy && week.plan === plan) preview(() => w);
            }}
          />
        </div>
      )}

      {/* Empty Published State for Staff / Students */}
      {data && !data.closed && !data.admin && !data.published && (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-semibold text-slate-500">
          No timetable has been published for Session {data.session} yet.
        </div>
      )}

      {/* Live Published Week + Substitute Cover */}
      {data?.published && (!week || !data.admin || showLive) && (
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
          {data.monitor && (
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-heading text-sm font-extrabold text-[#0F2942] sm:text-base">
                Published timetable
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-700">
                Live
              </span>
            </div>
          )}

          <TimetableGrid
            session={data.session}
            student={student}
            week={data.published}
            names={data.names}
            monitor={data.monitor}
          />
        </div>
      )}
    </section>
  );
}
