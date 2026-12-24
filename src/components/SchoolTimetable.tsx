"use client";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import {
  checkWeek,
  days,
  generate,
  identity,
  time,
  type Week,
  type Plan,
  type Duty,
  type Lesson,
} from "@/lib/timetable";
type Data = {
  session: string;
  closed?: boolean;
  admin?: boolean;
  monitor?: boolean;
  names: Record<string, string>;
  duties?: Duty[];
  draft?: Week;
  published?: Week;
  start: string;
  end: string;
  version?: string;
  cover?: (Lesson & { cover: string | null })[];
};
const field =
  "min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F2942]";
const button =
  "rounded-xl bg-[#0F2942] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40";
function Viewer({
  week,
  names,
  monitor,
  edit,
}: {
  week: Week;
  names: Data["names"];
  monitor?: boolean;
  edit?: (w: Week) => void;
}) {
  const [scope, setScope] = useState(""),
    [day, setDay] = useState(
      () => (new Date(Date.now() + 19800000).getUTCDay() + 6) % 7,
    );
  const { plan: p, lessons } = week;
  const groups = [...new Set(p.duties.map((d) => d.group))].sort();
  const teachers = [...new Set(p.duties.map((d) => d.teacher))];
  const current =
    groups.includes(scope) || teachers.some((t) => "t:" + t === scope)
      ? scope
      : groups[0];
  if (!groups.length) return <p>No assigned periods for this profile yet.</p>;
  return (
    <div className="space-y-3">
      {monitor && (
        <select
          aria-label="Class or teacher"
          value={current}
          onChange={(e) => setScope(e.target.value)}
          className={field + " w-full"}
        >
          <optgroup label="Classes">
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </optgroup>
          <optgroup label="Staff">
            {teachers.map((t) => (
              <option key={t} value={"t:" + t}>
                {names[t]}
              </option>
            ))}
          </optgroup>
        </select>
      )}
      <div className="grid grid-cols-6 gap-1">
        {days.map((d, i) => (
          <button
            key={d}
            aria-pressed={day === i}
            onClick={() => setDay(i)}
            className={
              "rounded-lg py-3 text-xs font-bold " +
              (day === i ? "bg-[#0F2942] text-amber-300" : "bg-slate-100")
            }
          >
            {d.slice(0, 3)}
          </button>
        ))}
      </div>
      {Array.from({ length: p.count }, (_, i) => {
        const slot = day * p.count + i;
        const l = lessons.find(
          (l) =>
            l.slot === slot &&
            (!monitor ||
              p.duties[l.duty].group === current ||
              "t:" + p.duties[l.duty].teacher === current),
        );
        const d = l && p.duties[l.duty];
        return (
          <div key={i}>
            {p.breakAfter === i && p.breakMinutes > 0 && (
              <p className="mb-2 rounded-lg bg-amber-50 p-2 text-center text-xs font-semibold text-amber-900">
                Break · {p.breakMinutes} min
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 pb-3 text-sm">
              <div className="text-xs text-slate-500">
                P{i + 1}
                <br />
                {time(p, i)}
              </div>
              <div className="min-w-28 flex-1">
                <strong>{d?.subject || "Free period"}</strong>
                {d && (
                  <p className="text-xs text-slate-600">
                    {d.group} · {names[d.teacher]} {d.room && "· " + d.room}
                  </p>
                )}
              </div>
              {edit && l && (
                <select
                  aria-label={"Move period " + (i + 1)}
                  className={field + " max-w-32"}
                  value={slot}
                  onChange={(e) => {
                    const dest = Number(e.target.value);
                    const other = lessons.find(
                      (x) =>
                        x.slot === dest && p.duties[x.duty].group === d?.group,
                    );
                    edit({
                      plan: p,
                      lessons: lessons.map((x) =>
                        x === l
                          ? { ...x, slot: dest }
                          : x === other
                            ? { ...x, slot }
                            : x,
                      ),
                    });
                  }}
                >
                  {Array.from({ length: 6 * p.count }, (_, k) => (
                    <option key={k} value={k}>
                      {days[Math.floor(k / p.count)].slice(0, 3)} · P
                      {(k % p.count) + 1}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
export default function SchoolTimetable({
  student = false,
}: {
  student?: boolean;
}) {
  const [data, setData] = useState<Data>(),
    [plan, setPlan] = useState<Plan>(),
    [week, setWeek] = useState<Week>(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch(
        "/api/timetable" + (student ? "?view=student" : ""),
        { cache: "no-store" },
      );
      const v = await r.json();
      if (!r.ok) throw Error(v.error);
      setData(v);
      if (v.admin) {
        const draft: Week | undefined = v.draft;
        const duties: Duty[] = v.duties.map(
          (d: Duty) =>
            draft?.plan.duties.find((x) => identity(x) === identity(d)) || d,
        );
        const match =
          draft &&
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
                  count: 7,
                  breakAfter: 4,
                  breakMinutes: 20,
                }),
                duties,
              },
        );
        setWeek(match ? draft : undefined);
        if (draft && !match)
          setMessage(
            "Teaching assignments changed. Review the list and regenerate.",
          );
      }
    } catch (e) {
      setMessage((e as Error).message);
    }
  }, [student]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  function change(p: Plan) {
    setWeek(undefined);
    setPlan(p);
    setMessage("");
  }
  function preview(fn: () => Week) {
    try {
      const w = fn();
      checkWeek(w);
      setWeek(w);
      setMessage("Draft checked. No class, teacher or room clashes.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  async function save(action: string) {
    if (
      action !== "draft" &&
      !window.confirm(
        action === "publish"
          ? "Publish this week to students and staff?"
          : "Hide this timetable from students and staff?",
      )
    )
      return;
    setBusy(true);
    try {
      const r = await fetch("/api/timetable", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          session: data?.session,
          version: data?.version,
          week,
        }),
      });
      const res = await r.json();
      if (!r.ok) throw Error(res.error);
      setMessage(
        action === "draft"
          ? "Draft saved privately."
          : action === "publish"
            ? "Timetable published."
            : "Timetable withdrawn.",
      );
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-white text-[#0F2942] shadow-sm">
      <header className="flex items-center gap-3 bg-[#0F2942] p-5 text-white">
        <CalendarDays className="shrink-0 text-amber-300" />
        <div>
          <h2 className="font-heading text-lg font-bold">
            {data?.monitor || data?.closed
              ? "School Timetable"
              : student
                ? "Class Timetable"
                : "My Timetable"}
          </h2>
          <p className="text-xs text-slate-200">
            {data?.session}{" "}
            {data?.closed
              ? "· Closed"
              : data?.published
                ? "· Published"
                : "· Unpublished"}
          </p>
        </div>
      </header>
      <div className="space-y-4 p-4 sm:p-6">
        {!data && !message && <p>Loading timetable…</p>}
        {data?.closed && (
          <div className="space-y-4">
            <p className="text-sm">
              Scheduling opens when the 2027–28 session is activated. Students
              and staff cannot see this section yet.
            </p>
            <button className={button} disabled>
              Generate timetable
            </button>
          </div>
        )}
        {data?.admin && plan && (
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            <div className="flex flex-wrap gap-3">
              {(
                [
                  "start",
                  "end",
                  "count",
                  "length",
                  "breakAfter",
                  "breakMinutes",
                ] as const
              ).map((k, i) => (
                <label
                  key={k}
                  className="flex min-w-28 flex-1 flex-col gap-1 text-xs font-bold"
                >
                  {
                    [
                      "Start",
                      "Finish",
                      "Periods / day",
                      "Minutes each",
                      "Break after",
                      "Break (min)",
                    ][i]
                  }
                  <input
                    type={i < 2 ? "time" : "number"}
                    className={field}
                    value={plan[k]}
                    onChange={(e) =>
                      change({
                        ...plan,
                        [k]: i < 2 ? e.target.value : Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Monday–Saturday · Review all weekly counts before generating.
              Unassigned periods stay free. Use the same room name for a shared
              lab.
            </p>
            {!plan.duties.length && (
              <p>
                Complete class, section and subject assignments in teacher
                profiles first.
              </p>
            )}
            {[...new Set(plan.duties.map((d) => d.group))].sort().map((g) => (
              <details
                key={g}
                className="rounded-xl border border-slate-200 px-3"
              >
                <summary className="cursor-pointer py-3 text-sm font-bold">
                  {g} ·{" "}
                  {plan.duties
                    .filter((d) => d.group === g)
                    .reduce((s, d) => s + d.periods, 0)}{" "}
                  / {plan.count * 6} periods
                </summary>
                {plan.duties.map(
                  (d, i) =>
                    d.group === g && (
                      <div
                        className="flex flex-wrap items-center gap-2 border-t border-slate-100 py-2 text-xs"
                        key={i}
                      >
                        <span className="min-w-24 flex-1">
                          <b>{d.subject}</b>
                          <br />
                          {data.names[d.teacher]}
                        </span>
                        {(["periods", "room"] as const).map((k) => (
                          <label key={k}>
                            {k === "periods" ? "Weekly" : "Room"}
                            <input
                              type={k === "periods" ? "number" : "text"}
                              className={
                                field +
                                (k === "periods"
                                  ? " block w-16"
                                  : " block w-24")
                              }
                              value={d[k]}
                              onChange={(e) =>
                                change({
                                  ...plan,
                                  duties: plan.duties.map((x) =>
                                    x === d
                                      ? {
                                          ...d,
                                          [k]:
                                            k === "periods"
                                              ? +e.target.value
                                              : e.target.value,
                                        }
                                      : x,
                                  ),
                                })
                              }
                            />
                          </label>
                        ))}
                      </div>
                    ),
                )}
              </details>
            ))}
            <div className="flex flex-wrap gap-2">
              <button
                className={button}
                disabled={!plan.duties.length}
                onClick={() => preview(() => generate(plan))}
              >
                Generate timetable
              </button>
              {data.published && (
                <button className={field} onClick={() => save("withdraw")}>
                  Withdraw published week
                </button>
              )}
            </div>
          </fieldset>
        )}
        {message && (
          <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm">
            {message}
          </p>
        )}
        {week && data?.admin && (
          <>
            <h3 className="font-bold">Private draft</h3>
            <Viewer
              week={week}
              names={data.names}
              monitor
              edit={(w) => {
                if (!busy) preview(() => w);
              }}
            />
            <div className="flex flex-wrap justify-center gap-2">
              <button
                disabled={busy}
                className={field}
                onClick={() => save("draft")}
              >
                Save draft
              </button>
              <button
                disabled={busy}
                className={button}
                onClick={() => save("publish")}
              >
                Publish timetable
              </button>
            </div>
          </>
        )}
        {data && !data.closed && !data.admin && !data.published && (
          <p>No timetable published yet.</p>
        )}
        {data?.published && (
          <>
            {data.monitor && <h3 className="font-bold">Published week</h3>}
            {!!data.cover?.length && (
              <aside className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm">
                <strong>Suggested cover today</strong>
                {data.cover.map((l) => {
                  const d = data.published!.plan.duties[l.duty];
                  return (
                    <p key={l.slot + "-" + l.duty}>
                      P{1 + (l.slot % data.published!.plan.count)} · {d.group} ·{" "}
                      {d.subject} —{" "}
                      {l.cover
                        ? data.names[l.cover]
                        : "No free subject teacher"}
                    </p>
                  );
                })}
              </aside>
            )}
            <Viewer
              week={data.published}
              names={data.names}
              monitor={data.monitor}
            />
          </>
        )}
      </div>
    </section>
  );
}
