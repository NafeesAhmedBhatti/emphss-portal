export const start = "2027-04-01";
export const end = "2028-03-31";

export const exams = ["F1", "F2", "F3", "F4", "F5", "Pre-Board", "F6", "SA"] as const;
export type ExamCode = (typeof exams)[number];

export type Holiday = { title: string; from: string; to: string; confirmed: boolean };
export type ActivityKind = "Event" | "PTM" | "Practical";
export type SchoolActivity = {
  title: string;
  /** Start date (YYYY-MM-DD) */
  from: string;
  /** End date (YYYY-MM-DD); equals `from` for single-day events */
  to: string;
  kind: ActivityKind;
  /** Optional class/wing audience (e.g., "Nursery – Class 5th" or "Classes 10th, 11th & 12th") */
  audience?: string;
  note?: string;
};
export type ExamScheduleEntry = {
  name: string;
  days: string[];
  result: string;
  marks: number;
  /** True for Board-class-only exams (e.g. Pre-Board for Classes 10th, 11th & 12th) that do not add to the 100-mark CCE total */
  boardOnly?: boolean;
  subtitle?: string;
};
export type Schedule = {
  exams: ExamScheduleEntry[];
  holidays: Holiday[];
  activities?: SchoolActivity[];
};

export function isCalendarPrincipal(role?: string) {
  return role?.trim().toLowerCase() === "principal";
}

// Date-only values are school civil dates. Never interpret them in device time.
export function todayIST(now = Date.now()) {
  return new Date(now + 330 * 60000).toISOString().slice(0, 10);
}
export function offset(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}
export function dateLabel(date: string) {
  return date && Number.isFinite(Date.parse(date))
    ? new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
    : "Select date";
}
export function weekdayShort(date: string) {
  return date && Number.isFinite(Date.parse(date))
    ? new Date(date).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })
    : "";
}
export function dateWithDay(date: string) {
  return date && Number.isFinite(Date.parse(date))
    ? `${weekdayShort(date)} ${dateLabel(date)}`
    : "Select date";
}
export function covers(h: { from: string; to: string }, day: string) {
  return day >= h.from && day <= h.to;
}
export function calendarBounds(year = 2027) {
  return { start: year + "-04-01", end: (year + 1) + "-03-31" };
}
function valid(day: string, year: number) {
  const { start: s, end: e } = calendarBounds(year);
  return (
    typeof day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    day >= s &&
    day <= e &&
    Number.isFinite(Date.parse(day)) &&
    offset(day, 0) === day
  );
}

export function expectedPaperCount(name: string): number {
  if (name === "SA") return 10;
  if (name === "Pre-Board") return 10; // 5 papers × 2 alternating groups (10th & 12th on Day 1/3/5/7/9; 11th on Day 2/4/6/8/10)
  return 6;
}

export function isBoardOnlyExam(name: string): boolean {
  return name === "Pre-Board";
}

/**
 * Alternating Pre-Board Day assignment (0-indexed across the 10 exam days):
 * - Even index (Day 1, 3, 5, 7, 9): Group A = Classes 10th & 12th (Class 11th gets a full 1-day prep holiday!)
 * - Odd  index (Day 2, 4, 6, 8, 10): Group B = Class 11th (Classes 10th & 12th get a full 1-day prep holiday!)
 */
export function preBoardDayInfo(dayIndex: number) {
  const isGroupA = dayIndex % 2 === 0;
  const paperNumber = Math.floor(dayIndex / 2) + 1;
  return {
    group: (isGroupA ? "A" : "B") as "A" | "B",
    paperNumber,
    classesLabel: isGroupA ? "Classes 10th & 12th" : "Class 11th",
    shortBadge: isGroupA ? "10/12" : "11th",
    prepGapNote: isGroupA
      ? "Class 11th: Preparation Holiday (1-day study gap)"
      : "Classes 10th & 12th: Preparation Holiday (1-day study gap)",
  };
}

/** Returns exact number of full clear calendar days between two dates (excluding both endpoints). */
export function clearDaysBetween(prevEnd: string, nextStart: string): number {
  return Math.max(0, Math.round((Date.parse(nextStart) - Date.parse(prevEnd)) / 86400000) - 1);
}

const resultDelay = (name: string) =>
  name === "SA" ? 6 : name === "Pre-Board" ? 2 : 4;
const minFaGap = 14; // Compact realistic gap between 5-mark Formative Assessments (F1–F6)
// Full March SA keeps a ~1-month revision gap after F6; moving SA to February allows a clean 18+ day revision gap
const minSaGapFor = (saStart: string, year: number) =>
  saStart < (year + 1) + "-03-01" ? 18 : 30;

const closure = (holidays: Holiday[], day: string) =>
  new Date(day).getUTCDay() === 0
    ? "Sunday"
    : holidays.find((h) => covers(h, day))?.title;

// Keep earlier saved calendars readable while enforcing new scheduling rules on every edit.
export function storedCalendarError(data: Schedule, year = 2027): string | null {
  const { start: s } = calendarBounds(year);
  if (
    !Array.isArray(data?.holidays) ||
    data.holidays.length > 150 ||
    !Array.isArray(data.exams) ||
    data.exams.length !== exams.length
  ) {
    return "Invalid calendar.";
  }

  const seen = new Set<string>();
  for (const h of data.holidays) {
    if (
      !h ||
      typeof h.title !== "string" ||
      !h.title.trim() ||
      h.title.length > 100 ||
      typeof h.confirmed !== "boolean"
    ) {
      return "Enter a holiday name (1–100 characters).";
    }
    if (!valid(h.from, year) || !valid(h.to, year) || h.from > h.to) {
      return "Check the dates for " + h.title + ".";
    }
    if (covers(h, s)) {
      return "Classes start on 1 April. Choose a different holiday date.";
    }
    const key = h.from + h.title.trim().toLowerCase();
    if (seen.has(key)) return "Duplicate holiday on " + dateLabel(h.from) + ".";
    seen.add(key);
  }

  if (data.activities !== undefined) {
    if (!Array.isArray(data.activities) || data.activities.length > 60) {
      return "Invalid school events list.";
    }
    const validKinds = new Set(["Event", "PTM", "Practical"]);
    for (const act of data.activities) {
      if (
        !act ||
        typeof act.title !== "string" ||
        !act.title.trim() ||
        act.title.length > 120 ||
        !validKinds.has(act.kind)
      ) {
        return "Enter a valid school event name and category.";
      }
      if (!valid(act.from, year) || !valid(act.to, year) || act.from > act.to) {
        return "Check the dates for " + act.title + ".";
      }
      // Single-day events/PTMs must land on a working day; multi-day practical windows skip Sundays/holidays naturally
      if (act.from === act.to) {
        const reason = closure(data.holidays, act.from);
        if (reason) {
          return `${act.title} · ${dateLabel(act.from)} falls on ${reason}. Choose a working day.`;
        }
      }
    }
  }

  let last = s;
  let total = 0;
  for (const [index, exam] of data.exams.entries()) {
    const name = exams[index];
    const reqDays = expectedPaperCount(name);
    const boardOnly = isBoardOnlyExam(name);
    if (exam?.name !== name || !Array.isArray(exam.days) || exam.days.length !== reqDays) {
      return `${name} requires ${reqDays} paper dates.`;
    }
    if (boardOnly) {
      if (!Number.isInteger(exam.marks) || exam.marks < 0 || exam.marks > 100) {
        return `${name} marks must be between 0 and 100.`;
      }
    } else {
      if (!Number.isInteger(exam.marks) || exam.marks < 1 || exam.marks >= 100) {
        return name + " needs positive whole marks.";
      }
      total += exam.marks;
    }
    for (const day of [...exam.days, exam.result]) {
      if (!valid(day, year)) return name + " needs a valid date in the session.";
      const reason = closure(data.holidays, day);
      if (reason) {
        return `${name} · ${dateLabel(day)} is blocked by ${reason}. Move the paper or result.`;
      }
      if (day <= last) {
        return name + " dates must be in sequence after " + dateLabel(last) + ".";
      }
      last = day;
    }
    const gap = resultDelay(name);
    if (exam.result < offset(exam.days[exam.days.length - 1], gap)) {
      return `Allow at least ${gap} days after ${name} for results.`;
    }
  }
  return total === 100 ? null : "Annual CCE marks (F1–F6 + SA) must total 100 per subject.";
}

// J&K restricted days are scheduling exclusions only, not public school closures.
const restrictedDays = new Map([
  ["2027-05-08", "Parshuram Jayanti"],
  ["2027-06-16", "Guru Arjun Dev Ji's Martyrdom Day"],
  ["2027-06-18", "Kabir Jayanti"],
  ["2027-08-17", "Raksha Bandhan"],
]);

function reservation(holidays: Holiday[], day: string) {
  return (
    restrictedDays.get(day) ??
    holidays.find(
      (h) =>
        !h.confirmed &&
        /^eid\b/i.test(h.title.trim()) &&
        (day === offset(h.from, -1) || day === offset(h.to, 1))
    )?.title
  );
}

export function calendarError(data: Schedule, year = 2027): string | null {
  const invalid = storedCalendarError(data, year);
  if (invalid) return invalid;

  const nonBoardExams = data.exams.filter((e) => !isBoardOnlyExam(e.name));

  for (const exam of data.exams) {
    for (const day of [...exam.days, exam.result]) {
      const reason = reservation(data.holidays, day);
      if (reason) return `${exam.name} · ${dateLabel(day)} is reserved for ${reason}.`;
    }
    if (
      exam.name !== "SA" &&
      !isBoardOnlyExam(exam.name) &&
      exam.days.some((day) => day.startsWith((year + 1) + "-02-"))
    ) {
      return "February is reserved for Final SA (or SA revision). Keep F1–F6 outside February.";
    }
    if (exam.name === "SA" && exam.days[0] < (year + 1) + "-02-01") {
      return `Final SA can only be scheduled in February or March ${year + 1}.`;
    }
  }

  for (let i = 1; i < nonBoardExams.length; i++) {
    const previous = nonBoardExams[i - 1];
    const exam = nonBoardExams[i];
    const reqGap = exam.name === "SA" ? minSaGapFor(exam.days[0], year) : minFaGap;
    const prevLast = previous.days[previous.days.length - 1];
    if (exam.days[0] < offset(prevLast, reqGap + 1)) {
      return `Leave at least ${reqGap} full days between the last ${previous.name} paper and the first ${exam.name} paper.`;
    }
  }
  return null;
}

export type ExamRescheduleResult =
  | { ok: true; data: Schedule; summary: string[] }
  | { ok: false; error: string };

/**
 * Automatically reschedules an exam (including moving Final SA into February or shifting any F1–F6)
 * from a chosen start date while avoiding ALL Sundays, confirmed/tentative holidays, Eid buffers &
 * J&K restricted days, and keeping linked milestones (SA Admit Card, Annual Report Card, Board Practicals)
 * and neighboring FA exams 100% clash-free.
 */
export function rescheduleExamFromStart(
  current: Schedule,
  examIndex: number,
  requestedStart: string,
  year = 2027
): ExamRescheduleResult {
  const { start: sBound, end: eEnd } = calendarBounds(year);
  if (examIndex < 0 || examIndex >= current.exams.length) {
    return { ok: false, error: "Invalid exam selected." };
  }
  if (!valid(requestedStart, year)) {
    return { ok: false, error: "Choose a valid date inside the academic session." };
  }

  const next = structuredClone(current);
  const target = next.exams[examIndex];
  const summary: string[] = [];

  const isExamBlocked = (day: string) =>
    !!closure(next.holidays, day) || !!reservation(next.holidays, day);
  const nextExamDay = (fromDay: string): string | null => {
    let cur = fromDay;
    while (cur <= eEnd && isExamBlocked(cur)) cur = offset(cur, 1);
    return cur <= eEnd ? cur : null;
  };
  const nextWorkingDay = (fromDay: string): string | null => {
    let cur = fromDay;
    while (cur <= eEnd && !!closure(next.holidays, cur)) cur = offset(cur, 1);
    return cur <= eEnd ? cur : null;
  };
  const prevWorkingDay = (fromDay: string): string | null => {
    let cur = fromDay;
    while (cur >= sBound && !!closure(next.holidays, cur)) cur = offset(cur, -1);
    return cur >= sBound ? cur : null;
  };

  const fillExam = (exam: ExamScheduleEntry, startFrom: string): boolean => {
    const count = expectedPaperCount(exam.name);
    const days: string[] = [];
    let cursor = startFrom;
    for (let j = 0; j < count; j++) {
      const avail = nextExamDay(cursor);
      if (!avail) return false;
      if (exam.name !== "SA" && !isBoardOnlyExam(exam.name) && avail >= (year + 1) + "-02-01") {
        return false;
      }
      days.push(avail);
      cursor = offset(avail, 1);
    }
    const resTarget = offset(days[days.length - 1], resultDelay(exam.name));
    const resDay = nextExamDay(resTarget);
    if (!resDay) return false;
    if (exam.name !== "SA" && !isBoardOnlyExam(exam.name) && resDay >= (year + 1) + "-02-01") {
      return false;
    }
    exam.days = days;
    exam.result = resDay;
    return true;
  };

  if (target.name === "SA") {
    const febStart = (year + 1) + "-02-01";
    const clampedStart = requestedStart < febStart ? febStart : requestedStart;
    if (!fillExam(target, clampedStart)) {
      return {
        ok: false,
        error: `Not enough clash-free working days left from ${dateLabel(clampedStart)} to fit all 10 SA papers and result before 31 March.`,
      };
    }
    summary.push(
      `SA rescheduled to ${dateWithDay(target.days[0])} – ${dateWithDay(target.days[target.days.length - 1])} (Result: ${dateWithDay(target.result)})`
    );

    // If SA moved early into February and F6 is now too close, gently pull F6 earlier right after Winter Break!
    const f6Idx = next.exams.findIndex((e) => e.name === "F6");
    if (f6Idx >= 0) {
      const f6 = next.exams[f6Idx];
      const reqGap = minSaGapFor(target.days[0], year);
      const latestAllowedF6End = offset(target.days[0], -(reqGap + 1));
      if (f6.days[f6.days.length - 1] > latestAllowedF6End) {
        const winterHol = next.holidays.find((h) => /winter/i.test(h.title));
        const earliestF6 = winterHol ? offset(winterHol.to, 1) : (year + 1) + "-01-10";
        const f6Copy = structuredClone(f6);
        if (fillExam(f6Copy, earliestF6) && f6Copy.days[f6Copy.days.length - 1] <= latestAllowedF6End) {
          next.exams[f6Idx] = f6Copy;
          summary.push(
            `F6 auto-adjusted to ${dateWithDay(f6Copy.days[0])} – ${dateWithDay(f6Copy.days[f6Copy.days.length - 1])} to keep a clean revision gap before SA`
          );
        }
      }
    }

    // Auto-sync SA Admit Card (~5 days before SA) and Annual Report Card (~3 days after SA result)
    if (Array.isArray(next.activities)) {
      for (const act of next.activities) {
        if (/admit card/i.test(act.title)) {
          const admitDay = prevWorkingDay(offset(target.days[0], -5));
          if (admitDay && admitDay !== act.from) {
            act.from = admitDay;
            act.to = admitDay;
            act.note = `Final exam seating plan & admit card distribution ahead of ${dateLabel(target.days[0])} Summative Assessment`;
            summary.push(`SA Admit Card Distribution moved to ${dateWithDay(admitDay)}`);
          }
        } else if (/report card|prize day/i.test(act.title)) {
          const rcDay = nextWorkingDay(offset(target.result, 3));
          if (rcDay && rcDay !== act.from) {
            act.from = rcDay;
            act.to = rcDay;
            summary.push(`Annual Report Card & Prize Day moved to ${dateWithDay(rcDay)}`);
          }
        }
      }
    }
  } else {
    if (!fillExam(target, requestedStart)) {
      return {
        ok: false,
        error: `Unable to schedule all ${target.name} papers clash-free from ${dateLabel(requestedStart)}.`,
      };
    }
    summary.push(
      `${target.name} rescheduled to ${dateWithDay(target.days[0])} – ${dateWithDay(target.days[target.days.length - 1])} (Result: ${dateWithDay(target.result)})`
    );

    // If Board Pre-Board shifted, keep Board Practicals cleanly right after Pre-Board result
    if (isBoardOnlyExam(target.name) && Array.isArray(next.activities)) {
      const prac = next.activities.find((a) => a.kind === "Practical");
      if (prac && prac.from <= target.result) {
        const pStart = nextWorkingDay(offset(target.result, 1));
        if (pStart) {
          let pEnd = pStart;
          for (let k = 1; k < 5; k++) {
            const nxt = nextWorkingDay(offset(pEnd, 1));
            if (nxt) pEnd = nxt;
          }
          prac.from = pStart;
          prac.to = pEnd;
          summary.push(`Board Practicals auto-aligned to ${dateWithDay(pStart)} – ${dateWithDay(pEnd)}`);
        }
      }
    }

    // Cascade any colliding subsequent FA exams gently forward (never disturbing Pre-Board or SA!)
    if (!isBoardOnlyExam(target.name)) {
      let prevFaEnd = target.days[target.days.length - 1];
      let prevResult = target.result;
      for (let i = examIndex + 1; i < next.exams.length; i++) {
        const ex = next.exams[i];
        if (isBoardOnlyExam(ex.name) || ex.name === "SA") {
          prevResult = ex.result > prevResult ? ex.result : prevResult;
          continue;
        }
        const minByGap = offset(prevFaEnd, minFaGap + 1);
        const minBySeq = offset(prevResult, 1);
        const neededStart = minByGap > minBySeq ? minByGap : minBySeq;
        if (ex.days[0] < neededStart) {
          if (!fillExam(ex, neededStart)) {
            return {
              ok: false,
              error: `Shifting ${target.name} pushes ${ex.name} past January. Choose an earlier start date.`,
            };
          }
          summary.push(
            `${ex.name} auto-shifted to ${dateWithDay(ex.days[0])} – ${dateWithDay(ex.days[ex.days.length - 1])}`
          );
        }
        prevFaEnd = ex.days[ex.days.length - 1];
        prevResult = ex.result;
      }
    }
  }

  const err = calendarError(next, year);
  if (err) {
    return { ok: false, error: err };
  }
  return { ok: true, data: next, summary };
}

// An administrator reviews this proposal before the existing versioned calendar save.
export type CalendarProposal = {
  data: Schedule;
  shortened: boolean;
};

export function proposeSchedule(
  saved: Schedule,
  draft: Schedule,
  today = todayIST(),
  year = 2027
): CalendarProposal | null {
  const { start: s, end: eEnd } = calendarBounds(year);
  if (JSON.stringify(saved.holidays) === JSON.stringify(draft.holidays)) return null;
  if (
    draft.exams.some(
      (e, i) =>
        e.result !== saved.exams[i].result ||
        e.days.some((day, j) => day !== saved.exams[i].days[j])
    )
  ) {
    return null;
  }
  if (
    draft.holidays.some(
      (h) => !valid(h.from, year) || !valid(h.to, year) || h.from > h.to || !h.title.trim()
    )
  ) {
    return null;
  }

  const shifts = new Map<number, number>();
  for (const h of draft.holidays) {
    if (!/\b(vacation|break)\b/i.test(h.title)) continue;
    const matches = saved.holidays.filter(
      (item) => item.title.trim().toLowerCase() === h.title.trim().toLowerCase()
    );
    if (matches.length !== 1) continue;
    const old = matches[0];
    if (old.to === h.to || (old.to < today && h.to < today)) continue;
    const i = saved.exams.findIndex(
      (e) => !isBoardOnlyExam(e.name) && e.name !== "SA" && e.days[0] > old.to
    );
    if (i < 0 || saved.exams[i].days[0] <= today) continue;
    const deltaDays = (Date.parse(h.to) - Date.parse(old.to)) / 86400000;
    // Only push an FA exam forward when a vacation extends; never needlessly disturb exams when vacation shrinks!
    if (deltaDays > 0) {
      shifts.set(i, deltaDays);
    }
  }

  const unavailable = (day: string) =>
    !!closure(draft.holidays, day) || !!reservation(draft.holidays, day);
  const later = (a: string, b: string) => (a > b ? a : b);
  const maxShift = Math.max(0, ...Array.from(shifts.values(), Math.abs));

  for (let trim = 0; trim <= maxShift; trim++) {
    const proposed = structuredClone(draft);
    let earliest = offset(s, 1);
    let lastNonBoardEnd = "";
    let feasible = true;

    for (const [i, e] of proposed.exams.entries()) {
      // STRICT LOCK: Final SA and Board Pre-Board NEVER move when a tentative vacation (e.g. Summer Break) changes!
      // Only internal school Formative Assessments (F1–F6) gently shift if actually blocked or violating minimum gap.
      const boardOnly = isBoardOnlyExam(e.name);
      const fixed = e.name === "SA" || boardOnly;
      const delta = fixed ? 0 : (shifts.get(i) ?? 0);
      const shift = Math.sign(delta) * Math.max(0, Math.abs(delta) - trim);
      const first = e.days[0];
      let reqEarliest = earliest;
      if (!boardOnly && lastNonBoardEnd) {
        const reqGap = e.name === "SA" ? minSaGapFor(e.days[0], year) : minFaGap;
        reqEarliest = later(reqEarliest, offset(lastNonBoardEnd, reqGap + 1));
      }
      const minStart = later(reqEarliest, offset(today, 1));
      const target = fixed ? first : later(offset(first, shift), minStart);
      const blocked = e.days.some(unavailable);
      const move = !fixed && first > today && (blocked || target > first);

      if (fixed && (blocked || unavailable(e.result) || first < reqEarliest)) {
        feasible = false;
        break;
      }

      if (move) {
        let cursor = target;
        for (let j = 0; j < e.days.length; j++) {
          if (!shift && target === first) cursor = later(cursor, e.days[j]);
          while (cursor <= eEnd && unavailable(cursor)) cursor = offset(cursor, 1);
          if (cursor > eEnd || cursor >= (year + 1) + "-02-01") {
            feasible = false;
            break;
          }
          e.days[j] = cursor;
          cursor = offset(cursor, 1);
        }
        if (!feasible) break;
      }

      const lastPaper = e.days[e.days.length - 1];
      if (!fixed && (move || (e.result > today && unavailable(e.result)))) {
        let result = move ? offset(lastPaper, resultDelay(e.name)) : e.result;
        while (result <= eEnd && unavailable(result)) result = offset(result, 1);
        if (result > eEnd || result >= (year + 1) + "-02-01") {
          feasible = false;
          break;
        }
        e.result = result;
      }
      earliest = offset(e.result, 1);
      if (!boardOnly) lastNonBoardEnd = lastPaper;
    }

    // Keep single-day "School Reopens After Summer/Winter Vacation" milestones cleanly aligned to the first working day after any edited vacation
    if (feasible && Array.isArray(proposed.activities)) {
      const summerHol = proposed.holidays.find((h) => /summer/i.test(h.title));
      const winterHol = proposed.holidays.find((h) => /winter/i.test(h.title));
      for (const act of proposed.activities) {
        if (act.from !== act.to) continue;
        if (summerHol && /reopens.*summer/i.test(act.title)) {
          let nextDay = offset(summerHol.to, 1);
          while (nextDay <= eEnd && closure(proposed.holidays, nextDay)) {
            nextDay = offset(nextDay, 1);
          }
          if (nextDay <= eEnd) {
            act.from = nextDay;
            act.to = nextDay;
          }
        } else if (winterHol && /reopens.*winter/i.test(act.title)) {
          let nextDay = offset(winterHol.to, 1);
          while (nextDay <= eEnd && closure(proposed.holidays, nextDay)) {
            nextDay = offset(nextDay, 1);
          }
          if (nextDay <= eEnd) {
            act.from = nextDay;
            act.to = nextDay;
          }
        }
      }
    }

    if (!feasible || calendarError(proposed, year)) continue;
    const examsChanged = JSON.stringify(proposed.exams) !== JSON.stringify(draft.exams);
    const activitiesChanged =
      JSON.stringify(proposed.activities ?? []) !== JSON.stringify(draft.activities ?? []);
    if (!examsChanged && !activitiesChanged) return null;
    return { data: proposed, shortened: trim > 0 };
  }
  return null;
}

export function holidayNotices(holidays: Holiday[], today = todayIST()) {
  const limit = offset(today, 2);
  return holidays
    .filter((h) => h.confirmed && h.from <= limit && h.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from))
    .map((h) => ({
      date: h.from,
      title: h.title + " — School Holiday",
      description:
        h.from === h.to
          ? "School will remain closed on " + dateLabel(h.from) + "."
          : `School will remain closed from ${dateLabel(h.from)} to ${dateLabel(h.to)}.`,
      label:
        h.from <= today
          ? "Today • School Closed"
          : h.from === limit
            ? "In 2 Days • Holiday Notice"
            : "Tomorrow • Holiday Notice",
    }));
}

function firstMarchPaper(year: number) {
  const date = (year + 1) + "-03-01";
  return new Date(date).getUTCDay() === 0 ? offset(date, 1) : date;
}

// Planning draft only. Never roll over festival dates or publish unconfirmed holidays.
export function planningCalendar(year: number): Schedule {
  const holidays = [
    ["Independence Day", year + "-08-15"],
    ["Gandhi Jayanti", year + "-10-02"],
    ["Republic Day", (year + 1) + "-01-26"],
  ].map(([title, from]) => ({ title, from, to: from, confirmed: false }));

  const available = (date: string) => {
    while (closure(holidays, date)) date = offset(date, 1);
    return date;
  };
  const prevWorking = (date: string) => {
    while (closure(holidays, date)) date = offset(date, -1);
    return date;
  };

  const starts = [
    year + "-05-10",
    year + "-08-02",
    year + "-09-06",
    year + "-10-11",
    year + "-11-22",
    year + "-12-06",
    (year + 1) + "-01-17",
    firstMarchPaper(year),
  ];

  const marksMap = [5, 5, 5, 5, 5, 0, 5, 70];
  const subtitles = [
    "Formative Assessment 1 • Nursery to Class 10th",
    "Formative Assessment 2 • Nursery to Class 10th",
    "Formative Assessment 3 • Nursery to Class 10th",
    "Formative Assessment 4 • Nursery to Class 10th",
    "Formative Assessment 5 • Nursery to Class 10th",
    "Alternating 10-Day Schedule (10th & 12th ↔ 11th) • 1-Day Prep Gap Every Paper",
    "Formative Assessment 6 • Nursery to Class 9th",
    "Summative Assessment (Final) • Nursery to Class 9th",
  ];

  const summerReopen = available(year + "-07-23");
  const teachersDay = prevWorking(year + "-09-05");
  const picnicDate = available(year + "-09-18");
  const ptm1Day1 = prevWorking(year + "-08-27");
  const ptm1Day2 = available(offset(ptm1Day1, 1));
  const annualDay = available(year + "-10-23");
  const sportsDay = available(year + "-11-06");
  const childrensDay = prevWorking(year + "-11-14");
  const ptm2Day1 = prevWorking(year + "-11-19");
  const ptm2Day2 = available(offset(ptm2Day1, 1));
  const winterReopen = available((year + 1) + "-01-10");
  const admitCardDay = prevWorking((year + 1) + "-02-24");

  const builtExams = (() => {
    let prevResult = "";
    return exams.map((name, i) => {
      const days: string[] = [];
      let cursor =
        prevResult && starts[i] <= prevResult
          ? offset(prevResult, 1)
          : starts[i];
      const count = expectedPaperCount(name);
      for (let j = 0; j < count; j++) {
        cursor = available(cursor);
        days.push(cursor);
        cursor = offset(cursor, 1);
      }
      const result = available(offset(days[days.length - 1], resultDelay(name)));
      prevResult = result;
      return {
        name,
        days,
        marks: marksMap[i],
        boardOnly: isBoardOnlyExam(name) || undefined,
        subtitle: subtitles[i],
        result,
      };
    });
  })();

  const saResult = builtExams[builtExams.length - 1].result;
  const reportCardDay = available(offset(saResult, 1));
  const preBoardBuilt = builtExams.find((e) => e.name === "Pre-Board");
  const pracStart = available(
    preBoardBuilt ? offset(preBoardBuilt.result, 1) : year + "-12-20"
  );
  let pracEnd = pracStart;
  for (let k = 1; k < 5; k++) {
    pracEnd = available(offset(pracEnd, 1));
  }
  // Never run past 24 Dec (Christmas Eve)
  if (pracEnd > year + "-12-24") pracEnd = year + "-12-24";

  return {
    holidays,
    activities: [
      {
        title: "School Reopens After Summer Vacation",
        from: summerReopen,
        to: summerReopen,
        kind: "Event",
        audience: "All Classes & Faculty",
        note: "Regular classes resume with summer holiday homework verification",
      },
      {
        title: "Parent–Teacher Meet (PTM 1) — Pre-Primary & Primary",
        from: ptm1Day1,
        to: ptm1Day1,
        kind: "PTM",
        audience: "Nursery – Class 5th",
        note: "Staggered Day 1 to prevent parent rush (internal draft)",
      },
      {
        title: "Parent–Teacher Meet (PTM 1) — Middle & Senior Wing",
        from: ptm1Day2,
        to: ptm1Day2,
        kind: "PTM",
        audience: "Class 6th – 12th",
        note: "Staggered Day 2 to prevent parent rush (internal draft)",
      },
      {
        title: "Teachers' Day Celebration",
        from: teachersDay,
        to: teachersDay,
        kind: "Event",
        audience: "All Students & Faculty",
      },
      {
        title: "Annual School Picnic Day",
        from: picnicDate,
        to: picnicDate,
        kind: "Event",
        audience: "All Classes",
        note: "Golden September weather after August exams",
      },
      {
        title: "Annual Day & Parents' Day",
        from: annualDay,
        to: annualDay,
        kind: "Event",
        audience: "Students, Parents & Faculty",
      },
      {
        title: "Annual Sports & Athletics Day",
        from: sportsDay,
        to: sportsDay,
        kind: "Event",
        audience: "All Classes (Inter-House)",
        note: "Track & field events, team games & medals ceremony in crisp autumn weather",
      },
      {
        title: "Children's Day (Bal Diwas) & Science / Art Exhibition",
        from: childrensDay,
        to: childrensDay,
        kind: "Event",
        audience: "All Classes",
      },
      {
        title: "Parent–Teacher Meet (PTM 2) — Pre-Primary & Primary",
        from: ptm2Day1,
        to: ptm2Day1,
        kind: "PTM",
        audience: "Nursery – Class 5th",
        note: "Pre-final progress review • Staggered Day 1",
      },
      {
        title: "Parent–Teacher Meet (PTM 2) — Middle & Senior Wing",
        from: ptm2Day2,
        to: ptm2Day2,
        kind: "PTM",
        audience: "Class 6th – 12th",
        note: "Pre-final progress review • Staggered Day 2",
      },
      {
        title: "School Reopens After Winter Vacation",
        from: winterReopen,
        to: winterReopen,
        kind: "Event",
        audience: "All Classes & Faculty",
        note: "Classes resume ahead of Board Practicals & Final SA revision",
      },
      {
        title: "Board Practical Examinations (10th, 11th & 12th)",
        from: pracStart,
        to: pracEnd,
        kind: "Practical",
        audience: "Classes 10th, 11th & 12th",
        note: "Starts right after Pre-Board Result · Completes cleanly before Christmas & Winter Break",
      },
      {
        title: "SA Admit Card & Roll No. Slip Distribution",
        from: admitCardDay,
        to: admitCardDay,
        kind: "Event",
        audience: "Nursery – Class 9th",
        note: "Final exam seating plan & admit card issue before March SA",
      },
      {
        title: "Annual Report Card, Prize Day & New Admissions",
        from: reportCardDay,
        to: reportCardDay,
        kind: "Event",
        audience: "Students & Parents",
        note: "Topper felicitation, marks card collection & next-session promotion",
      },
    ],
    exams: builtExams,
  };
}

export type StudentCalendarWing = "PRIMARY" | "SENIOR";

export interface StudentImportantDateItem {
  id: string;
  from: string;
  to: string;
  title: string;
  category: "PTM" | "Event" | "Exam" | "PreBoard" | "Practical" | "Holiday" | "Session";
  badge: string;
  parentNote: string;
  highlight?: boolean;
}

const PRIMARY_BASE_CLASSES = new Set([
  "nursery",
  "lkg",
  "ukg",
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
]);

function normalizeBaseClass(rawClass: string): string {
  return String(rawClass || "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/^class\s+/i, "")
    .trim()
    .toLowerCase();
}

export function getStudentCalendarWing(studentClass: string): {
  wing: StudentCalendarWing;
  baseClass: string;
  wingLabel: string;
  isBoard: boolean;
  isSeniorSecondary: boolean;
  preBoardGroup: "A" | "B" | null;
} {
  const baseClass = normalizeBaseClass(studentClass);
  const isPrimary = PRIMARY_BASE_CLASSES.has(baseClass);
  const is10th = baseClass === "10th";
  const is11th = baseClass === "11th";
  const is12th = baseClass === "12th";
  const isBoard = is10th || is11th || is12th;
  return {
    wing: isPrimary ? "PRIMARY" : "SENIOR",
    baseClass,
    wingLabel: isPrimary
      ? "Pre-Primary & Primary Wing (Nursery – Class 5th)"
      : "Middle, High & Senior Wing (Class 6th – 12th)",
    isBoard,
    isSeniorSecondary: is11th || is12th,
    preBoardGroup: is10th || is12th ? "A" : is11th ? "B" : null,
  };
}

/**
 * Builds a respectful, class-exact list of Important School Dates for a student/parent ID:
 * - Pre-Primary & Primary (Nursery–5th) see ONLY their wing's PTM dates (never 6th–12th PTM dates).
 * - Middle, High & Senior (6th–12th) see ONLY their wing's PTM dates (never Nursery–5th PTM dates).
 * - Board classes (10th, 11th & 12th) see their exact alternating Pre-Board group dates & Board Practicals.
 * - Nursery–9th see CCE F1–F6, SA Final, SA Admit Card & Annual Report Card dates.
 * - All students see school celebrations (Teachers' Day, Picnic, Annual Day, Sports Day, Children's Day),
 *   session/reopening dates, and ONLY confirmed holidays (never tentative internal drafts).
 */
export function buildStudentImportantDates(
  data: Schedule,
  studentClass: string,
  year = 2027
): {
  wingLabel: string;
  items: StudentImportantDateItem[];
} {
  const info = getStudentCalendarWing(studentClass);
  const { start: sessionStart } = calendarBounds(year);
  const items: StudentImportantDateItem[] = [
    {
      id: `session-${sessionStart}`,
      from: sessionStart,
      to: sessionStart,
      title: `New Academic Session (${year}–${String(year + 1).slice(-2)}) Begins`,
      category: "Session",
      badge: "Session Start",
      parentNote: "Respected Parents, regular classes for the new academic session commence from this date.",
    },
  ];

  // 1. Class-specific Exams
  for (const exam of data.exams) {
    const boardOnly = isBoardOnlyExam(exam.name);
    if (boardOnly) {
      if (!info.preBoardGroup) continue;
      const myDays = exam.days.filter(
        (_, idx) => preBoardDayInfo(idx).group === info.preBoardGroup
      );
      if (myDays.length === 0) continue;
      const datesText = myDays.map((d) => dateLabel(d)).join(", ");
      items.push({
        id: `exam-preboard-${myDays[0]}`,
        from: myDays[0],
        to: myDays[myDays.length - 1],
        title: `Pre-Board Examinations (${info.baseClass.toUpperCase()} — 5 Papers with 1-Day Prep Gap)`,
        category: "PreBoard",
        badge: "Pre-Board",
        highlight: true,
        parentNote: `Respected Parents, your ward's Pre-Board papers are on ${datesText} (with a full 1-day preparation holiday between every paper). Result: ${dateLabel(exam.result)}.`,
      });
      continue;
    }

    if (exam.name === "SA") {
      if (info.isBoard) continue;
      items.push({
        id: `exam-sa-${exam.days[0]}`,
        from: exam.days[0],
        to: exam.days[exam.days.length - 1],
        title: `Final Annual Examination (SA — ${exam.marks} Marks)`,
        category: "Exam",
        badge: "Final Exam",
        highlight: true,
        parentNote: `Respected Parents, Final Summative Assessment papers run ${dateLabel(exam.days[0])} – ${dateLabel(exam.days[exam.days.length - 1])}. Annual Result: ${dateLabel(exam.result)}.`,
      });
      continue;
    }

    // F1–F5 apply to Nursery–Class 10th; F6 (January) applies to Nursery–Class 9th (Class 10th prepares for JKBOSE Boards)
    if (info.isSeniorSecondary) continue;
    if (exam.name === "F6" && info.isBoard) continue;
    items.push({
      id: `exam-${exam.name}-${exam.days[0]}`,
      from: exam.days[0],
      to: exam.days[exam.days.length - 1],
      title: `Formative Assessment ${exam.name} (${exam.marks} Marks)`,
      category: "Exam",
      badge: exam.name,
      parentNote: `Class assessment papers: ${dateLabel(exam.days[0])} – ${dateLabel(exam.days[exam.days.length - 1])} · Result: ${dateLabel(exam.result)}.`,
    });
  }

  // 2. Class-Specific PTMs, Board Practicals & All-School Celebrations
  for (const [idx, act] of (data.activities ?? []).entries()) {
    const aud = `${act.audience || ""} ${act.title}`.toLowerCase();

    if (act.kind === "PTM") {
      const isPrimaryPtm =
        /nursery|primary|class\s*5/i.test(aud) && !/6th|middle|senior|12th/i.test(aud);
      const isSeniorPtm =
        /6th|middle|senior|12th/i.test(aud) && !/nursery|primary|class\s*5/i.test(aud);

      if (isPrimaryPtm && info.wing !== "PRIMARY") continue;
      if (isSeniorPtm && info.wing !== "SENIOR") continue;

      const roundLabel = /ptm\s*1/i.test(act.title)
        ? "Parent–Teacher Meet (PTM 1)"
        : /ptm\s*2/i.test(act.title)
          ? "Parent–Teacher Meet (PTM 2)"
          : act.title;

      items.push({
        id: `ptm-${idx}-${act.from}`,
        from: act.from,
        to: act.to,
        title: `${roundLabel} — ${info.wingLabel}`,
        category: "PTM",
        badge: "Your Wing PTM",
        highlight: true,
        parentNote: `Respected Parents, kindly visit EMPHSS Bawli on ${dateLabel(act.from)} to review your ward's academic progress & attendance with the class teacher.`,
      });
      continue;
    }

    if (act.kind === "Practical") {
      if (!info.isBoard) continue;
      items.push({
        id: `prac-${idx}-${act.from}`,
        from: act.from,
        to: act.to,
        title: act.title,
        category: "Practical",
        badge: "Board Practicals",
        highlight: true,
        parentNote: `Respected Parents, Board Practical examinations for Class ${info.baseClass.toUpperCase()} are scheduled from ${dateLabel(act.from)} to ${dateLabel(act.to)}. Full attendance in uniform with practical files is essential.`,
      });
      continue;
    }

    // Events: hide Nursery–9th-only Admit Card / Report Card items from 10th–12th board classes
    const isNonBoardOnlyEvent = /nursery\s*[–-]\s*class\s*9th/i.test(act.audience || "");
    if (isNonBoardOnlyEvent && info.isBoard) continue;

    let cleanParentNote =
      "Respected Parents, we look forward to your ward's enthusiastic participation.";
    if (/picnic/i.test(act.title)) {
      cleanParentNote =
        "Respected Parents, Annual School Picnic Day is scheduled in pleasant September weather. Detailed timings & consent circular will follow.";
    } else if (/teacher/i.test(act.title)) {
      cleanParentNote =
        "Celebrating our respected teachers with student-led cultural tributes at campus.";
    } else if (/children|bal diwas/i.test(act.title)) {
      cleanParentNote =
        "A joyful day dedicated to our students featuring Science & Art Exhibition and fun activities.";
    } else if (/sports/i.test(act.title)) {
      cleanParentNote =
        "Inter-House Annual Sports & Athletics Day — track events, games & medal ceremony for all students.";
    } else if (/annual day/i.test(act.title)) {
      cleanParentNote =
        "Respected Parents are cordially invited to join our Annual Day, Prize Distribution & Parents' Day celebration.";
    } else if (/reopens/i.test(act.title)) {
      cleanParentNote =
        "Respected Parents, regular school classes reopen on this date. Kindly ensure punctual attendance.";
    } else if (/admit card/i.test(act.title)) {
      cleanParentNote =
        "Final Examination Roll No. Slips & Admit Cards will be distributed to students ahead of SA exams.";
    } else if (/report card/i.test(act.title)) {
      cleanParentNote =
        "Respected Parents, official Annual Report Cards, Topper Prizes & Next-Session Admissions will be held on this day.";
    }

    items.push({
      id: `event-${idx}-${act.from}`,
      from: act.from,
      to: act.to,
      title: act.title,
      category: "Event",
      badge: /picnic/i.test(act.title)
        ? "Picnic Day"
        : /sports/i.test(act.title)
          ? "Sports Day"
          : /reopens/i.test(act.title)
            ? "School Reopens"
            : "Celebration",
      highlight: /picnic|annual day|sports|children|teacher/i.test(act.title),
      parentNote: cleanParentNote,
    });
  }

  // 3. Confirmed Holidays ONLY (never expose tentative/unconfirmed internal drafts to parents)
  for (const [idx, h] of data.holidays.entries()) {
    if (!h.confirmed) continue;
    items.push({
      id: `hol-${idx}-${h.from}`,
      from: h.from,
      to: h.to,
      title: h.title,
      category: "Holiday",
      badge: "School Holiday",
      parentNote:
        h.from === h.to
          ? `Confirmed holiday on ${dateLabel(h.from)}.`
          : `Confirmed holiday from ${dateLabel(h.from)} to ${dateLabel(h.to)}.`,
    });
  }

  items.sort((a, b) => {
    if (a.from !== b.from) return a.from.localeCompare(b.from);
    return a.title.localeCompare(b.title);
  });

  return { wingLabel: info.wingLabel, items };
}
