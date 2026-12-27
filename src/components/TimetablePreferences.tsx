"use client";

import { useCallback, useEffect, useState } from "react";
import "./TimetableGrid.css";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { CustomSelect } from "./CustomSelect";
import { subjectKey, type Preference, type StaffRule } from "@/lib/timetable";

type Options = {
  teacher: string;
  session: string;
  rule: StaffRule;
  choices: Preference[];
  catalog: Record<string, string[]>;
  revision: string | null;
};
const hints: Partial<Record<StaffRule, string>> = {
  foundation: "Nursery to UKG only",
  primary: "Classes 1–3 only",
  mixed: "Early years and 3rd B only",
  pe: "Physical Education · up to two regular periods",
  office: "Up to one regular period per day",
  chemistry: "Chemistry · classes 11 and 12 only",
  cover: "Cover only · no regular teaching periods",
};
export default function TimetablePreferences({
  session,
  teacher,
}: {
  session: string;
  teacher: string;
}) {
  const [data, set] = useState<Options>();
  const [rows, update] = useState<Preference[]>([]);
  const [editing, edit] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [message, say] = useState("");
  const load = useCallback(async () => {
    fail("");
    try {
      const r = await fetch("/api/timetable?view=preferences", {
        cache: "no-store",
      });
      if (!r.ok) throw Error();
      const v: Options = await r.json();
      if (v.teacher !== teacher || v.session !== session) throw Error();
      set(v);
      update(v.choices);
      fail("");
    } catch {
      fail(
        "Could not load your timetable profile. Refresh to check the active session.",
      );
    }
  }, [teacher, session]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  const cover = data?.rule === "cover";
  const available = Object.entries(data?.catalog || {}).filter(
    ([, items]) => items.length,
  );
  const subjects = [...new Set(available.flatMap(([, items]) => items))];
  async function save() {
    if (!data || busy) return;
    wait(true);
    fail("");
    say("");
    try {
      const r = await fetch("/api/timetable", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preferences",
          session,
          teacher,
          revision: data.revision,
          choices: rows,
        }),
      });
      const v = await r.json();
      if (!r.ok) throw Error(v.error || "Save failed. Please try again.");
      edit(false);
      say("Saved for " + session + ". Published lessons stay unchanged.");
      await load();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="tt-screen no-print overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0F2942] text-amber-300">
            <CalendarDays size={19} />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-[#0F2942]">
              My teaching subjects
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {session} ·{" "}
              {data
                ? data.revision
                  ? "Confirmed"
                  : "Confirm once for this session"
                : error ? "Preferences unavailable" : "Loading preferences"}
            </p>
          </div>
        </div>
        {data && (
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => {
              update(data.choices);
              edit(!editing);
              say("");
              fail("");
            }}
            disabled={busy}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-bold text-[#0F2942]"
          >
            {editing
              ? "Close"
              : data.revision
                ? "Edit subjects"
                : "Review & confirm"}
            <ChevronDown size={20} />
          </button>
        )}
      </div>
      {data && !editing && (
        <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 sm:px-5">
          {data.choices.map((r, i) => (
            <div className="rounded-xl bg-slate-50 p-3 text-xs" key={r.subject}>
              <p className="font-bold text-[#0F2942]">
                {i ? "Secondary" : "Primary"} · {r.subject}
              </p>
              <p className="mt-1 leading-relaxed text-slate-600">
                {r.groups.join(", ") || "Choose eligible sections"}
              </p>
            </div>
          ))}
          {hints[data.rule] && (
            <p className="text-xs text-slate-600 sm:col-span-2">
              {hints[data.rule]}
            </p>
          )}
        </div>
      )}
      {data && editing && (
        <fieldset
          disabled={busy}
          className="space-y-4 border-t border-slate-100 p-4 sm:p-5"
        >
          <p className="text-xs leading-relaxed text-slate-600">
            {hints[data.rule]} These choices help the school build your timetable. Choose only the sections you can teach for each
            subject. This does not change your ID card, class access or award
            rolls.{cover && " Leave both blank for general supervision."}
          </p>
          {[0, 1].map((i) => {
            if (i && (!rows[0] || subjects.length < 2)) return null;
            const row = rows[i];
            const label = i
              ? "Secondary subject (optional)"
              : "Primary subject";
            return (
              <div key={i} className="space-y-2">
                <p className="text-xs font-bold text-[#0F2942]">{label}</p>
                <CustomSelect
                  ariaLabel={label}
                  value={row?.subject || ""}
                  options={[
                    {
                      value: "",
                      label: i
                        ? "No secondary subject"
                        : cover
                          ? "General cover"
                          : "Choose a subject",
                    },
                    ...subjects
                      .filter(
                        (s) =>
                          subjectKey(s) !==
                          subjectKey(rows[1 - i]?.subject || ""),
                      )
                      .map((s) => ({ value: s, label: s })),
                  ]}
                  onChange={(s) => {
                    if (!s) {
                      update(rows.slice(0, i));
                      return;
                    }
                    if (s === row?.subject) return;
                    const next = [...rows];
                    next[i] = { subject: s, groups: [] };
                    update(next);
                  }}
                />
                {row && (
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="group"
                    aria-label={label + " sections"}
                  >
                    {available
                      .filter(([, items]) => items.includes(row.subject))
                      .map(([g]) => {
                        const selected = row.groups.includes(g);
                        return (
                          <button
                            key={g}
                            type="button"
                            aria-label={g}
                            aria-pressed={selected}
                            onClick={() =>
                              update(
                                rows.map((r, j) =>
                                  i === j
                                    ? {
                                        ...r,
                                        groups: selected
                                          ? r.groups.filter((x) => x !== g)
                                          : [...r.groups, g],
                                      }
                                    : r,
                                ),
                              )
                            }
                            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 aria-pressed:border-[#0F2942] aria-pressed:bg-[#0F2942] aria-pressed:text-white"
                          >
                            {selected && <Check size={13} />}
                            {g.replace(" (Section ", " (")}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            );
          })}
          {rows.some((p) => !p.groups.length) && (
            <p className="text-xs text-amber-900">
              Choose at least one class for each subject.
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              disabled={
                busy ||
                (!cover && !rows.length) ||
                rows.some((p) => !p.groups.length)
              }
              onClick={save}
              className="min-h-11 rounded-xl bg-[#0F2942] px-5 text-xs font-bold text-white disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save subjects"}
            </button>
            <button
              type="button"
              onClick={() => {
                update(data.choices);
                edit(false);
                fail("");
              }}
              className="px-3 text-xs font-bold text-slate-600"
            >
              Cancel
            </button>
          </div>
        </fieldset>
      )}
      {error && (
        <p role="alert" className="p-4 text-xs text-rose-800">
          {error}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void load()}
          >
            Reload
          </button>
        </p>
      )}
      {message && (
        <p
          role="status"
          className="px-4 pb-4 text-xs font-semibold text-emerald-800"
        >
          {message}
        </p>
      )}
    </section>
  );
}
