"use client";

import { useEffect, useState } from "react";
import { CustomSelect } from "@/components/CustomSelect";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";
import Image from "next/image";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import {
  start,
  end,
  dateLabel,
  todayIST,
  offset,
  calendarError,
  type Schedule,
  type Holiday,
} from "@/lib/academic-calendar";
import "./AcademicCalendar.css";

const months = Array.from(
  { length: 12 },
  (_, i) => new Date(Date.UTC(2027, i + 2, 1))
);
const monthName = (date: Date) =>
  date.toLocaleString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
const iso = (date: Date) => date.toISOString().slice(0, 10);
const tabs = ["Month", "Full year", "Exams", "Holidays"] as const;
type Tab = (typeof tabs)[number];
const url = "/api/academic-calendar";
const range = (from: string, to: string) =>
  dateLabel(from) + (from === to ? "" : " – " + dateLabel(to));

type CalendarEntry = {
  from: string;
  to: string;
  title: string;
  type: string;
  exam?: string;
};

function entries(data: Schedule): CalendarEntry[] {
  return [
    { from: start, to: start, title: "Classes begin", type: "Session" },
    ...data.exams.flatMap((e) => [
      ...e.days.map((day, i) => ({
        from: day,
        to: day,
        exam: e.name,
        title: e.name + " · Paper " + (i + 1),
        type: "Exam",
      })),
      {
        from: e.result,
        to: e.result,
        exam: e.name,
        title: e.name + " result",
        type: "Result",
      },
    ]),
    ...data.holidays.map((h) => ({
      ...h,
      type: h.confirmed ? "Holiday" : "Tentative",
    })),
  ].sort((a, b) => a.from.localeCompare(b.from));
}

const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthOptions = months.map((m, i) => ({
  value: String(i),
  label: monthName(m),
}));
const categories = [
  "Exam",
  "Result",
  "Holiday",
  "Tentative",
  "Sunday",
  "Session",
];
const labels: Record<string, string> = { Session: "Classes begin" };
const shortLabels: Record<string, string> = {
  Result: "RES",
  Holiday: "HOL",
  Tentative: "TBC",
  Sunday: "SUN",
  Session: "Start",
};

function monthDays(first: Date) {
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return Array.from({ length: count }, (_, i) => offset(iso(first), i));
}

function dayInfo(events: ReturnType<typeof entries>, d: string) {
  const sunday = new Date(d).getUTCDay() === 0;
  // Keep Sundays visible within a long vacation, retaining its tentative marker.
  const main =
    events.find((e) => e.type !== "Tentative") ??
    events.find((e) => e.from === e.to) ??
    (sunday ? undefined : events[0]);
  const kind = main?.type ?? (sunday ? "Sunday" : "");
  return {
    sunday,
    kind,
    pending:
      kind !== "Tentative" && events.some((e) => e.type === "Tentative"),
    exam: main?.exam,
    label:
      main?.type === "Exam"
        ? main.exam ?? kind
        : kind === "Session"
          ? "Start"
          : kind,
  };
}

function Legend() {
  return (
    <div className="academic-legend">
      {categories.map((t) => (
        <span key={t}>
          <i data-kind={t} aria-hidden="true" />
          {labels[t] ?? t}
        </span>
      ))}
    </div>
  );
}

function PrintHeader({ title }: { title: string }) {
  return (
    <header className="academic-mast">
      <Image
        src="/emphss-crest-v3.png?v=5"
        alt="EMPHSS Royal Crest"
        width={80}
        height={80}
        unoptimized
        loading="eager"
      />
      <div>
        <h1>English Medium Public Higher Secondary School</h1>
        <p>Bawli, Saaj, Thana Mandi, Rajouri (J&amp;K) • Recognised &amp; Affiliated with JKBOSE</p>
        <div className="academic-publication">
          <strong>{title}</strong>
          <span>Session 2027–28</span>
        </div>
      </div>
    </header>
  );
}

function PaperDates({ days }: { days: string[] }) {
  const groups = new Map<string, number[]>();
  for (const day of days) {
    const month = day.slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month)!.push(Number(day.slice(-2)));
  }
  return (
    <>
      {Array.from(groups, ([month, values]) => (
        <div key={month}>
          <b>
            {new Date(month + "-01").toLocaleString("en-GB", {
              month: "short",
              timeZone: "UTC",
            })}
          </b>
          {"  "}
          {values.join(", ")}
        </div>
      ))}
    </>
  );
}

function PrintCalendar({ data }: { data: Schedule }) {
  const events = entries(data);
  const holidays = [...data.holidays].sort((a, b) =>
    a.from.localeCompare(b.from)
  );
  return (
    <div id="calendar-print" className="academic-print">
      <section className="academic-sheet">
        <PrintHeader title="Official Academic Calendar" />
        <Legend />
        <div className="academic-atlas">
          {months.map((m) => (
            <div key={iso(m)} className="academic-mini">
              <h2>
                {monthName(m).split(" ")[0]}
                <span>{m.getUTCFullYear()}</span>
              </h2>
              <div className="academic-mini-grid">
                {week.map((w) => (
                  <small key={w}>{w.slice(0, 2)}</small>
                ))}
                {monthDays(m).map((d, i) => {
                  const { kind, pending, exam } = dayInfo(
                    events.filter((e) => e.from <= d && e.to >= d),
                    d
                  );
                  return (
                    <span
                      key={d}
                      data-kind={kind}
                      data-pending={pending || undefined}
                      style={
                        i === 0
                          ? { gridColumnStart: ((m.getUTCDay() + 6) % 7) + 1 }
                          : undefined
                      }
                    >
                      {i + 1}
                      {exam && <b>{exam}</b>}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="academic-strip">
          {data.exams.map((e) => (
            <div key={e.name}>
              <strong>{e.name}</strong> <b>{e.marks} marks</b>
              <div>{range(e.days[0], e.days[9])}</div>
              <span>Result · {dateLabel(e.result)}</span>
            </div>
          ))}
        </div>
        <footer>
          <b>Nursery to Class X · EMPHSS Bawli</b>
          <span>1 March 2027 – 29 February 2028</span>
        </footer>
      </section>
      <section className="academic-sheet">
        <PrintHeader title="Examination &amp; Holiday Schedule" />
        <h3>
          Examination schedule <small>100 marks per subject</small>
        </h3>
        <table>
          <thead>
            <tr>
              <th>Exam</th>
              <th>Paper dates</th>
              <th>Result</th>
              <th>Marks</th>
            </tr>
          </thead>
          <tbody>
            {data.exams.map((e) => (
              <tr key={e.name}>
                <th>{e.name}</th>
                <td>
                  <PaperDates days={e.days} />
                </td>
                <td>{dateLabel(e.result)}</td>
                <td>{e.marks}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>
          School holidays <small>March 2027 – February 2028</small>
        </h3>
        <div className="academic-holiday-key">
          <span>
            <b>H</b> Confirmed holiday
          </span>
          <span>
            <b>?</b> Tentative date · subject to confirmation
          </span>
        </div>
        <div className="academic-columns">
          {holidays.map((h, i) => (
            <div
              key={i}
              className="academic-print-holiday"
              data-tbc={!h.confirmed || undefined}
            >
              <b>{h.confirmed ? "H" : "?"}</b>
              <div>
                <strong>{range(h.from, h.to)}</strong> {h.title}
              </div>
            </div>
          ))}
        </div>
        <footer>
          <b>EMPHSS · Bawli (Rajouri)</b>
          <span>
            Saturday is a working day. School remains closed on Sundays.
          </span>
        </footer>
      </section>
    </div>
  );
}

function DateField({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-bold text-slate-600">{label}</span>
      <RoyalDatePicker
        ariaLabel={label}
        value={value}
        min={start}
        max={end}
        size="sm"
        onChange={change}
      />
    </div>
  );
}

function ExamList({ data }: { data: Schedule }) {
  return (
    <div className="academic-summary">
      {data.exams.map((e) => (
        <div key={e.name}>
          <strong>{e.name}</strong>
          <span>{range(e.days[0], e.days[9])}</span>
          <span>Result · {dateLabel(e.result)}</span>
          <b>{e.marks} marks</b>
        </div>
      ))}
    </div>
  );
}

export default function AcademicCalendar({
  editable = false,
}: {
  editable?: boolean;
}) {
  const [saved, setSaved] = useState<{ data: Schedule; version: string }>();
  const [draft, setDraft] = useState<Schedule>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("Month");
  const [day, setDay] = useState(start);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        const now = todayIST();
        if (now >= start && now <= end) setDay(now);
        setSaved(json);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setMessage(error.message || "Could not load calendar.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!draft) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft]);

  if (!saved) {
    return (
      <div className="academic-panel" role="status">
        {message || "Loading calendar…"}
      </div>
    );
  }

  const data = draft ?? saved.data;
  const problem = calendarError(data);
  const month = months.findIndex((m) => iso(m).slice(0, 7) === day.slice(0, 7));
  const first = months[month];
  const days = monthDays(first);
  const items = entries(data);
  const forDay = (d: string) =>
    items.filter((item) => item.from <= d && item.to >= d);
  const selected = forDay(day);
  const closedSunday = new Date(day).getUTCDay() === 0;

  function agenda(from: string, until: string) {
    const papers = data.exams.flatMap((e) => {
      const dates = e.days.filter((d) => d >= from && d <= until);
      return dates.length
        ? [
            {
              from: dates[0],
              to: dates[dates.length - 1],
              type: "Exam",
              title: e.name + " papers",
            },
          ]
        : [];
    });
    return [
      ...items.filter(
        (e) => e.type !== "Exam" && e.from <= until && e.to >= from
      ),
      ...papers,
    ].sort((a, b) => a.from.localeCompare(b.from));
  }

  const holidayList = data.holidays
    .map((h, i) => ({ h, i }))
    .sort((a, b) => a.h.from.localeCompare(b.h.from));
  const showEditor = editable && editing;

  function update(fn: (d: Schedule) => void) {
    const copy = structuredClone(data);
    fn(copy);
    setDraft(copy);
    setMessage("");
  }

  function changeHoliday(i: number, fields: Partial<Holiday>) {
    update((d) => Object.assign(d.holidays[i], fields));
  }

  function switchMonth(i: number) {
    setDay(iso(months[i]));
    setTab("Month");
  }

  function handlePrintPdf() {
    const prevTitle = document.title;
    document.title = "EMPHSS-Academic-Calendar-2027-28";
    const restore = () => {
      document.title = prevTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1500);
  }

  async function save() {
    if (!draft || !saved || problem || busy) return;
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: draft, version: saved.version }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setSaved({ data: draft, version: json.version });
      setDraft(undefined);
      setEditing(false);
      setMessage("Calendar saved successfully.");
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not save. Please retry."
      );
    } finally {
      setBusy(false);
    }
  }

  const confirmedHolidayCount = data.holidays.filter((h) => h.confirmed).length;

  return (
    <section className="academic-calendar" aria-label="Academic Calendar">
      {/* Refined Royal Navy & Metallic Gold Executive Hero */}
      <header className="academic-head">
        <div className="academic-head-info">
          <div className="academic-head-eyebrow">
            <CalendarDays size={12} />
            <span>EMPHSS Bawli • Session 2027–28</span>
          </div>
          <h1>Academic Calendar</h1>
          <p>
            1 Mar 2027 – 29 Feb 2028 ·{" "}
            <span className="whitespace-nowrap">Nursery to Class X</span> ·{" "}
            <span className="whitespace-nowrap">
              {data.exams.length} Exams · {confirmedHolidayCount} Confirmed Holidays
            </span>
          </p>
        </div>

        <div className="academic-actions">
          {!editing && (
            <button
              type="button"
              className="academic-btn-light"
              onClick={handlePrintPdf}
            >
              <Printer size={14} />
              <span>Print / PDF</span>
            </button>
          )}
          {editable && !editing && (
            <button
              type="button"
              className="academic-gold"
              onClick={() => {
                setEditing(true);
                setMessage("");
                if (tab !== "Holidays") setTab("Exams");
              }}
            >
              <Pencil size={13} />
              <span>Edit Calendar</span>
            </button>
          )}
          {!editable && <span className="academic-readonly-pill">View Only</span>}
        </div>
      </header>

      {/* Clean Segmented 4-Tab Bar */}
      <nav className="academic-tabs" aria-label="Calendar views">
        {tabs.map((t) => (
          <button
            type="button"
            key={t}
            aria-pressed={t === tab}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </nav>

      {/* Compact Sticky Edit Toolbar */}
      {showEditor && (
        <div className="academic-toolbar">
          <div className="academic-toolbar-text">
            <b>{draft ? "Unsaved changes" : "Editing calendar"}</b>
            {problem && <p role="alert">{problem}</p>}
          </div>
          <div className="academic-actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft(undefined);
                setEditing(false);
                setMessage("");
              }}
            >
              <X size={13} />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              className="academic-gold"
              disabled={!draft || !!problem || busy}
              onClick={save}
            >
              <Check size={13} />
              <span>{busy ? "Saving…" : "Save"}</span>
            </button>
          </div>
        </div>
      )}

      {message && (
        <p className="academic-status-banner" role="status">
          {message}
        </p>
      )}

      <fieldset disabled={busy} className="min-w-0">
        {tab === "Month" && (
          <div className="academic-split">
            <div className="academic-panel">
              <div className="academic-monthBar">
                <button
                  type="button"
                  aria-label="Previous month"
                  disabled={!month}
                  onClick={() => switchMonth(month - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <CustomSelect
                  ariaLabel="Choose month"
                  className="academic-picker"
                  size="sm"
                  options={monthOptions}
                  value={String(month)}
                  onChange={(value) => switchMonth(Number(value))}
                />
                <button
                  type="button"
                  aria-label="Next month"
                  disabled={month === 11}
                  onClick={() => switchMonth(month + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="academic-selection" aria-live="polite">
                <b>{dateLabel(day)}</b>
                <span>
                  {[
                    ...(closedSunday ? ["Sunday"] : []),
                    ...selected.map(
                      (e) =>
                        e.title + (e.type === "Tentative" ? " (tentative)" : "")
                    ),
                  ].join(" · ") || "Working day"}
                </span>
              </div>

              <div className="academic-grid">
                {week.map((w) => (
                  <small key={w}>{w}</small>
                ))}
                {days.map((d, i) => {
                  const events = forDay(d);
                  const { kind, label, sunday, pending } = dayInfo(events, d);
                  return (
                    <button
                      type="button"
                      key={d}
                      style={
                        i === 0
                          ? { gridColumnStart: ((first.getUTCDay() + 6) % 7) + 1 }
                          : undefined
                      }
                      aria-pressed={d === day}
                      aria-label={[
                        dateLabel(d),
                        ...events.map((e) => e.type + " " + e.title),
                        sunday ? "Sunday" : "",
                      ].join(" ")}
                      data-kind={kind}
                      data-pending={pending || undefined}
                      onClick={() => setDay(d)}
                    >
                      {i + 1}
                      <span>{label}</span>
                      <small>{shortLabels[kind] ?? label}</small>
                    </button>
                  );
                })}
              </div>
              <Legend />
            </div>

            <aside className="academic-panel" aria-live="polite">
              <div className="academic-detail">
                <small>SELECTED DAY</small>
                <h2>
                  {new Date(day).toLocaleDateString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    timeZone: "UTC",
                  })}
                </h2>
                {selected.map((e, i) => (
                  <div className="academic-row" key={i}>
                    <strong>{e.title}</strong>
                    <span data-kind={e.type}>{e.type}</span>
                  </div>
                ))}
                {!selected.length && (
                  <p>
                    {new Date(day).getUTCDay() === 0
                      ? "Sunday · School closed"
                      : "Working day"}
                  </p>
                )}
              </div>
              <h3>This month</h3>
              {agenda(days[0], days[days.length - 1]).map((e, i) => (
                <button
                  type="button"
                  className="academic-event"
                  key={i}
                  onClick={() => {
                    if (e.type === "Exam") setTab("Exams");
                    else setDay(e.from < days[0] ? days[0] : e.from);
                  }}
                >
                  <small>
                    <i data-kind={e.type} />
                    {range(e.from, e.to)} · {e.type}
                  </small>
                  {e.title}
                </button>
              ))}
            </aside>
          </div>
        )}

        {tab === "Full year" && (
          <div className="academic-year">
            {months.map((m, i) => {
              const from = iso(m);
              const until = i === 11 ? end : offset(iso(months[i + 1]), -1);
              return (
                <button
                  type="button"
                  key={i}
                  className="academic-panel"
                  onClick={() => switchMonth(i)}
                >
                  <h2>
                    {monthName(m)} <ChevronRight size={15} />
                  </h2>
                  {agenda(from, until).map((e, j) => (
                    <span key={j}>
                      <i data-kind={e.type} />
                      <b>{range(e.from, e.to)}</b> {e.title}
                      {e.type === "Tentative" && " (tentative)"}
                    </span>
                  ))}
                </button>
              );
            })}
          </div>
        )}

        {tab === "Exams" && (
          <div className="academic-panel">
            <h2>Exam schedule</h2>
            <p className="academic-subnote">
              10 paper days per exam ·{" "}
              {data.exams.reduce((n, e) => n + e.marks, 0)} marks per subject
              for the year
            </p>
            <ExamList data={data} />
            {data.exams.map((e, i) => (
              <details key={e.name} open={showEditor && i === 0}>
                <summary>
                  <span>{e.name} · Paper dates</span>
                  <small>
                    {range(e.days[0], e.days[9])} ({e.marks}m)
                  </small>
                </summary>
                {showEditor ? (
                  <div className="academic-fields">
                    {e.days.map((d, j) => (
                      <DateField
                        key={j}
                        label={e.name + " Paper " + (j + 1)}
                        value={d}
                        change={(v) =>
                          update((s) => {
                            s.exams[i].days[j] = v;
                          })
                        }
                      />
                    ))}
                    <DateField
                      label={e.name + " Result"}
                      value={e.result}
                      change={(v) =>
                        update((s) => {
                          s.exams[i].result = v;
                        })
                      }
                    />
                    <label>
                      <span>{e.name} Marks</span>
                      <input
                        type="number"
                        min="1"
                        max="99"
                        value={e.marks || ""}
                        onChange={(ev) =>
                          update((s) => {
                            s.exams[i].marks = Number(ev.target.value);
                          })
                        }
                      />
                    </label>
                  </div>
                ) : (
                  <div className="academic-papers">
                    {e.days.map((d) => (
                      <button
                        type="button"
                        key={d}
                        onClick={() => {
                          setDay(d);
                          setTab("Month");
                        }}
                      >
                        {dateLabel(d)}
                      </button>
                    ))}
                  </div>
                )}
              </details>
            ))}
          </div>
        )}

        {tab === "Holidays" && (
          <div className="academic-panel">
            <div className="academic-row academic-row-head">
              <h2>School holidays</h2>
              {showEditor && (
                <button
                  type="button"
                  className="academic-add-btn"
                  onClick={() =>
                    update((s) =>
                      s.holidays.unshift({
                        title: "",
                        from: day,
                        to: day,
                        confirmed: false,
                      })
                    )
                  }
                >
                  <Plus size={14} />
                  <span>Add holiday</span>
                </button>
              )}
            </div>
            <p className="academic-subnote">
              Confirmed holidays appear on the public Notice Board two days in
              advance. Tentative dates stay private.
            </p>
            {showEditor
              ? data.holidays.map((h, i) => (
                  <div key={i} className="academic-holiday">
                    <label>
                      <span>Holiday name</span>
                      <input
                        maxLength={100}
                        placeholder="e.g. Eid-ul-Fitr, Independence Day"
                        value={h.title}
                        onChange={(e) =>
                          changeHoliday(i, { title: e.target.value })
                        }
                      />
                    </label>
                    <DateField
                      label="From"
                      value={h.from}
                      change={(v) =>
                        changeHoliday(i, {
                          from: v,
                          to: h.from === h.to || h.to < v ? v : h.to,
                        })
                      }
                    />
                    <DateField
                      label="Through"
                      value={h.to}
                      change={(v) => changeHoliday(i, { to: v })}
                    />
                    <div className="academic-status">
                      <span>Status</span>
                      <CustomSelect
                        ariaLabel={"Status for " + (h.title || "new holiday")}
                        size="sm"
                        value={h.confirmed ? "Confirmed" : "Tentative"}
                        options={[
                          { label: "Confirmed", value: "Confirmed" },
                          { label: "Tentative", value: "Tentative" },
                        ]}
                        onChange={(value) =>
                          changeHoliday(i, { confirmed: value === "Confirmed" })
                        }
                      />
                    </div>
                    <button
                      type="button"
                      className="academic-remove-btn"
                      onClick={() => {
                        if (
                          !h.title ||
                          confirm("Remove " + h.title + " from this draft?")
                        ) {
                          update((s) => s.holidays.splice(i, 1));
                        }
                      }}
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                ))
              : holidayList.map(({ h, i }) => (
                  <div className="academic-row" key={i}>
                    <span className="academic-holiday-line">
                      <b>{range(h.from, h.to)}</b> · {h.title}
                    </span>
                    <span data-kind={h.confirmed ? "Holiday" : "Tentative"}>
                      {h.confirmed ? "Confirmed" : "Tentative"}
                    </span>
                  </div>
                ))}
          </div>
        )}
      </fieldset>

      <PrintCalendar data={saved.data} />
    </section>
  );
}
