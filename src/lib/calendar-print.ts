import {
  calendarBounds,
  clearDaysBetween,
  dateLabel,
  dateWithDay,
  isBoardOnlyExam,
  offset,
  preBoardDayInfo,
  type ActivityKind,
  type Schedule,
} from "./academic-calendar";

export const CALENDAR_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const CALENDAR_CATEGORIES = [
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
] as const;

export const CALENDAR_LABELS: Record<string, string> = {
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

export type CalendarEntry = {
  from: string;
  to: string;
  title: string;
  type: string;
  exam?: string;
  shortTag?: string;
  audience?: string;
  note?: string;
};

export const monthsFor = (year: number) =>
  Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(year, i + 3, 1)));

export const monthName = (date: Date) =>
  date.toLocaleString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export const formatDateRange = (from: string, to: string) =>
  dateWithDay(from) + (from === to ? "" : " – " + dateWithDay(to));

export function monthDays(first: Date) {
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return Array.from({ length: count }, (_, i) => offset(isoDate(first), i));
}

export function shortActivityTag(title: string, kind: ActivityKind): string {
  if (kind === "PTM") return "PTM";
  if (kind === "Practical") return "Prac";
  if (/picnic/i.test(title)) return "Picnic";
  if (/sports/i.test(title)) return "Sports";
  if (/reopens/i.test(title)) return "Reopen";
  if (/admit/i.test(title)) return "Admit";
  if (/report card|prize/i.test(title)) return "Prize";
  if (/teacher/i.test(title)) return "T-Day";
  if (/children|bal diwas/i.test(title)) return "C-Day";
  if (/annual|parent/i.test(title)) return "Annual";
  return "Event";
}

export function buildCalendarEntries(
  data: Schedule,
  year: number
): CalendarEntry[] {
  const { start } = calendarBounds(year);
  return [
    {
      from: start,
      to: start,
      title: "New Academic Session Begins (Classes Start)",
      type: "Session",
    },
    ...data.exams.flatMap((e) => {
      const boardOnly = isBoardOnlyExam(e.name);
      const entryType = boardOnly ? "PreBoard" : "Exam";
      return [
        ...e.days.map((day, i) => {
          if (boardOnly) {
            const pb = preBoardDayInfo(i);
            return {
              from: day,
              to: day,
              exam: pb.shortBadge,
              title: `Pre-Board · ${pb.classesLabel} (Paper ${pb.paperNumber})`,
              type: entryType,
              audience: pb.classesLabel,
              note: pb.prepGapNote,
            };
          }
          return {
            from: day,
            to: day,
            exam: e.name,
            title: `${e.name} · Paper ${i + 1}`,
            type: entryType,
            note: e.subtitle,
          };
        }),
        {
          from: e.result,
          to: e.result,
          exam: boardOnly ? "Pre-B" : e.name,
          title: boardOnly
            ? "Pre-Board Result & Feedback (10th, 11th & 12th)"
            : `${e.name} Result Declaration`,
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

export function resolveDayInfo(events: CalendarEntry[], d: string) {
  const sunday = new Date(d).getUTCDay() === 0;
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

export function computeExamGapMap(data: Schedule) {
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

function escapePrintHtml(v: string | number | null | undefined): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function printIconSvg(kind: string): string {
  const paths: Record<string, string> = {
    Exam: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="m9 9.5 2 2 4-4"/>',
    PreBoard:
      '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    Practical:
      '<path d="M10 2v7.31"/><path d="M14 9.3V2"/><path d="M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/>',
    Result:
      '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    Event:
      '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    PTM: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    Holiday:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    Tentative:
      '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    Sunday:
      '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 14 6 4"/><path d="m15 14-6 4"/>',
    Session:
      '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  };
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind] || paths.Event}</svg>`;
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

/**
 * Generates a luxury offset-press-grade 2-Page A4 Portrait Official School Calendar HTML document
 * ready for Chrome/Edge/Safari Print & Save-as-PDF with inline Base64 crest & crisp vector SVG icons.
 */
export function buildCalendarPrintHtml(
  data: Schedule,
  year: number,
  crestSrc: string
): string {
  const months = monthsFor(year);
  const { end } = calendarBounds(year);
  const events = buildCalendarEntries(data, year);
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
  const preBoardExam = data.exams.find((e) => isBoardOnlyExam(e.name));
  const preBoardGroupA = preBoardExam
    ? preBoardExam.days.filter((_, idx) => preBoardDayInfo(idx).group === "A")
    : [];
  const preBoardGroupB = preBoardExam
    ? preBoardExam.days.filter((_, idx) => preBoardDayInfo(idx).group === "B")
    : [];
  const sessionLabel = `${year}–${String(year + 1).slice(-2)}`;

  const legendHtml = CALENDAR_CATEGORIES.map(
    (t) =>
      `<span class="leg-pill leg-${t}">${printIconSvg(t)}<span>${escapePrintHtml(CALENDAR_LABELS[t] ?? t)}</span></span>`
  ).join("");

  const atlasHtml = months
    .map((m) => {
      const cells = monthDays(m)
        .map((d, i) => {
          const { kind, pending, exam, shortTag } = resolveDayInfo(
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
        <h2><span>${escapePrintHtml(monthName(m).split(" ")[0])}</span><small>${m.getUTCFullYear()}</small></h2>
        <div class="mini-grid">
          ${CALENDAR_WEEKDAYS.map((w, idx) => `<small${idx === 6 ? ' class="wk-sun"' : ""}>${w.slice(0, 2)}</small>`).join("")}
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
        <div class="strip-dates">${escapePrintHtml(formatDateRange(e.days[0], e.days[e.days.length - 1]))}</div>
        <div class="strip-res">${boardOnly ? `Alt. 1d Gap &bull; Res ${escapePrintHtml(dateLabel(e.result))}` : `Result · ${escapePrintHtml(dateLabel(e.result))}`}${gap ? ` <span class="strip-gap">(${gap.days}d)</span>` : ""}</div>
      </div>`;
    })
    .join("");

  const examRowsHtml = data.exams
    .map((e) => {
      const boardOnly = isBoardOnlyExam(e.name);
      const gap = gapMap.get(e.name);
      const gapText = boardOnly
        ? "1d Prep Gap"
        : gap
          ? `${gap.days}d${gap.includesSummer ? "*" : ""}`
          : "Opening";
      return `<tr class="${boardOnly ? "row-board" : ""}">
        <th>${escapePrintHtml(e.name)}<div class="sub-note">${escapePrintHtml(e.subtitle || (boardOnly ? "Alternating 10th & 12th ↔ 11th" : ""))}</div></th>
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

  const boardShowcaseHtml = `<div class="vip-two-col">
    ${
      preBoardExam
        ? `<div class="vip-box vip-pb">
            <div class="vip-box-title">${printIconSvg("PreBoard")}<span>Alternating Pre-Board Schedule (1-Day Prep Gap)</span></div>
            <div class="vip-row"><span class="pill pill-pb">10th &amp; 12th</span><div><strong>5 Papers:</strong> ${escapePrintHtml(preBoardGroupA.map((d) => dateLabel(d)).join(" · "))}</div></div>
            <div class="vip-row"><span class="pill pill-pb-alt">Class 11th</span><div><strong>5 Papers:</strong> ${escapePrintHtml(preBoardGroupB.map((d) => dateLabel(d)).join(" · "))}</div></div>
            <div class="vip-note">Every class gets 1+ full study holiday between papers &bull; Result: <strong>${escapePrintHtml(dateLabel(preBoardExam.result))}</strong> (Before Winter Break)</div>
          </div>`
        : ""
    }
    ${
      practicalActs.length > 0
        ? `<div class="vip-box vip-prac">
            <div class="vip-box-title">${printIconSvg("Practical")}<span>Board Practicals Window (10th, 11th &amp; 12th)</span></div>
            ${practicalActs
              .map(
                (a) =>
                  `<div class="vip-row"><span class="pill pill-prac">${escapePrintHtml(formatDateRange(a.from, a.to))}</span><div><strong>${escapePrintHtml(a.title)}</strong></div></div>
                  <div class="vip-note">${escapePrintHtml(a.note || "Completes cleanly ahead of JKBOSE Annual Board Exams")}</div>`
              )
              .join("")}
          </div>`
        : ""
    }
  </div>`;

  const ptmAndEventsHtml = `<div class="vip-two-col">
    ${
      celebrationActs.length > 0
        ? `<div class="vip-box vip-event">
            <div class="vip-box-title">${printIconSvg("Event")}<span>School Celebrations, Picnic, Sports &amp; Milestones</span></div>
            ${celebrationActs
              .map(
                (a) =>
                  `<div class="vip-row"><span class="pill pill-event">${escapePrintHtml(formatDateRange(a.from, a.to))}</span><div><strong>${escapePrintHtml(a.title)}</strong></div></div>`
              )
              .join("")}
          </div>`
        : ""
    }
    ${
      ptmActs.length > 0
        ? `<div class="vip-box vip-ptm">
            <div class="vip-box-title">${printIconSvg("PTM")}<span>Class-Wise Staggered PTMs (Internal Staff Schedule)</span></div>
            ${ptmActs
              .map(
                (a) =>
                  `<div class="vip-row"><span class="pill pill-ptm">${escapePrintHtml(formatDateRange(a.from, a.to))}</span><div><strong>${escapePrintHtml(a.audience || a.title)}</strong> <span>(${escapePrintHtml(a.title.includes("PTM 1") ? "PTM 1 · Mid-Year" : a.title.includes("PTM 2") ? "PTM 2 · Pre-Final" : "PTM")})</span></div></div>`
              )
              .join("")}
            <div class="vip-note">Staggered wing-wise across 2 days to ensure zero campus rush and quality parent interaction.</div>
            <div class="vip-subbox">
              <div class="vip-subbox-title">Official Session Guidelines</div>
              <div class="vip-guide-row">&bull; <strong>Portal:</strong> emphss.in (Live Marks Cards, Fees, Attendance &amp; Notices)</div>
              <div class="vip-guide-row">&bull; <strong>Attendance:</strong> Minimum 75% attendance required for SA &amp; Board Exams</div>
              <div class="vip-guide-row">&bull; <strong>Schedule:</strong> Monday to Saturday working; Sundays &amp; Gazetted holidays closed</div>
              <div class="vip-guide-row">&bull; <strong>Holiday Alerts:</strong> Confirmed closures publish on Notice Board 2 days prior</div>
            </div>
          </div>`
        : ""
    }
  </div>`;

  const holidayRowsHtml = holidays
    .map(
      (h) =>
        `<div class="hol-row${!h.confirmed ? " tbc" : ""}">
          <b>${h.confirmed ? "H" : "?"}</b>
          <div><strong>${escapePrintHtml(formatDateRange(h.from, h.to))}</strong> ${escapePrintHtml(h.title)}</div>
        </div>`
    )
    .join("");

  const mast = (subtitle: string, compact = false) => `<header class="mast${compact ? " mast-compact" : ""}">
    <div class="mast-lockup">
      <div class="crest-ring"><img src="${escapePrintHtml(crestSrc)}" alt="EMPHSS Crest" /></div>
      <div class="mast-text">
        <h1>ENGLISH MEDIUM PUBLIC HIGHER SECONDARY SCHOOL, BAWLI</h1>
        <div class="mast-sub-row">
          <span class="gold-rule"></span>
          <span class="pub"><strong>${escapePrintHtml(subtitle)}</strong><span>SESSION ${escapePrintHtml(sessionLabel)}</span></span>
          <span class="gold-rule"></span>
        </div>
      </div>
    </div>
  </header>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>EMPHSS Academic Calendar ${escapePrintHtml(sessionLabel)}</title>
  <style>
    @page { size: A4 portrait; margin: 6.5mm 7.5mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { width: 100%; background: #ffffff; color: #0f2942; font-family: "Segoe UI", "Helvetica Neue", Arial, Helvetica, sans-serif; font-size: 8.4pt; line-height: 1.26; }
    body { padding: 0.4mm; }
    .sheet {
      width: 100%;
      border: 1.5pt solid #0f2942;
      border-radius: 2.4mm;
      padding: 2.1mm 2.5mm 1.9mm;
      box-shadow: inset 0 0 0 1.2pt #ffffff, inset 0 0 0 2pt #d99b16;
      background: #ffffff;
    }
    .sheet + .sheet { page-break-before: always; break-before: page; }

    /* Luxury Offset-Press Royal Navy & Gold Masthead */
    .mast {
      background: linear-gradient(135deg, #081a2d 0%, #0f2942 54%, #183d63 100%);
      border-radius: 1.8mm;
      border-bottom: 2.2pt solid #eab308;
      padding: 2.2mm 3.4mm;
      color: #ffffff;
      text-align: center;
    }
    .mast-compact { padding: 1.6mm 3mm; }
    .mast-lockup { display: inline-flex; align-items: center; justify-content: center; gap: 3.2mm; max-width: 100%; }
    .crest-ring {
      width: 14.2mm; height: 14.2mm; border-radius: 50%;
      background: rgba(255, 255, 255, 0.08);
      border: 1pt solid rgba(250, 204, 21, 0.72);
      padding: 0.7mm; flex: none;
      display: flex; align-items: center; justify-content: center;
    }
    .mast-compact .crest-ring { width: 11.4mm; height: 11.4mm; }
    .crest-ring img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .mast-text { text-align: center; min-width: 0; }
    .mast h1 {
      font-size: 12.2pt; font-weight: 800; letter-spacing: 0.25pt;
      color: #ffffff; text-transform: uppercase; line-height: 1.15; white-space: nowrap;
    }
    .mast-compact h1 { font-size: 11.4pt; }
    .mast-sub-row { display: flex; align-items: center; justify-content: center; gap: 2mm; margin-top: 1.1mm; }
    .gold-rule { height: 0.8pt; flex: 1; background: linear-gradient(90deg, rgba(250,204,21,0.15), #facc15, rgba(250,204,21,0.15)); }
    .pub {
      display: inline-flex; align-items: center; gap: 2mm;
      padding: 0.45mm 3mm; border-radius: 999px;
      background: #fef3c7; border: 0.7pt solid #f59e0b; white-space: nowrap;
    }
    .pub strong { font-size: 7.5pt; font-weight: 800; letter-spacing: 0.4pt; text-transform: uppercase; color: #0f2942; }
    .pub span { padding-left: 1.8mm; border-left: 1pt solid #b45309; font-size: 7.5pt; font-weight: 800; color: #92400e; }

    /* Vector Icon Legend Bar */
    .ico { width: 2.7mm; height: 2.7mm; flex: none; display: inline-block; vertical-align: middle; }
    .legend {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 0.9mm 1.4mm;
      margin: 1.7mm 0 1.5mm; padding: 1.1mm 1.6mm;
      background: #f8fafc; border: 0.6pt solid #cbd5e1; border-radius: 1.5mm;
    }
    .leg-pill {
      display: inline-flex; align-items: center; gap: 0.85mm;
      padding: 0.4mm 1.5mm; border-radius: 999px;
      font-size: 6.7pt; font-weight: 700; white-space: nowrap;
    }
    .leg-Exam { background: #e6f6f3; color: #0e5a50; border: 0.5pt solid #99f6e4; }
    .leg-PreBoard { background: #fff0f3; color: #881337; border: 0.5pt solid #fecdd3; }
    .leg-Practical { background: #fff3e8; color: #9a3412; border: 0.5pt solid #fed7aa; }
    .leg-Result { background: #dcfce7; color: #166534; border: 0.5pt solid #86efac; }
    .leg-Event { background: #ebf6fe; color: #0c4a6e; border: 0.5pt solid #bae6fd; }
    .leg-PTM { background: #f3eeff; color: #5b21b6; border: 0.5pt solid #ddd6fe; }
    .leg-Holiday { background: #fef5dc; color: #92400e; border: 0.5pt solid #fde68a; }
    .leg-Tentative { background: #f7f5f2; color: #78716c; border: 0.6pt dashed #a8a29e; }
    .leg-Sunday { background: #f1f5f9; color: #475569; border: 0.5pt solid #cbd5e1; }
    .leg-Session { background: #0f2942; color: #fcd34d; border: 0.5pt solid #0f2942; }

    /* 12-Month Jewel-Tone Almanac Grid (Page 1) */
    .atlas { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.9mm; }
    .mini { border: 0.7pt solid #cbd5e1; border-radius: 1.7mm; overflow: hidden; background: #ffffff; break-inside: avoid; }
    .mini h2 {
      display: flex; justify-content: space-between; align-items: center;
      padding: 0.85mm 2mm;
      background: linear-gradient(90deg, #0f2942 0%, #193e62 100%);
      border-bottom: 1pt solid #eab308;
      color: #ffffff; font-size: 8.4pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4pt;
    }
    .mini h2 small { font-size: 6.9pt; font-weight: 700; color: #fcd34d; }
    .mini-grid {
      display: grid; grid-template-columns: repeat(7, 1fr);
      grid-template-rows: 3.35mm; grid-auto-rows: 5.05mm;
      gap: 0.28mm; padding: 0.85mm 1.05mm 1.05mm;
      text-align: center; font-size: 7.7pt; font-variant-numeric: tabular-nums;
    }
    .mini-grid small { font-size: 6.2pt; font-weight: 800; line-height: 3.35mm; background: #f1f5f9; color: #334155; border-radius: 0.5mm; }
    .mini-grid small.wk-sun { background: #fff1f2; color: #9f1239; }
    .cell { display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; border-radius: 0.75mm; position: relative; font-weight: 600; color: #1e293b; }
    .cell b { font-size: 4.7pt; font-weight: 800; line-height: 1; margin-top: 0.15mm; letter-spacing: -0.1pt; }
    .k-Exam { background: #e6f6f3; color: #0e5a50; font-weight: 800; border-bottom: 0.8pt solid #0f766e; }
    .k-PreBoard { background: #fff0f3; color: #881337; font-weight: 800; border-bottom: 0.8pt solid #be123c; }
    .k-Practical { background: #fff3e8; color: #9a3412; font-weight: 800; border-bottom: 0.8pt solid #c2410c; }
    .k-Result { background: #15803d; color: #ffffff; font-weight: 800; border-radius: 38%; }
    .k-Event { background: #ebf6fe; color: #0c4a6e; font-weight: 800; border-bottom: 0.8pt solid #0369a1; }
    .k-PTM { background: #f3eeff; color: #5b21b6; font-weight: 800; border-bottom: 0.8pt solid #6d28d9; }
    .k-Holiday { background: #fef5dc; color: #92400e; font-weight: 800; border-bottom: 0.8pt solid #d97706; }
    .k-Tentative { background: #f7f5f2; color: #78716c; border-bottom: 0.7pt dashed #a8a29e; }
    .k-Sunday { background: #f8fafc; color: #94a3b8; font-weight: 500; }
    .k-Session { background: #0f2942; color: #fcd34d; font-weight: 800; }

    /* Page 1 Bottom Exam Quick Strip */
    .strip { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: 1.9mm; border: 0.8pt solid #cbd5e1; border-radius: 1.6mm; background: #f8fafc; overflow: hidden; }
    .strip-cell { padding: 1.35mm 1.85mm; border-right: 0.6pt solid #cbd5e1; border-bottom: 0.6pt solid #cbd5e1; border-left: 2pt solid #0f766e; font-size: 7.1pt; line-height: 1.3; }
    .strip-cell:nth-child(4n) { border-right: 0; }
    .strip-cell:nth-child(n+5) { border-bottom: 0; }
    .strip-board { background: #fff0f3; border-left-color: #be123c; }
    .strip-top { display: flex; justify-content: space-between; align-items: baseline; }
    .strip-top strong { font-size: 8.3pt; color: #0f2942; font-weight: 800; }
    .strip-board .strip-top strong { color: #881337; }
    .strip-top b { font-size: 6.6pt; color: #475569; }
    .strip-dates { color: #1e293b; font-weight: 700; }
    .strip-res { color: #15803d; font-weight: 700; }
    .strip-gap { color: #64748b; font-weight: 600; }

    /* Page 2 Master Tables, Showcases & Holidays */
    .sec-head {
      display: flex; justify-content: space-between; align-items: center;
      margin: 1.6mm 0 0.8mm; padding: 0.7mm 1.8mm;
      background: #f1f5f9; border-left: 2.4pt solid #0f2942; border-radius: 0.9mm;
    }
    .sec-head-title { display: inline-flex; align-items: center; gap: 1.3mm; font-size: 8.4pt; font-weight: 800; color: #0f2942; text-transform: uppercase; letter-spacing: 0.3pt; }
    .sec-head small { font-size: 6.7pt; font-weight: 600; color: #475569; }

    table { width: 100%; border-collapse: collapse; font-size: 7.1pt; border: 0.7pt solid #cbd5e1; }
    thead { background: #0f2942; color: #ffffff; border-bottom: 1.4pt solid #eab308; }
    th, td { padding: 0.72mm 1.7mm; border-bottom: 0.5pt solid #cbd5e1; text-align: left; vertical-align: middle; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tbody tr.row-board { background: #fff0f3; }
    tbody th { font-size: 7.6pt; color: #0e5a50; font-weight: 800; }
    tbody tr.row-board th { color: #881337; }
    .sub-note { font-size: 5.9pt; font-weight: 500; color: #64748b; margin-top: 0.08mm; }
    td b { display: inline-block; width: 7.2mm; color: #0f2942; }
    .gap-col { color: #475569; font-weight: 700; white-space: nowrap; }
    .res-col { color: #15803d; font-weight: 700; white-space: nowrap; }
    .num-col { text-align: right; font-weight: 800; white-space: nowrap; }
    .sum-row { background: #fef5dc !important; font-weight: 800; color: #0f2942; }

    .vip-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 1.8mm; margin-top: 1.3mm; }
    .vip-box { border-radius: 1.5mm; padding: 1.1mm 1.8mm; break-inside: avoid; }
    .vip-box-title { display: flex; align-items: center; gap: 1.1mm; font-size: 7pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.22pt; margin-bottom: 0.65mm; }
    .vip-pb { border: 0.7pt solid #fda4af; border-left: 2.4pt solid #be123c; background: #fff5f7; }
    .vip-pb .vip-box-title { color: #881337; }
    .vip-prac { border: 0.7pt solid #fdba74; border-left: 2.4pt solid #c2410c; background: #fff7ed; }
    .vip-prac .vip-box-title { color: #9a3412; }
    .vip-event { border: 0.7pt solid #bae6fd; border-left: 2.4pt solid #0369a1; background: #f0f9ff; }
    .vip-event .vip-box-title { color: #0c4a6e; }
    .vip-ptm { border: 0.7pt solid #ddd6fe; border-left: 2.4pt solid #6d28d9; background: #f5f3ff; }
    .vip-ptm .vip-box-title { color: #5b21b6; }
    .vip-row { display: flex; align-items: baseline; gap: 1.3mm; font-size: 6.7pt; padding: 0.24mm 0; line-height: 1.22; }
    .vip-note { margin-top: 0.45mm; padding-top: 0.4mm; border-top: 0.4pt dashed rgba(15, 41, 66, 0.2); font-size: 6.2pt; color: #475569; }
    .vip-subbox { margin-top: 1.1mm; padding: 1mm 1.4mm; border-radius: 1mm; background: rgba(255, 255, 255, 0.78); border: 0.5pt solid #ddd6fe; }
    .vip-subbox-title { font-size: 6.4pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.25pt; color: #0f2942; margin-bottom: 0.45mm; }
    .vip-guide-row { font-size: 6.35pt; line-height: 1.28; color: #334155; padding: 0.16mm 0; }
    .vip-guide-row strong { color: #0f2942; }
    .pill { display: inline-block; font-weight: 800; padding: 0.22mm 1.3mm; border-radius: 0.8mm; font-size: 6.2pt; white-space: nowrap; color: #ffffff; flex: none; }
    .pill-pb { background: #be123c; }
    .pill-pb-alt { background: #0f2942; color: #fcd34d; }
    .pill-prac { background: #c2410c; }
    .pill-event { background: #0369a1; }
    .pill-ptm { background: #6d28d9; }

    .hol-key { display: flex; gap: 4mm; margin-bottom: 0.8mm; padding: 0.65mm 1.6mm; background: #f8fafc; border: 0.5pt solid #e2e8f0; border-radius: 1.1mm; font-size: 6.6pt; }
    .hol-key b, .hol-row > b { display: inline-block; width: 3.4mm; text-align: center; border-radius: 0.55mm; background: #fef5dc; color: #92400e; font-size: 6.1pt; line-height: 3.4mm; font-weight: 800; border: 0.4pt solid #f59e0b; }
    .hol-key span + span b, .hol-row.tbc > b { background: #f7f5f2; color: #78716c; border-color: #a8a29e; }
    .cols { columns: 2; column-gap: 4.2mm; column-rule: 0.6pt solid #cbd5e1; }
    .hol-row { display: grid; grid-template-columns: 3.6mm 1fr; gap: 1.2mm; padding: 0.44mm 0; font-size: 6.65pt; line-height: 1.18; border-bottom: 0.35pt solid #e2e8f0; break-inside: avoid; }
    .hol-row strong { margin-right: 0.7mm; color: #0f2942; }

    footer {
      display: flex; justify-content: space-between; align-items: center;
      margin-top: 1.6mm; padding: 1mm 2mm;
      border-radius: 1.2mm;
      background: #0f2942; color: #e2e8f0;
      border-top: 1.4pt solid #eab308;
      font-size: 6.8pt;
    }
    footer b { color: #fcd34d; font-weight: 800; }
  </style>
</head>
<body>
  <section class="sheet">
    ${mast("Official Academic Calendar")}
    <div class="legend">${legendHtml}</div>
    <div class="atlas">${atlasHtml}</div>
    <div class="strip">${stripHtml}</div>
    <footer>
      <b>EMPHSS BAWLI &bull; CCE: F1–F6 (${faTotal}m) + SA (${saMarks}m) = 100 Marks &bull; Alternating Pre-Board (10th–12th)</b>
      <span>Page 1 of 2 &bull; 1 Apr ${year} – ${end.slice(8)} Mar ${year + 1}</span>
    </footer>
  </section>
  <section class="sheet">
    ${mast("Examinations, Alternating Pre-Board, Events & Holidays", true)}
    <div class="sec-head">
      <span class="sec-head-title">${printIconSvg("Exam")}<span>Examination Schedule</span></span>
      <small>CCE Pattern: F1–F6 (${faTotal}m) + SA (${saMarks}m) = ${faTotal + saMarks} Marks &bull; *Includes Summer Break</small>
    </div>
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
    ${boardShowcaseHtml}
    ${ptmAndEventsHtml}
    <div class="sec-head">
      <span class="sec-head-title">${printIconSvg("Holiday")}<span>School Holidays Directory</span></span>
      <small>April ${year} – March ${year + 1} &bull; Zero confirmed holidays inside exam dates</small>
    </div>
    <div class="hol-key">
      <span><b>H</b> Confirmed school holiday</span>
      <span><b>?</b> Tentative date &bull; subject to confirmation</span>
    </div>
    <div class="cols">${holidayRowsHtml}</div>
    <footer>
      <b>EMPHSS BAWLI &bull; Saturday is a Working Day &bull; Closed on Sundays</b>
      <span>Page 2 of 2 &bull; Principal Signature &amp; Official Seal</span>
    </footer>
  </section>
</body>
</html>`;
}
