export const start = "2027-03-01";
export const end = "2028-02-29";

export const exams = ["F1", "F2", "F3", "F4", "F5", "F6", "Pre-Board", "SA"] as const;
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
export function covers(h: { from: string; to: string }, day: string) {
  return day >= h.from && day <= h.to;
}
export function calendarBounds(year = 2027) {
  return { start: year + "-03-01", end: offset((year + 1) + "-03-01", -1) };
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
const minSaGap = 35; // 1 to 1.5+ months preparation gap before 70-mark Summative Assessment (SA)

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
      return "Classes start on 1 March. Choose a different holiday date.";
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
    if (!isBoardOnlyExam(exam.name) && exam.days.some((day) => day.startsWith((year + 1) + "-01-"))) {
      return "January is reserved for Board Practicals & SA revision. Choose a different paper date.";
    }
    if (exam.name === "SA" && exam.days[0] !== firstFebruaryPaper(year)) {
      return (
        "SA must start on " +
        parseInt(firstFebruaryPaper(year).slice(8), 10) +
        " February " +
        (year + 1) +
        "."
      );
    }
  }

  for (let i = 1; i < nonBoardExams.length; i++) {
    const previous = nonBoardExams[i - 1];
    const exam = nonBoardExams[i];
    const reqGap = exam.name === "SA" ? minSaGap : minFaGap;
    const prevLast = previous.days[previous.days.length - 1];
    if (exam.days[0] < offset(prevLast, reqGap + 1)) {
      return `Leave at least ${reqGap} full days between the last ${previous.name} paper and the first ${exam.name} paper.`;
    }
  }
  return null;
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
    const i = saved.exams.findIndex((e) => e.days[0] > old.to);
    if (i < 0 || saved.exams[i].name === "SA" || saved.exams[i].days[0] <= today) continue;
    shifts.set(i, (Date.parse(h.to) - Date.parse(old.to)) / 86400000);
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
      const fixed = e.name === "SA";
      const boardOnly = isBoardOnlyExam(e.name);
      const delta = shifts.get(i) ?? 0;
      const shift = Math.sign(delta) * Math.max(0, Math.abs(delta) - trim);
      const first = e.days[0];
      let reqEarliest = earliest;
      if (!boardOnly && lastNonBoardEnd) {
        const reqGap = e.name === "SA" ? minSaGap : minFaGap;
        reqEarliest = later(reqEarliest, offset(lastNonBoardEnd, reqGap + 1));
      }
      const minStart = later(reqEarliest, offset(today, 1));
      const target = later(offset(first, shift), minStart);
      const blocked = e.days.some(unavailable);
      const move = first > today && (blocked || target !== first);

      if (move) {
        if (fixed && (target !== first || unavailable(first))) {
          feasible = false;
          break;
        }
        let cursor = target;
        for (let j = 0; j < e.days.length; j++) {
          if (!shift && target === first) cursor = later(cursor, e.days[j]);
          while (cursor <= eEnd && unavailable(cursor)) cursor = offset(cursor, 1);
          if (cursor > eEnd || (!fixed && !boardOnly && cursor >= (year + 1) + "-01-01")) {
            feasible = false;
            break;
          }
          e.days[j] = cursor;
          cursor = offset(cursor, 1);
        }
        if (!feasible) break;
      }

      const lastPaper = e.days[e.days.length - 1];
      if (move || (e.result > today && unavailable(e.result))) {
        let result = move ? offset(lastPaper, resultDelay(e.name)) : e.result;
        while (result <= eEnd && unavailable(result)) result = offset(result, 1);
        if (result > eEnd || (!fixed && !boardOnly && result >= (year + 1) + "-01-01")) {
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
    if (JSON.stringify(proposed.exams) === JSON.stringify(draft.exams)) return null;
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

function firstFebruaryPaper(year: number) {
  const date = (year + 1) + "-02-01";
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
    year + "-04-19",
    year + "-05-21",
    year + "-08-02",
    year + "-09-06",
    year + "-10-11",
    year + "-11-24",
    year + "-12-06",
    firstFebruaryPaper(year),
  ];

  const marksMap = [5, 5, 5, 5, 5, 5, 0, 70];
  const subtitles = [
    "Formative Assessment 1 • Nursery to Class 10th",
    "Formative Assessment 2 • Nursery to Class 10th",
    "Formative Assessment 3 • Nursery to Class 10th",
    "Formative Assessment 4 • Nursery to Class 10th",
    "Formative Assessment 5 • Nursery to Class 10th",
    "Formative Assessment 6 • Nursery to Class 10th",
    "Alternating 10-Day Schedule (10th & 12th ↔ 11th) • 1-Day Prep Gap Every Paper",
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
  const admitCardDay = prevWorking((year + 1) + "-01-29");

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
        from: (year + 1) + "-01-11",
        to: (year + 1) + "-01-19",
        kind: "Practical",
        audience: "Classes 10th, 11th & 12th",
        note: "Starts 11 Jan · Must complete before 20 Jan (ahead of JKBOSE Board Exams)",
      },
      {
        title: "SA Admit Card & Roll No. Slip Distribution",
        from: admitCardDay,
        to: admitCardDay,
        kind: "Event",
        audience: "Nursery – Class 9th",
        note: "Final exam seating plan & admit card issue before 1 Feb SA",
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
