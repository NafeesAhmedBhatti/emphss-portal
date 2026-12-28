"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CustomSelect } from "@/components/CustomSelect";
import { RoyalDatePicker } from "@/components/RoyalDatePicker";
import Image from "next/image";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  FlaskConical,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  calendarBounds,
  clearDaysBetween,
  dateLabel,
  todayIST,
  offset,
  calendarError,
  proposeSchedule,
  isBoardOnlyExam,
  type ActivityKind,
  type Schedule,
  type Holiday,
  type SchoolActivity,
} from "@/lib/academic-calendar";
import "./AcademicCalendar.css";

const monthsFor = (year: number) =>
  Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, i + 2, 1)));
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
  shortTag?: string;
  audience?: string;
  note?: string;
};

function escapePrintHtml(v: string | number | null | undefined): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shortActivityTag(title: string, kind: ActivityKind): string {
  if (kind === "PTM") return "PTM";
  if (kind === "Practical") return "Prac";
  if (/picnic/i.test(title)) return "Picnic";
  if (/teacher/i.test(title)) return "T-Day";
  if (/children|bal diwas/i.test(title)) return "C-Day";
  if (/annual|parent/i.test(title)) return "Annual";
  return "Event";
}

function entries(data: Schedule, year: number): CalendarEntry[] {
  const { start } = calendarBounds(year);
  return [
    { from: start, to: start, title: "Classes begin", type: "Session" },
    ...data.exams.flatMap((e) => {
      const entryType = isBoardOnlyExam(e.name) ? "PreBoard" : "Exam";
      return [
        ...e.days.map((day, i) => ({
          from: day,
          to: day,
          exam: isBoardOnlyExam(e.name) ? "Pre-B" : e.name,
          title: isBoardOnlyExam(e.name)
            ? `Pre-Board (10th, 11th & 12th) · Paper ${i + 1}`
            : `${e.name} · Paper ${i + 1}`,
          type: entryType,
          note: e.subtitle,
        })),
        {
          from: e.result,
          to: e.result,
          exam: isBoardOnlyExam(e.name) ? "Pre-B" : e.name,
          title: isBoardOnlyExam(e.name)
            ? "Pre-Board Result (10th–12th)"
            : `${e.name} result`,
          type: "Result",
        },
      ];
    }),
    ...(data.activities ?? []).map((act) => ({
      from: act.from,
      to: act.to,
      title: act.title,
      type: act.kind,
      shortTag: shortActivityTag(act.title, act.kind),
      audience: act.audience,
      note: act.note,
    })),
    ...data.holidays.map((h) => ({
      ...h,
      type: h.confirmed ? "Holiday" : "Tentative",
    })),
  ].sort((a, b) => a.from.localeCompare(b.from));
}

const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const optionsFor = (months: Date[]) =>
  months.map((m, i) => ({
    value: String(i),
    label: monthName(m),
  }));

const categories = [
  "Exam",
  "PreBoard",
  "Practical",
  "Result",
  "Event",
  "PTM",
  "Holiday",
  "Tentative",
  "Sunday",
  "Session",
];

const labels: Record<string, string> = {
  Exam: "CCE Exam",
  PreBoard: "Pre-Board (10–12)",
  Practical: "Practicals (10–12)",
  Result: "Result",
  Event: "School Event",
  PTM: "PTM (Class-wise)",
  Holiday: "Holiday",
  Tentative: "Tentative",
  Sunday: "Sunday",
  Session: "Classes begin",
};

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

function monthDays(first: Date) {
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return Array.from({ length: count }, (_, i) => offset(iso(first), i));
}

function dayInfo(events: ReturnType<typeof entries>, d: string) {
  const sunday = new Date(d).getUTCDay() === 0;
  // Keep Sundays visibly closed even when inside a multi-day vacation or practical window.
  const main =
    events.find((e) => e.type !== "Tentative" && !(sunday && e.from !== e.to)) ??
    events.find((e) => e.from === e.to) ??
    (sunday ? undefined : events[0]);
  const kind = main?.type ?? (sunday ? "Sunday" : "");
  const badge =
    main?.type === "Exam" || main?.type === "PreBoard"
      ? main.exam ?? kind
      : main?.shortTag
        ? main.shortTag
        : kind === "Session"
          ? "Start"
          : kind;
  return {
    sunday,
    kind,
    pending:
      kind !== "Tentative" && events.some((e) => e.type === "Tentative"),
    exam: main?.exam,
    shortTag: main?.shortTag,
    label: badge,
  };
}

function computeExamGapMap(data: Schedule) {
  const nonBoard = data.exams.filter((e) => !isBoardOnlyExam(e.name));
  const map = new Map<
    string,
    { prevName: string; days: number; includesSummer: boolean }
  >();
  const summer = data.holidays.find((h) => /summer/i.test(h.title));
  for (let i = 1; i < nonBoard.length; i++) {
    const prev = nonBoard[i - 1];
    const curr = nonBoard[i];
    const prevEnd = prev.days[prev.days.length - 1];
    const currStart = curr.days[0];
    const days = clearDaysBetween(prevEnd, currStart);
    const includesSummer = Boolean(
      summer && summer.from >= prevEnd && summer.to <= currStart
    );
    map.set(curr.name, { prevName: prev.name, days, includesSummer });
  }
  return map;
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

function formatPaperDatesHtml(days: string[]): string {
  const groups = new Map<string, number[]>();
  for (const day of days) {
    const month = day.slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month)!.push(Number(day.slice(-2)));
  }
  return Array.from(groups, ([month, values]) => {
    const mon = new Date(month + "-01").toLocaleString("en-GB", {
      month: "short",
      timeZone: "UTC",
    });
    return `<div><b>${escapePrintHtml(mon)}</b> ${escapePrintHtml(values.join(", "))}</div>`;
  }).join("");
}

function buildCalendarPrintHtml(
  data: Schedule,
  year: number,
  origin: string
): string {
  const months = monthsFor(year);
  const { end } = calendarBounds(year);
  const events = entries(data, year);
  const gapMap = computeExamGapMap(data);
  const holidays = [...data.holidays].sort((a, b) =>
    a.from.localeCompare(b.from)
  );
  const activities = [...(data.activities ?? [])].sort((a, b) =>
    a.from.localeCompare(b.from)
  );
  const practicalActs = activities.filter((a) => a.kind === "Practical");
  const ptmActs = activities.filter((a) => a.kind === "PTM");
  const celebrationActs = activities.filter((a) => a.kind === "Event");
  const sessionLabel = `${year}–${String(year + 1).slice(-2)}`;
  const logoUrl = `${origin}/emphss-crest-v3.png?v=5`;

  const legendHtml = categories
    .map(
      (t) =>
        `<span><i class="sw sw-${t}"></i>${escapePrintHtml(labels[t] ?? t)}</span>`
    )
    .join("");

  const atlasHtml = months
    .map((m) => {
      const cells = monthDays(m)
        .map((d, i) => {
          const { kind, pending, exam, shortTag } = dayInfo(
            events.filter((e) => e.from <= d && e.to >= d),
            d
          );
          const styleAttr =
            i === 0
              ? ` style="grid-column-start:${((m.getUTCDay() + 6) % 7) + 1}"`
              : "";
          const badgeText = exam || shortTag || "";
          const badge = badgeText ? `<b>${escapePrintHtml(badgeText)}</b>` : "";
          return `<span class="cell ${kind ? "k-" + kind : ""}${pending ? " pending" : ""}"${styleAttr}>${i + 1}${badge}</span>`;
        })
        .join("");

      return `<div class="mini">
        <h2>${escapePrintHtml(monthName(m).split(" ")[0])}<span>${m.getUTCFullYear()}</span></h2>
        <div class="mini-grid">
          ${week.map((w) => `<small>${w.slice(0, 2)}</small>`).join("")}
          ${cells}
        </div>
      </div>`;
    })
    .join("");

  const stripHtml = data.exams
    .map((e) => {
      const boardOnly = isBoardOnlyExam(e.name);
      const gap = gapMap.get(e.name);
      return `<div class="strip-cell${boardOnly ? " strip-board" : ""}">
        <div class="strip-top"><strong>${escapePrintHtml(e.name)}</strong><b>${boardOnly ? "10th–12th" : `${e.marks} marks`}</b></div>
        <div class="strip-dates">${escapePrintHtml(range(e.days[0], e.days[e.days.length - 1]))}</div>
        <div class="strip-res">Result · ${escapePrintHtml(dateLabel(e.result))}${gap ? ` <span class="strip-gap">(${gap.days}d gap)</span>` : ""}</div>
      </div>`;
    })
    .join("");

  const examRowsHtml = data.exams
    .map((e) => {
      const boardOnly = isBoardOnlyExam(e.name);
      const gap = gapMap.get(e.name);
      const gapText = boardOnly
        ? "Before Break"
        : gap
          ? `${gap.days}d${gap.includesSummer ? "*" : ""}`
          : "Opening";
      return `<tr class="${boardOnly ? "row-board" : ""}">
        <th>${escapePrintHtml(e.name)}<div class="sub-note">${escapePrintHtml(e.subtitle || (boardOnly ? "Classes 10th, 11th & 12th" : ""))}</div></th>
        <td>${formatPaperDatesHtml(e.days)}</td>
        <td class="gap-col">${escapePrintHtml(gapText)}</td>
        <td class="res-col">${escapePrintHtml(dateLabel(e.result))}</td>
        <td class="num-col">${boardOnly ? "Board Prep" : `${e.marks}`}</td>
      </tr>`;
    })
    .join("");

  const faTotal = data.exams
    .filter((e) => !isBoardOnlyExam(e.name) && e.name !== "SA")
    .reduce((sum, e) => sum + e.marks, 0);
  const saMarks = data.exams.find((e) => e.name === "SA")?.marks ?? 70;

  const practicalHtml =
    practicalActs.length > 0
      ? `<div class="vip-box vip-prac">
          <div class="vip-box-title">Board Practical Examinations (Classes 10th, 11th &amp; 12th)</div>
          ${practicalActs
            .map(
              (a) =>
                `<div class="vip-row"><span class="pill pill-prac">${escapePrintHtml(range(a.from, a.to))}</span><div><strong>${escapePrintHtml(a.title)}</strong>${a.note ? ` — <span>${escapePrintHtml(a.note)}</span>` : ""}</div></div>`
            )
            .join("")}
        </div>`
      : "";

  const ptmAndEventsHtml = `<div class="vip-two-col">
    ${
      celebrationActs.length > 0
        ? `<div class="vip-box vip-event">
            <div class="vip-box-title">School Celebrations &amp; Picnic Day</div>
            ${celebrationActs
              .map(
                (a) =>
                  `<div class="vip-row"><span class="pill pill-event">${escapePrintHtml(range(a.from, a.to))}</span><div><strong>${escapePrintHtml(a.title)}</strong></div></div>`
              )
              .join("")}
          </div>`
        : ""
    }
    ${
      ptmActs.length > 0
        ? `<div class="vip-box vip-ptm">
            <div class="vip-box-title">Class-Wise Parent–Teacher Meetings (Internal Staff Schedule)</div>
            ${ptmActs
              .map(
                (a) =>
                  `<div class="vip-row"><span class="pill pill-ptm">${escapePrintHtml(range(a.from, a.to))}</span><div><strong>${escapePrintHtml(a.audience || a.title)}</strong> <span>(${escapePrintHtml(a.title.includes("PTM 1") ? "PTM 1" : a.title.includes("PTM 2") ? "PTM 2" : "PTM")})</span></div></div>`
              )
              .join("")}
          </div>`
        : ""
    }
  </div>`;

  const holidayRowsHtml = holidays
    .map(
      (h) =>
        `<div class="hol-row${!h.confirmed ? " tbc" : ""}">
          <b>${h.confirmed ? "H" : "?"}</b>
          <div><strong>${escapePrintHtml(range(h.from, h.to))}</strong> ${escapePrintHtml(h.title)}</div>
        </div>`
    )
    .join("");

  const mast = (subtitle: string) => `<header class="mast">
    <img src="${escapePrintHtml(logoUrl)}" alt="EMPHSS Crest" />
    <div>
      <h1>English Medium Public Higher Secondary School</h1>
      <p>Bawli &bull; Official Academic Session Calendar</p>
      <div class="pub"><strong>${escapePrintHtml(subtitle)}</strong><span>Session ${escapePrintHtml(sessionLabel)}</span></div>
    </div>
  </header>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>EMPHSS Academic Calendar ${escapePrintHtml(sessionLabel)}</title>
  <style>
    @page { size: A4 portrait; margin: 8.5mm 9.5mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { background: #ffffff; color: #0f2942; font-family: "Segoe UI", Arial, Helvetica, sans-serif; font-size: 9pt; line-height: 1.3; }
    .sheet { width: 100%; }
    .sheet + .sheet { page-break-before: always; break-before: page; }
    .mast { display: flex; align-items: center; gap: 4mm; padding-bottom: 2mm; border-bottom: 2pt solid #0f2942; box-shadow: 0 1.2pt 0 #d97706; }
    .mast img { width: 16.5mm; height: 16.5mm; object-fit: contain; flex: none; }
    .mast > div { flex: 1; text-align: center; }
    .mast h1 { font-size: 14pt; font-weight: 800; color: #0f2942; text-transform: uppercase; letter-spacing: -0.2pt; }
    .mast p { font-size: 8.2pt; color: #475569; margin: 0.5mm 0 1mm; }
    .pub { display: inline-flex; align-items: center; gap: 2.5mm; padding: 0.6mm 3.8mm; border-radius: 1.2mm; background: #fef7e6; border: 0.8pt solid #d97706; }
    .pub strong { font-size: 9pt; letter-spacing: 0.45pt; text-transform: uppercase; color: #0f2942; }
    .pub span { padding-left: 2.5mm; border-left: 1.2pt solid #b45309; font-size: 8.8pt; font-weight: 700; color: #92400e; }
    .legend { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1.2mm 2.6mm; padding: 2mm 0 1.8mm; font-size: 7.4pt; font-weight: 600; color: #334155; }
    .legend span { display: inline-flex; align-items: center; gap: 1mm; }
    .sw { display: inline-block; width: 2.4mm; height: 2.4mm; border-radius: 0.6mm; }
    .sw-Exam { background: #0f766e; }
    .sw-PreBoard { background: #be123c; }
    .sw-Practical { background: #c2410c; }
    .sw-Result { background: #15803d; }
    .sw-Event { background: #0284c7; }
    .sw-PTM { background: #7c3aed; }
    .sw-Holiday { background: #d97706; }
    .sw-Tentative { background: #ffffff; border: 1pt dashed #a8a29e; }
    .sw-Sunday { background: #94a3b8; }
    .sw-Session { background: #0f2942; }
    .atlas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2.1mm; }
    .mini { padding: 1.2mm 1.7mm; border: 0.7pt solid #cbd5e1; border-radius: 1.8mm; break-inside: avoid; }
    .mini h2 { display: flex; justify-content: space-between; align-items: center; margin: 0 0.8mm 0.7mm; font-size: 9.4pt; font-weight: 700; color: #0f2942; }
    .mini h2 span { font-size: 7.4pt; font-weight: 600; color: #64748b; }
    .mini-grid { display: grid; grid-template-columns: repeat(7, 1fr); grid-template-rows: 3.5mm; grid-auto-rows: 5.15mm; gap: 0.28mm; text-align: center; font-size: 8pt; font-variant-numeric: tabular-nums; }
    .mini-grid small { font-size: 6.6pt; font-weight: 700; line-height: 3.5mm; background: #eef2f6; color: #475569; }
    .cell { display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; border-radius: 0.8mm; position: relative; font-weight: 500; }
    .cell b { font-size: 5.1pt; font-weight: 800; line-height: 1; margin-top: 0.15mm; }
    .k-Exam { background: #e8f5f1; color: #0e5a50; font-weight: 700; border-bottom: 0.7pt solid #0f766e; }
    .k-PreBoard { background: #faf0f4; color: #881337; font-weight: 700; border-bottom: 0.7pt solid #be123c; }
    .k-Practical { background: #fdf3ec; color: #9a3412; font-weight: 700; border-bottom: 0.7pt solid #c2410c; }
    .k-Result { background: #15803d; color: #ffffff; font-weight: 700; border-radius: 40%; }
    .k-Event { background: #edf6fd; color: #0c4a6e; font-weight: 700; border-bottom: 0.7pt solid #0284c7; }
    .k-PTM { background: #f4f0fa; color: #5b21b6; font-weight: 700; border-bottom: 0.7pt solid #7c3aed; }
    .k-Holiday { background: #fef7e6; color: #92400e; font-weight: 700; border-bottom: 0.7pt solid #d97706; }
    .k-Tentative { background: #faf8f5; color: #78716c; border-bottom: 0.7pt dashed #a8a29e; }
    .k-Sunday { background: #f1f5f9; color: #64748b; }
    .k-Session { background: #0f2942; color: #ffffff; font-weight: 700; }
    .strip { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: 2.3mm; border: 0.7pt solid #cbd5e1; border-radius: 1.8mm; background: #f8fafc; overflow: hidden; }
    .strip-cell { padding: 1.6mm 2mm; border-right: 0.6pt solid #cbd5e1; border-bottom: 0.6pt solid #cbd5e1; font-size: 7.5pt; line-height: 1.35; }
    .strip-cell:nth-child(4n) { border-right: 0; }
    .strip-cell:nth-child(n+5) { border-bottom: 0; }
    .strip-board { background: #faf0f4; }
    .strip-top { display: flex; justify-content: space-between; align-items: baseline; }
    .strip-top strong { font-size: 8.8pt; color: #0f2942; }
    .strip-board .strip-top strong { color: #881337; }
    .strip-top b { font-size: 7pt; color: #475569; }
    .strip-dates { color: #334155; font-weight: 600; }
    .strip-res { color: #166534; font-weight: 700; }
    .strip-gap { color: #64748b; font-weight: 600; }
    footer { display: flex; justify-content: space-between; font-size: 7.8pt; border-top: 1.1pt solid #d97706; margin-top: 2.2mm; padding-top: 1.4mm; color: #334155; }
    h3 { display: flex; justify-content: space-between; align-items: baseline; font-size: 10.6pt; font-weight: 800; margin: 2.8mm 0 1.4mm; color: #0f2942; }
    h3 small { font-size: 7.8pt; font-weight: 600; color: #64748b; }
    table { width: 100%; border-collapse: collapse; font-size: 8.1pt; }
    thead { background: #0f2942; color: #ffffff; }
    th, td { padding: 1.15mm 2.2mm; border-bottom: 0.6pt solid #cbd5e1; text-align: left; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tbody tr.row-board { background: #faf0f4; }
    tbody th { font-size: 8.8pt; color: #0e5a50; font-weight: 800; }
    tbody tr.row-board th { color: #881337; }
    .sub-note { font-size: 6.8pt; font-weight: 500; color: #64748b; margin-top: 0.2mm; }
    td b { display: inline-block; width: 8mm; color: #0f2942; }
    .gap-col { color: #475569; font-weight: 700; white-space: nowrap; }
    .res-col { color: #166534; font-weight: 700; white-space: nowrap; }
    .num-col { text-align: right; font-weight: 700; white-space: nowrap; }
    .sum-row { background: #fef7e6 !important; font-weight: 800; }
    .vip-box { border-radius: 1.6mm; padding: 1.6mm 2.4mm; margin-top: 2mm; }
    .vip-box-title { font-size: 8pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.3pt; margin-bottom: 1mm; }
    .vip-prac { border: 0.7pt solid #fdba74; background: #fdf3ec; }
    .vip-prac .vip-box-title { color: #9a3412; }
    .vip-event { border: 0.7pt solid #bae6fd; background: #edf6fd; }
    .vip-event .vip-box-title { color: #0c4a6e; }
    .vip-ptm { border: 0.7pt solid #ddd6fe; background: #f4f0fa; }
    .vip-ptm .vip-box-title { color: #5b21b6; }
    .vip-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 2.4mm; }
    .vip-row { display: flex; align-items: baseline; gap: 1.8mm; font-size: 7.7pt; padding: 0.45mm 0; }
    .pill { display: inline-block; font-weight: 700; padding: 0.35mm 1.6mm; border-radius: 0.9mm; font-size: 7.2pt; white-space: nowrap; color: #ffffff; }
    .pill-prac { background: #c2410c; }
    .pill-event { background: #0284c7; }
    .pill-ptm { background: #7c3aed; }
    .hol-key { display: flex; gap: 5mm; margin-bottom: 1.4mm; padding: 1.1mm 2mm; background: #f8fafc; border: 0.6pt solid #e2e8f0; border-radius: 1.4mm; font-size: 7.7pt; }
    .hol-key b, .hol-row > b { display: inline-block; width: 4mm; text-align: center; border-radius: 0.7mm; background: #fef7e6; color: #92400e; font-size: 7pt; line-height: 4mm; }
    .hol-key span + span b, .hol-row.tbc > b { background: #faf8f5; color: #78716c; }
    .cols { columns: 2; column-gap: 5.5mm; column-rule: 0.6pt solid #cbd5e1; }
    .hol-row { display: grid; grid-template-columns: 4mm 1fr; gap: 1.6mm; padding: 0.85mm 0; font-size: 7.7pt; border-bottom: 0.5pt solid #e2e8f0; break-inside: avoid; }
    .hol-row strong { margin-right: 1mm; }
  </style>
</head>
<body>
  <section class="sheet">
    ${mast("Official Academic Calendar")}
    <div class="legend">${legendHtml}</div>
    <div class="atlas">${atlasHtml}</div>
    <div class="strip">${stripHtml}</div>
    <footer>
      <b>EMPHSS Bawli &bull; F1–F6 (${faTotal}m) + SA (${saMarks}m) = 100m &bull; Pre-Board &amp; Practicals (10th–12th)</b>
      <span>1 March ${year} – ${end.slice(8)} February ${year + 1}</span>
    </footer>
  </section>
  <section class="sheet">
    ${mast("Examinations, Practicals, Events, PTM & Holidays")}
    <h3>Examination Schedule <small>CCE Pattern: F1–F6 (${faTotal}m) + SA (${saMarks}m) = ${faTotal + saMarks} Marks &bull; *Includes Summer Break</small></h3>
    <table>
      <thead>
        <tr>
          <th>Assessment</th>
          <th>Paper Dates</th>
          <th>Gap</th>
          <th>Result</th>
          <th class="num-col">Marks</th>
        </tr>
      </thead>
      <tbody>
        ${examRowsHtml}
        <tr class="sum-row">
          <td colspan="4">Annual CCE Total per Subject (F1–F6 Formative ${faTotal} + SA Summative ${saMarks})</td>
          <td class="num-col">${faTotal + saMarks}</td>
        </tr>
      </tbody>
    </table>
    ${practicalHtml}
    ${ptmAndEventsHtml}
    <h3>School Holidays <small>March ${year} – February ${year + 1} &bull; Zero confirmed holidays inside exam dates</small></h3>
    <div class="hol-key">
      <span><b>H</b> Confirmed holiday</span>
      <span><b>?</b> Tentative date &bull; subject to confirmation</span>
    </div>
    <div class="cols">${holidayRowsHtml}</div>
    <footer>
      <b>EMPHSS &bull; Bawli</b>
      <span>Saturday is a working day. School remains closed on Sundays.</span>
    </footer>
  </section>
  <script>
    (function(){
      var done = false;
      function go(){ if(done) return; done = true; setTimeout(function(){ window.focus(); window.print(); }, 200); }
      var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
      if(!imgs.length){ window.onload = go; return; }
      var left = imgs.length;
      function tick(){ left--; if(left <= 0) go(); }
      imgs.forEach(function(im){ if(im.complete && im.naturalWidth > 0) tick(); else { im.addEventListener('load', tick); im.addEventListener('error', tick); } });
      setTimeout(go, 2200);
    })();
  </script>
</body>
</html>`;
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
  }>();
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

  function handlePrintPdf() {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const html = buildCalendarPrintHtml(saved!.data, year, origin);
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return;
    }
    const prevTitle = document.title;
    document.title = `EMPHSS-Academic-Calendar-${year}-${String(year + 1).slice(-2)}`;
    const restore = () => {
      document.title = prevTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1500);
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
      {/* Executive Royal Navy & Gold Hero */}
      <header className="academic-head">
        <div className="academic-head-info">
          <div className="academic-head-eyebrow">
            <CalendarDays size={12} />
            <span>
              EMPHSS Bawli • Session {year}–{String(year + 1).slice(-2)}
            </span>
          </div>
          <h1>Academic Calendar</h1>
          <p>
            1 Mar {year} – {end.slice(8)} Feb {year + 1} ·{" "}
            <span className="whitespace-nowrap">
              F1–F6 ({faMarksSum}m) + SA ({saMarks}m)
            </span>{" "}
            ·{" "}
            <span className="whitespace-nowrap">
              Pre-Board &amp; Practicals (10th–12th)
            </span>{" "}
            ·{" "}
            <span className="whitespace-nowrap">
              {confirmedHolidayCount} Confirmed Holidays
            </span>
          </p>
        </div>

        <div className="academic-actions">
          {!editing && (
            <button
              type="button"
              className="academic-btn-light"
              disabled={year > 2027 && saved.version === "initial"}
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
              Nothing has been saved yet. Formative Assessments (F1–F6) keep
              compact gaps while leaving a full 1.5+ month gap before SA.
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
                    <span data-kind={e.type}>
                      {labels[e.type] ?? e.type}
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
                      <span className="academic-board-kicker">
                        Pre-Board Written Exams
                      </span>
                      <strong>
                        {range(
                          preBoardExam.days[0],
                          preBoardExam.days[preBoardExam.days.length - 1]
                        )}
                      </strong>
                      <p>
                        Result: <b>{dateLabel(preBoardExam.result)}</b> ·
                        Completes cleanly before Winter Break
                      </p>
                    </div>
                  )}
                  {practicalList.map(({ a, i }) => (
                    <div
                      key={i}
                      className="academic-board-tile"
                      data-kind="Practical"
                    >
                      <span className="academic-board-kicker">
                        Board Practicals Window
                      </span>
                      <strong>{range(a.from, a.to)}</strong>
                      <p>
                        Starts <b>{dateLabel(a.from)}</b> · Must finish before{" "}
                        <b>{dateLabel(offset(a.to, 1))}</b> (ahead of JKBOSE
                        Board Exams)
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
                        {e.days.map((d, j) => (
                          <DateField
                            year={year}
                            key={j}
                            label={`${e.name} Paper ${j + 1}`}
                            value={d}
                            change={(v) =>
                              update((s) => {
                                s.exams[i].days[j] = v;
                              })
                            }
                          />
                        ))}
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
