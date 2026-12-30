"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CustomSelect } from "@/components/CustomSelect";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";
import Image from "next/image";
import {
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  FlaskConical,
  GraduationCap,
  Medal,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  calendarBounds,
  dateLabel,
  todayIST,
  offset,
  calendarError,
  proposeSchedule,
  isBoardOnlyExam,
  preBoardDayInfo,
  type ActivityKind,
  type Schedule,
  type Holiday,
  type SchoolActivity,
} from "@/lib/academic-calendar";
import {
  buildCalendarPrintHtml,
  CALENDAR_CATEGORIES as categories,
  CALENDAR_LABELS as labels,
  CALENDAR_WEEKDAYS as week,
  buildCalendarEntries as entries,
  computeExamGapMap,
  formatDateRange as range,
  isoDate as iso,
  monthDays,
  monthName,
  monthsFor,
  resolveDayInfo as dayInfo,
  shortActivityTag,
} from "@/lib/calendar-print";
import "./AcademicCalendar.css";

const CALENDAR_CREST = "/emphss-crest-v3.png?v=5";
let cachedCalendarCrestUri: string | null = null;

async function resolveCalendarCrestDataUri(
  imgEl?: HTMLImageElement | null
): Promise<string> {
  if (cachedCalendarCrestUri) return cachedCalendarCrestUri;
  if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
    try {
      const canvas = document.createElement("canvas");
      const size = Math.min(512, imgEl.naturalWidth);
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(imgEl, 0, 0, size, size);
        const uri = canvas.toDataURL("image/png");
        if (uri.startsWith("data:image/png;base64,")) {
          cachedCalendarCrestUri = uri;
          return uri;
        }
      }
    } catch {
      // Fallback to fetch
    }
  }
  try {
    const res = await fetch(CALENDAR_CREST, { cache: "force-cache" });
    if (res.ok) {
      const blob = await res.blob();
      const uri = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () =>
          resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => resolve("");
        reader.readAsDataURL(blob);
      });
      if (uri.startsWith("data:image/")) {
        cachedCalendarCrestUri = uri;
        return uri;
      }
    }
  } catch {
    // Fallback to absolute URL
  }
  return new URL(CALENDAR_CREST, window.location.origin).href;
}

function CategoryIcon({
  kind,
  size = 12,
  title,
}: {
  kind: string;
  size?: number;
  title?: string;
}) {
  if (kind === "Exam") return <BookOpenCheck size={size} className="shrink-0" />;
  if (kind === "PreBoard") return <GraduationCap size={size} className="shrink-0" />;
  if (kind === "Practical") return <FlaskConical size={size} className="shrink-0" />;
  if (kind === "Result") return <Trophy size={size} className="shrink-0" />;
  if (kind === "PTM") return <Users size={size} className="shrink-0" />;
  if (kind === "Holiday") return <Sun size={size} className="shrink-0" />;
  if (kind === "Tentative") return <CalendarClock size={size} className="shrink-0" />;
  if (kind === "Sunday") return <CalendarOff size={size} className="shrink-0" />;
  if (kind === "Session") return <Flag size={size} className="shrink-0" />;
  if (title && /sports/i.test(title)) return <Medal size={size} className="shrink-0" />;
  if (title && /picnic/i.test(title)) return <Compass size={size} className="shrink-0" />;
  if (title && /reopens/i.test(title)) return <Flag size={size} className="shrink-0" />;
  return <Sparkles size={size} className="shrink-0" />;
}

const tabs = ["Month", "Full year", "Exams", "Holidays"] as const;
type Tab = (typeof tabs)[number];
const url = "/api/academic-calendar";
const optionsFor = (months: Date[]) =>
  months.map((m, i) => ({
    value: String(i),
    label: monthName(m),
  }));
const shortLabels: Record<string, string> = {
  Result: "RES",
  Holiday: "HOL",
  Tentative: "TBC",
  Sunday: "SUN",
  Session: "Start",
  PreBoard: "Pre-B",
  Practical: "PRAC",
  PTM: "PTM",
};

function Legend() {
  return (
    <div className="academic-legend">
      {categories.map((t) => (
        <span key={t} className="academic-legend-pill" data-kind={t}>
          <CategoryIcon kind={t} size={11} />
          <span>{labels[t] ?? t}</span>
        </span>
      ))}
    </div>
  );
}

function PrintHeader({ title, year }: { title: string; year: number }) {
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
        <p>Bawli • Official Academic Session Calendar</p>
        <div className="academic-publication">
          <strong>{title}</strong>
          <span>
            Session {year}–{String(year + 1).slice(-2)}
          </span>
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

function PrintCalendar({ data, year }: { data: Schedule; year: number }) {
  const months = monthsFor(year);
  const { end } = calendarBounds(year);
  const events = entries(data, year);
  const gapMap = computeExamGapMap(data);
  const holidays = [...data.holidays].sort((a, b) =>
    a.from.localeCompare(b.from)
  );
  return (
    <div id="calendar-print" className="academic-print">
      <section className="academic-sheet">
        <PrintHeader year={year} title="Official Academic Calendar" />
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
                  const { kind, pending, exam, shortTag } = dayInfo(
                    events.filter((e) => e.from <= d && e.to >= d),
                    d
                  );
                  const badge = exam || shortTag;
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
                      {badge && <b>{badge}</b>}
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
              <strong>{e.name}</strong>{" "}
              <b>
                {isBoardOnlyExam(e.name) ? "10th–12th" : `${e.marks} marks`}
              </b>
              <div>{range(e.days[0], e.days[e.days.length - 1])}</div>
              <span>Result · {dateLabel(e.result)}</span>
            </div>
          ))}
        </div>
        <footer>
          <b>
            EMPHSS Bawli · F1–F6 (30m) + SA (70m) + Pre-Board &amp; Practicals
            (10th–12th)
          </b>
          <span>
            1 March {year} – {end.slice(8)} February {year + 1}
          </span>
        </footer>
      </section>
      <section className="academic-sheet">
        <PrintHeader year={year} title="Examination &amp; Holiday Schedule" />
        <h3>
          Examination schedule <small>F1–F6 (30) + SA (70) = 100 marks</small>
        </h3>
        <table>
          <thead>
            <tr>
              <th>Exam</th>
              <th>Paper dates</th>
              <th>Gap</th>
              <th>Result</th>
              <th>Marks</th>
            </tr>
          </thead>
          <tbody>
            {data.exams.map((e) => {
              const gap = gapMap.get(e.name);
              return (
                <tr key={e.name}>
                  <th>{e.name}</th>
                  <td>
                    <PaperDates days={e.days} />
                  </td>
                  <td>
                    {isBoardOnlyExam(e.name)
                      ? "Before Break"
                      : gap
                        ? `${gap.days}d`
                        : "Opening"}
                  </td>
                  <td>{dateLabel(e.result)}</td>
                  <td>{isBoardOnlyExam(e.name) ? "Board Prep" : e.marks}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <h3>
          School holidays{" "}
          <small>
            March {year} – February {year + 1}
          </small>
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
          <b>EMPHSS · Bawli</b>
          <span>
            Saturday is a working day. School remains closed on Sundays.
          </span>
        </footer>
      </section>
    </div>
  );
}

function DateField({
  year,
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  year: number;
  change: (v: string) => void;
}) {
  const { start, end } = calendarBounds(year);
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
  const gapMap = computeExamGapMap(data);
  return (
    <div className="academic-summary">
      {data.exams.map((e) => {
        const boardOnly = isBoardOnlyExam(e.name);
        const gap = gapMap.get(e.name);
        return (
          <div key={e.name} data-board={boardOnly || undefined}>
            <div className="academic-summary-name">
              <strong>{e.name}</strong>
              {boardOnly && <small>10th–12th</small>}
              {gap && (
                <em className="academic-gap-chip">
                  +{gap.days}d{gap.includesSummer ? " (incl. Summer)" : " gap"}
                </em>
              )}
            </div>
            <span>{range(e.days[0], e.days[e.days.length - 1])}</span>
            <span>Result · {dateLabel(e.result)}</span>
            <b>{boardOnly ? "Board Prep" : `${e.marks} marks`}</b>
          </div>
        );
      })}
    </div>
  );
}

export default function AcademicCalendar({
  editable = false,
}: {
  editable?: boolean;
}) {
  const [saved, setSaved] = useState<{
    data: Schedule;
    version: string;
    year: number;
    parentDatesOpen?: boolean;
  }>();
  const [parentDatesOpen, setParentDatesOpen] = useState(false);
  const [togglingParentDates, setTogglingParentDates] = useState(false);
  const year = saved?.year ?? 2027;
  const months = monthsFor(year);
  const { start, end } = calendarBounds(year);
  const monthOptions = optionsFor(months);
  const [draft, setDraft] = useState<Schedule>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("Month");
  const [day, setDay] = useState(start);
  const [editing, setEditing] = useState(false);
  const review = useRef<HTMLDialogElement>(null);
  const heroCrestRef = useRef<HTMLImageElement | null>(null);
  const proposal = useMemo(
    () =>
      editable && saved && draft
        ? proposeSchedule(saved.data, draft, todayIST(), saved.year)
        : null,
    [editable, saved, draft]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        const now = todayIST();
        const r = calendarBounds(json.year);
        setDay(now >= r.start && now <= r.end ? now : r.start);
        setSaved(json);
        setParentDatesOpen(Boolean(json.parentDatesOpen));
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
  const problem = calendarError(data, year);
  const month = months.findIndex(
    (m) => iso(m).slice(0, 7) === day.slice(0, 7)
  );
  const first = months[month >= 0 ? month : 0];
  const days = monthDays(first);
  const items = entries(data, year);
  const forDay = (d: string) =>
    items.filter((item) => item.from <= d && item.to >= d);
  const selected = forDay(day);
  const closedSunday = new Date(day).getUTCDay() === 0;
  const gapMap = computeExamGapMap(data);

  function agenda(from: string, until: string) {
    const papers = data.exams.flatMap((e) => {
      const dates = e.days.filter((d) => d >= from && d <= until);
      const boardOnly = isBoardOnlyExam(e.name);
      return dates.length
        ? [
            {
              from: dates[0],
              to: dates[dates.length - 1],
              type: boardOnly ? "PreBoard" : "Exam",
              title: boardOnly
                ? "Pre-Board (Classes 10th, 11th & 12th)"
                : `${e.name} papers (${e.marks}m)`,
            },
          ]
        : [];
    });
    return [
      ...items.filter(
        (e) =>
          e.type !== "Exam" &&
          e.type !== "PreBoard" &&
          e.from <= until &&
          e.to >= from
      ),
      ...papers,
    ].sort((a, b) => a.from.localeCompare(b.from));
  }

  const holidayList = data.holidays
    .map((h, i) => ({ h, i }))
    .sort((a, b) => a.h.from.localeCompare(b.h.from));
  const activityList = (data.activities ?? [])
    .map((a, i) => ({ a, i }))
    .sort((x, y) => x.a.from.localeCompare(y.a.from));
  const practicalList = activityList.filter(({ a }) => a.kind === "Practical");
  const ptmList = activityList.filter(({ a }) => a.kind === "PTM");
  const eventList = activityList.filter(({ a }) => a.kind === "Event");
  const preBoardExam = data.exams.find((e) => isBoardOnlyExam(e.name));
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

  function changeActivity(i: number, fields: Partial<SchoolActivity>) {
    update((d) => {
      if (!d.activities) d.activities = [];
      Object.assign(d.activities[i], fields);
    });
  }

  function switchMonth(i: number) {
    setDay(iso(months[i]));
    setTab("Month");
  }

  async function handlePrintPdf() {
    if (typeof window === "undefined" || !saved) return;
    const crestSrc = await resolveCalendarCrestDataUri(heroCrestRef.current);
    const html = buildCalendarPrintHtml(saved.data, year, crestSrc);

    // Offscreen full-dimension print iframe (popup-blocker proof, full Base64 crest, exact A4 color rendering)
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.left = "-12000px";
    iframe.style.top = "0";
    iframe.style.width = "794px";
    iframe.style.height = "1123px";
    iframe.style.border = "0";
    iframe.style.pointerEvents = "none";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };
    win.onafterprint = cleanup;
    setTimeout(cleanup, 60_000);

    const imgs = Array.from(doc.querySelectorAll("img"));
    if (imgs.length > 0) {
      await Promise.race([
        Promise.all(
          imgs.map(
            (img) =>
              new Promise<void>((resolve) => {
                const finish = () => {
                  if (typeof img.decode === "function") {
                    img.decode().catch(() => {}).finally(resolve);
                  } else {
                    resolve();
                  }
                };
                if (img.complete) finish();
                else {
                  img.onload = finish;
                  img.onerror = () => resolve();
                }
              })
          )
        ),
        new Promise<void>((resolve) => setTimeout(resolve, 1500)),
      ]);
    }

    win.requestAnimationFrame(() => {
      win.requestAnimationFrame(() => {
        try {
          win.focus();
          win.print();
        } catch {
          cleanup();
          window.print();
        }
      });
    });
  }

  async function handleToggleParentDates() {
    if (!editable || togglingParentDates) return;
    const next = !parentDatesOpen;
    const promptMsg = next
      ? "Turn ON Parent Important Dates? Students & parents will see ONLY their own wing's PTM dates (Nursery–5th vs 6th–12th), their class exams, school celebrations (Picnic, Teachers' Day, Sports Day, Children's Day) and confirmed holidays on their Student ID."
      : "Turn OFF Parent Important Dates? Important calendar dates & PTM schedules will be hidden from all Student IDs immediately.";
    if (!window.confirm(promptMsg)) return;
    setTogglingParentDates(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendarParentDatesOpen: next }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Could not update Parent Dates visibility.");
      }
      setParentDatesOpen(next);
      setMessage(
        next
          ? "Important Dates & Class-wise PTM are now LIVE on Student/Parent IDs (Nursery–5th and 6th–12th see their own wing's PTM dates)."
          : "Important Dates & PTM are now HIDDEN from Student/Parent IDs (Staff Only)."
      );
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not update visibility."
      );
    } finally {
      setTogglingParentDates(false);
    }
  }

  async function save(chosen: Schedule) {
    if (!draft || !saved || calendarError(chosen, year) || busy) return;
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, data: chosen, version: saved.version }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      review.current?.close();
      setSaved({ year, data: chosen, version: json.version });
      setDraft(undefined);
      setEditing(false);
      setMessage("Calendar saved successfully.");
    } catch (err) {
      review.current?.close();
      setMessage(
        err instanceof Error ? err.message : "Could not save. Please retry."
      );
    } finally {
      setBusy(false);
    }
  }

  const confirmedHolidayCount = data.holidays.filter((h) => h.confirmed).length;
  const faMarksSum = data.exams
    .filter((e) => !isBoardOnlyExam(e.name) && e.name !== "SA")
    .reduce((n, e) => n + e.marks, 0);
  const saMarks = data.exams.find((e) => e.name === "SA")?.marks ?? 70;

  return (
    <section className="academic-calendar" aria-label="Academic Calendar">
      {/* Executive Royal Navy & Gold Hero with Full-Color School Crest */}
      <header className="academic-head">
        <div className="academic-head-brand">
          <div className="academic-head-crest">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={heroCrestRef}
              src={CALENDAR_CREST}
              alt="EMPHSS Bawli Crest"
              width={56}
              height={56}
            />
          </div>
          <div className="academic-head-info">
            <div className="academic-head-eyebrow">
              <CalendarDays size={12} />
              <span>
                EMPHSS Bawli • Session {year}–{String(year + 1).slice(-2)}
              </span>
            </div>
            <h1>Official Academic Calendar</h1>
            <p className="hidden sm:block">
              1 Mar {year} – {end.slice(8)} Feb {year + 1} ·{" "}
              <span className="whitespace-nowrap">
                F1–F6 ({faMarksSum}m) + SA ({saMarks}m)
              </span>{" "}
              ·{" "}
              <span className="whitespace-nowrap">
                Alternating Pre-Board (1-Day Gap)
              </span>{" "}
              ·{" "}
              <span className="whitespace-nowrap">
                {confirmedHolidayCount} Confirmed Holidays
              </span>
            </p>
          </div>
        </div>

        <div className="academic-actions">
          {editable && !editing && (
            <button
              type="button"
              disabled={togglingParentDates}
              onClick={handleToggleParentDates}
              className={
                parentDatesOpen ? "academic-parent-on" : "academic-btn-light"
              }
              title="Show or hide class-specific PTM, Exams & Important School Dates on Student/Parent IDs"
            >
              <Users size={14} />
              <span>
                {togglingParentDates
                  ? "Updating…"
                  : parentDatesOpen
                    ? "Parent Dates: LIVE"
                    : "Parent Dates: OFF"}
              </span>
            </button>
          )}
          {!editing && (
            <button
              type="button"
              className="academic-btn-light"
              disabled={year > 2027 && saved.version === "initial"}
              onClick={handlePrintPdf}
            >
              <Printer size={14} />
              <span className="sm:hidden">Print PDF</span>
              <span className="hidden sm:inline">Print / PDF Almanac</span>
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
          {!editable && (
            <span className="academic-readonly-pill">View Only</span>
          )}
        </div>
      </header>

      {/* Clean Segmented 4-Tab Bar */}
      {year > 2027 && saved.version === "initial" && (
        <p
          role="status"
          className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"
        >
          Planning draft. Verify holidays and exam dates before saving or
          printing.
        </p>
      )}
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
            <b aria-live="polite">
              {proposal
                ? "New exam dates available"
                : draft
                  ? "Unsaved changes"
                  : "Editing calendar"}
            </b>
            {!proposal && problem && <p role="alert">{problem}</p>}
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
              disabled={!draft || (!proposal && !!problem) || busy}
              onClick={() => {
                if (proposal) review.current?.showModal();
                else if (draft) save(draft);
              }}
            >
              <Check size={13} />
              <span>
                {busy ? "Saving…" : proposal ? "Review dates" : "Save"}
              </span>
            </button>
          </div>
        </div>
      )}

      {showEditor && proposal && draft && (
        <dialog
          ref={review}
          className="academic-review"
          aria-labelledby="review-title"
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <div className="academic-review-body">
            <h2 id="review-title">Review exam changes</h2>
            <p>
              Nothing has been saved yet. <strong>Pre-Board (10th–12th)</strong>{" "}
              and <strong>Final SA (1 Feb)</strong> stay strictly locked; only
              affected Formative Assessments (F1–F6) and reopening dates shift
              gently.
            </p>
            {proposal.shortened && (
              <p className="academic-review-note">
                The full vacation shift would conflict with later dates. This
                plan uses a smaller shift to keep SA fixed on 1 February.
              </p>
            )}
            {proposal.data.exams.map((exam, i) => {
              const old = saved.data.exams[i];
              const changed = exam.days.some((d, j) => d !== old.days[j]);
              if (!changed && exam.result === old.result) return null;
              return (
                <section key={exam.name}>
                  <h3>{exam.name}</h3>
                  <div className="academic-review-line">
                    <span>Dates</span>
                    <span>Current</span>
                    <strong>Proposed</strong>
                  </div>
                  <div className="academic-review-line">
                    <span>Papers</span>
                    <span>
                      {range(old.days[0], old.days[old.days.length - 1])}
                    </span>
                    <strong>
                      {range(exam.days[0], exam.days[exam.days.length - 1])}
                    </strong>
                  </div>
                  <div className="academic-review-line">
                    <span>Result</span>
                    <span>{dateLabel(old.result)}</span>
                    <strong>{dateLabel(exam.result)}</strong>
                  </div>
                  {changed && (
                    <details>
                      <summary>Compare all papers</summary>
                      {exam.days.map((d, j) => (
                        <div key={j} className="academic-review-line">
                          <span>Paper {j + 1}</span>
                          <span>{dateLabel(old.days[j])}</span>
                          <strong>{dateLabel(d)}</strong>
                        </div>
                      ))}
                    </details>
                  )}
                </section>
              );
            })}
          </div>
          <div className="academic-review-actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => review.current?.close()}
            >
              Back to edit
            </button>
            {!problem && (
              <button
                type="button"
                disabled={busy}
                onClick={() => save(draft)}
              >
                Save holidays only
              </button>
            )}
            <button
              type="button"
              className="academic-gold"
              disabled={busy}
              onClick={() => save(proposal.data)}
            >
              {busy ? "Saving…" : "Approve & save"}
            </button>
          </div>
        </dialog>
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
                  disabled={month <= 0}
                  onClick={() => switchMonth(month - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <CustomSelect
                  ariaLabel="Choose month"
                  className="academic-picker"
                  size="sm"
                  options={monthOptions}
                  value={String(month >= 0 ? month : 0)}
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
                        e.title +
                        (e.audience ? ` (${e.audience})` : "") +
                        (e.type === "Tentative" ? " (tentative)" : "")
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
                          ? {
                              gridColumnStart: ((first.getUTCDay() + 6) % 7) + 1,
                            }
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
                {closedSunday && (
                  <p className="mb-2 text-xs font-semibold text-slate-500">
                    Sunday · School closed
                  </p>
                )}
                {selected.map((e, i) => (
                  <div className="academic-row" key={i}>
                    <div className="min-w-0">
                      <strong>{e.title}</strong>
                      {e.audience && (
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                          {e.audience}
                        </p>
                      )}
                      {e.note && (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {e.note}
                        </p>
                      )}
                    </div>
                    <span data-kind={e.type} className="inline-flex items-center gap-1">
                      <CategoryIcon kind={e.type} size={11} title={e.title} />
                      <span>{labels[e.type] ?? e.type}</span>
                    </span>
                  </div>
                ))}
                {!selected.length && !closedSunday && <p>Working day</p>}
              </div>
              <h3>This month</h3>
              {agenda(days[0], days[days.length - 1]).map((e, i) => (
                <button
                  type="button"
                  className="academic-event"
                  key={i}
                  onClick={() => {
                    if (e.type === "Exam" || e.type === "PreBoard")
                      setTab("Exams");
                    else setDay(e.from < days[0] ? days[0] : e.from);
                  }}
                >
                  <small>
                    <i data-kind={e.type} />
                    {range(e.from, e.to)} · {labels[e.type] ?? e.type}
                  </small>
                  {e.title}
                </button>
              ))}
            </aside>
          </div>
        )}

        {/* Sleek Full-Year View with Vivid Palette Dots */}
        {tab === "Full year" && (
          <div className="academic-year">
            {months.map((m, i) => {
              const from = iso(m);
              const until = i === 11 ? end : offset(iso(months[i + 1]), -1);
              const monthEvents = agenda(from, until);
              return (
                <div
                  key={i}
                  role="button"
                  tabIndex={0}
                  className="academic-year-card"
                  onClick={() => switchMonth(i)}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter" || ev.key === " ") {
                      ev.preventDefault();
                      switchMonth(i);
                    }
                  }}
                >
                  <div className="academic-year-card-head">
                    <h2>{monthName(m)}</h2>
                    <div className="academic-year-card-meta">
                      <span>
                        {monthEvents.length}{" "}
                        {monthEvents.length === 1 ? "item" : "items"}
                      </span>
                      <ChevronRight size={14} />
                    </div>
                  </div>
                  <div className="academic-year-card-list">
                    {monthEvents.length === 0 ? (
                      <p className="academic-year-empty">
                        Regular working month
                      </p>
                    ) : (
                      monthEvents.map((e, j) => (
                        <div className="academic-year-row" key={j}>
                          <span
                            className="academic-dot"
                            data-kind={e.type}
                            aria-hidden="true"
                          />
                          <span className="academic-year-date">
                            {range(e.from, e.to)}
                          </span>
                          <span className="academic-year-title">
                            {e.title}
                            {e.type === "Tentative" && (
                              <em className="academic-year-tbc">
                                {" "}
                                (tentative)
                              </em>
                            )}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "Exams" && (
          <div className="space-y-4">
            {/* JKBOSE Board Prep Window Card (Pre-Board + Practicals for 10th, 11th & 12th) */}
            {(preBoardExam || practicalList.length > 0) && (
              <div className="academic-board-card">
                <div className="academic-board-card-head">
                  <div className="flex items-center gap-2">
                    <FlaskConical size={16} className="text-rose-800 shrink-0" />
                    <h2>
                      JKBOSE Board Prep Window — Classes 10th, 11th &amp; 12th
                    </h2>
                  </div>
                  <span className="academic-board-pill">Board Classes Only</span>
                </div>
                <div className="academic-board-grid">
                  {preBoardExam && (
                    <div className="academic-board-tile" data-kind="PreBoard">
                      <span className="academic-board-kicker inline-flex items-center gap-1.5">
                        <GraduationCap size={13} />
                        <span>Alternating Pre-Board Exams (1-Day Prep Gap)</span>
                      </span>
                      <strong>
                        {range(
                          preBoardExam.days[0],
                          preBoardExam.days[preBoardExam.days.length - 1]
                        )}
                      </strong>
                      <div className="academic-pb-groups">
                        <div className="academic-pb-group-row">
                          <span className="academic-pb-badge academic-pb-badge-a">
                            10th &amp; 12th
                          </span>
                          <span>
                            {preBoardExam.days
                              .filter((_, idx) => preBoardDayInfo(idx).group === "A")
                              .map((d) => dateLabel(d))
                              .join(" · ")}
                          </span>
                        </div>
                        <div className="academic-pb-group-row">
                          <span className="academic-pb-badge academic-pb-badge-b">
                            Class 11th
                          </span>
                          <span>
                            {preBoardExam.days
                              .filter((_, idx) => preBoardDayInfo(idx).group === "B")
                              .map((d) => dateLabel(d))
                              .join(" · ")}
                          </span>
                        </div>
                      </div>
                      <p>
                        Every class gets <b>1+ full study holiday</b> between
                        papers · Result: <b>{dateLabel(preBoardExam.result)}</b>{" "}
                        (Before Winter Break)
                      </p>
                    </div>
                  )}
                  {practicalList.map(({ a, i }) => (
                    <div
                      key={i}
                      className="academic-board-tile"
                      data-kind="Practical"
                    >
                      <span className="academic-board-kicker inline-flex items-center gap-1.5">
                        <FlaskConical size={13} />
                        <span>Board Practicals Window</span>
                      </span>
                      <strong>{range(a.from, a.to)}</strong>
                      <p>
                        Starts immediately after <b>Pre-Board Result</b> ·
                        Completes cleanly before <b>Christmas &amp; Winter Break</b>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Main CCE Schedule + Inter-Exam Gap Strip */}
            <div className="academic-panel">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2>CCE Examination &amp; Pre-Board Schedule</h2>
                  <p className="academic-subnote">
                    F1–F6 ({faMarksSum} marks total, 5 marks each) + Summative
                    Assessment SA ({saMarks} marks) ={" "}
                    <strong>{faMarksSum + saMarks} marks per subject</strong> ·
                    Zero confirmed holidays inside any exam window.
                  </p>
                </div>
                <span className="academic-verified-badge">
                  <ShieldCheck size={13} />
                  <span>Clash-Free Dates</span>
                </span>
              </div>

              {/* Inter-Exam Clear-Day Gap Strip */}
              <div className="academic-gap-strip" aria-label="Gaps between exams">
                {Array.from(gapMap.entries()).map(([name, info]) => (
                  <div key={name} className="academic-gap-item">
                    <span>
                      {info.prevName} → {name}
                    </span>
                    <strong>
                      {info.days}d{info.includesSummer ? "*" : ""}
                    </strong>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                *F2 → F3 gap includes Summer Vacation; F6 → SA provides nearly 2
                months for full revision.
              </p>

              <ExamList data={data} />

              {data.exams.map((e, i) => {
                const boardOnly = isBoardOnlyExam(e.name);
                return (
                  <details key={e.name} open={showEditor && i === 0}>
                    <summary>
                      <span>
                        {e.name} ·{" "}
                        {boardOnly
                          ? "Classes 10th, 11th & 12th (Pre-Board)"
                          : "Paper dates"}
                      </span>
                      <small>
                        {range(e.days[0], e.days[e.days.length - 1])} (
                        {boardOnly ? "Board Prep" : `${e.marks}m`})
                      </small>
                    </summary>
                    {showEditor ? (
                      <div className="academic-fields">
                        {e.days.map((d, j) => {
                          const pb = boardOnly ? preBoardDayInfo(j) : null;
                          const fieldLabel = pb
                            ? `Day ${j + 1} · ${pb.shortBadge} (P${pb.paperNumber})`
                            : `${e.name} Paper ${j + 1}`;
                          return (
                            <DateField
                              year={year}
                              key={j}
                              label={fieldLabel}
                              value={d}
                              change={(v) =>
                                update((s) => {
                                  s.exams[i].days[j] = v;
                                })
                              }
                            />
                          );
                        })}
                        <DateField
                          year={year}
                          label={`${e.name} Result`}
                          value={e.result}
                          change={(v) =>
                            update((s) => {
                              s.exams[i].result = v;
                            })
                          }
                        />
                        {!boardOnly && (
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
                        )}
                      </div>
                    ) : (
                      <div className="academic-papers">
                        {e.days.map((d, j) => {
                          const pb = boardOnly ? preBoardDayInfo(j) : null;
                          return (
                            <button
                              type="button"
                              key={d}
                              onClick={() => {
                                setDay(d);
                                setTab("Month");
                              }}
                            >
                              {dateLabel(d)}
                              {pb && (
                                <em className="ml-1 not-italic font-bold text-rose-800">
                                  ({pb.shortBadge})
                                </em>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </details>
                );
              })}
            </div>
          </div>
        )}

        {tab === "Holidays" && (
          <div className="space-y-4">
            {/* Editable / Viewable School Activities: Practicals, Class-Wise PTM & Celebrations */}
            {showEditor ? (
              <div className="academic-panel">
                <div className="academic-row academic-row-head">
                  <div className="flex items-center gap-2">
                    <Compass size={16} className="text-sky-700" />
                    <h2>School Events, PTM &amp; Board Practicals</h2>
                  </div>
                  <button
                    type="button"
                    className="academic-add-btn"
                    onClick={() =>
                      update((s) => {
                        if (!s.activities) s.activities = [];
                        s.activities.unshift({
                          title: "School Celebration",
                          from: day,
                          to: day,
                          kind: "Event",
                          audience: "All Classes",
                          note: "",
                        });
                      })
                    }
                  >
                    <Plus size={14} />
                    <span>Add item</span>
                  </button>
                </div>
                <p className="academic-subnote">
                  Edit Picnic Day, Celebrations, Class-wise PTM rounds, or Board
                  Practicals window dates below. Single-day events/PTMs must fall
                  on a working day.
                </p>
                {activityList.map(({ a, i }) => (
                  <div key={i} className="academic-activity-editor mt-2">
                    <label>
                      <span>Title</span>
                      <input
                        maxLength={120}
                        value={a.title}
                        onChange={(ev) =>
                          changeActivity(i, { title: ev.target.value })
                        }
                      />
                    </label>
                    <div className="academic-status">
                      <span>Category</span>
                      <CustomSelect
                        ariaLabel={"Category for " + (a.title || "activity")}
                        size="sm"
                        value={a.kind}
                        options={[
                          { label: "School Event / Picnic", value: "Event" },
                          { label: "PTM (Class-wise)", value: "PTM" },
                          {
                            label: "Board Practicals (10–12)",
                            value: "Practical",
                          },
                        ]}
                        onChange={(value) =>
                          changeActivity(i, { kind: value as ActivityKind })
                        }
                      />
                    </div>
                    <DateField
                      year={year}
                      label="From"
                      value={a.from}
                      change={(v) =>
                        changeActivity(i, {
                          from: v,
                          to: a.from === a.to || a.to < v ? v : a.to,
                        })
                      }
                    />
                    <DateField
                      year={year}
                      label="Through"
                      value={a.to}
                      change={(v) => changeActivity(i, { to: v })}
                    />
                    <label>
                      <span>Classes / Wing</span>
                      <input
                        maxLength={80}
                        value={a.audience || ""}
                        placeholder="e.g. Nursery – Class 5th"
                        onChange={(ev) =>
                          changeActivity(i, { audience: ev.target.value })
                        }
                      />
                    </label>
                    <label>
                      <span>Note</span>
                      <input
                        maxLength={160}
                        value={a.note || ""}
                        placeholder="Optional note"
                        onChange={(ev) =>
                          changeActivity(i, { note: ev.target.value })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="academic-remove-btn"
                      onClick={() =>
                        update((s) => {
                          s.activities?.splice(i, 1);
                        })
                      }
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {/* 1. School Celebrations & Annual Picnic Day */}
                <div className="academic-panel">
                  <div className="academic-row academic-row-head">
                    <div className="flex items-center gap-2">
                      <Compass size={16} className="text-sky-700" />
                      <h2>School Celebrations &amp; Annual Picnic Day</h2>
                    </div>
                    <span data-kind="Event" className="academic-inline-tag">
                      {eventList.length} Days
                    </span>
                  </div>
                  <p className="academic-subnote">
                    Picnic scheduled in golden September weather right after
                    August exams; Teachers&apos; Day, Annual &amp; Parents&apos;
                    Day, and Children&apos;s Day clearly marked (Independence
                    Day &amp; Republic Day flag hoisting listed in Holidays
                    below).
                  </p>
                  {eventList.map(({ a, i }) => (
                    <div className="academic-row" key={i}>
                      <span className="academic-holiday-line">
                        <b>{range(a.from, a.to)}</b> · {a.title}
                        {a.note && (
                          <small className="block text-[11px] text-slate-500">
                            {a.note}
                          </small>
                        )}
                      </span>
                      <span data-kind="Event">
                        {shortActivityTag(a.title, a.kind)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* 2. Class-Wise Staggered Parent-Teacher Meetings (Internal Staff Draft) */}
                <div className="academic-panel">
                  <div className="academic-row academic-row-head">
                    <div className="flex items-center gap-2">
                      <Users size={16} className="text-violet-700" />
                      <h2>Class-Wise Parent–Teacher Meetings (PTM)</h2>
                    </div>
                    <span data-kind="PTM" className="academic-inline-tag">
                      Internal Staff Only
                    </span>
                  </div>
                  <p className="academic-subnote">
                    Staggered across two consecutive days (Pre-Primary/Primary
                    on Day 1, Middle/Senior Wing on Day 2) so parents face zero
                    rush. Visible to Admin, Principal &amp; Teachers only (not
                    exposed on Parent Portal).
                  </p>
                  {ptmList.map(({ a, i }) => (
                    <div className="academic-row" key={i}>
                      <span className="academic-holiday-line">
                        <b>{range(a.from, a.to)}</b> · {a.title}
                        {a.audience && (
                          <em className="academic-audience-chip">
                            {a.audience}
                          </em>
                        )}
                        {a.note && (
                          <small className="block text-[11px] text-slate-500">
                            {a.note}
                          </small>
                        )}
                      </span>
                      <span data-kind="PTM">PTM</span>
                    </div>
                  ))}
                </div>

                {/* 3. Board Practicals Window (10th, 11th & 12th) */}
                {practicalList.length > 0 && (
                  <div className="academic-panel">
                    <div className="academic-row academic-row-head">
                      <div className="flex items-center gap-2">
                        <FlaskConical size={16} className="text-orange-700" />
                        <h2>Board Practical Examinations Window</h2>
                      </div>
                      <span data-kind="Practical" className="academic-inline-tag">
                        10th, 11th &amp; 12th
                      </span>
                    </div>
                    {practicalList.map(({ a, i }) => (
                      <div className="academic-row" key={i}>
                        <span className="academic-holiday-line">
                          <b>{range(a.from, a.to)}</b> · {a.title}
                          {a.note && (
                            <small className="block text-[11px] text-slate-500">
                              {a.note}
                            </small>
                          )}
                        </span>
                        <span data-kind="Practical">Practicals</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* 4. School Holidays List */}
            <div className="academic-panel">
              <div className="academic-row academic-row-head">
                <h2>School Holidays</h2>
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
                {showEditor &&
                  " Moving a vacation recalculates upcoming exams. Review any proposed dates before saving."}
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
                        year={year}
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
                        year={year}
                        label="Through"
                        value={h.to}
                        change={(v) => changeHoliday(i, { to: v })}
                      />
                      <div className="academic-status">
                        <span>Status</span>
                        <CustomSelect
                          ariaLabel={
                            "Status for " + (h.title || "new holiday")
                          }
                          size="sm"
                          value={h.confirmed ? "Confirmed" : "Tentative"}
                          options={[
                            { label: "Confirmed", value: "Confirmed" },
                            { label: "Tentative", value: "Tentative" },
                          ]}
                          onChange={(value) =>
                            changeHoliday(i, {
                              confirmed: value === "Confirmed",
                            })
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
          </div>
        )}
      </fieldset>

      <PrintCalendar year={year} data={saved.data} />
    </section>
  );
}
