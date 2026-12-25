export const start = "2027-03-01";
export const end = "2028-02-29";
export const exams = ["U1", "U2", "T1", "U3", "T2"] as const;
export type Holiday = { title: string; from: string; to: string; confirmed: boolean };
export type Schedule = {
  exams: { name: string; days: string[]; result: string; marks: number }[];
  holidays: Holiday[];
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
export function covers(h: Holiday, day: string) {
  return day >= h.from && day <= h.to;
}
export function calendarBounds(year=2027) {
  return {start:year+"-03-01",end:offset((year+1)+"-03-01",-1)};
}
function valid(day: string,year:number) {
  const {start,end}=calendarBounds(year);
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    day >= start && day <= end && Number.isFinite(Date.parse(day)) && offset(day, 0) === day;
}

// Keep earlier saved calendars readable while enforcing new scheduling rules on every edit.
export function storedCalendarError(data: Schedule,year=2027): string | null {
  const {start}=calendarBounds(year);
  if (!Array.isArray(data?.holidays) || data.holidays.length > 150 ||
      !Array.isArray(data.exams) || data.exams.length !== exams.length) return "Invalid calendar.";
  const seen = new Set<string>();
  for (const h of data.holidays) {
    if (!h || typeof h.title !== "string" || !h.title.trim() || h.title.length > 100 ||
        typeof h.confirmed !== "boolean") return "Enter a holiday name (1–100 characters).";
    if (!valid(h.from,year) || !valid(h.to,year) || h.from > h.to) return "Check the dates for " + h.title + ".";
    if (covers(h, start)) return "Classes start on 1 March. Choose a different holiday date.";
    const key = h.from + h.title.trim().toLowerCase();
    if (seen.has(key)) return "Duplicate holiday on " + dateLabel(h.from) + ".";
    seen.add(key);
  }
  let last = start;
  let total = 0;
  for (const [index, exam] of data.exams.entries()) {
    const name = exams[index];
    if (exam?.name !== name || !Array.isArray(exam.days) || exam.days.length !== 10)
      return name + " requires ten paper dates.";
    if (!Number.isInteger(exam.marks) || exam.marks < 1 || exam.marks >= 100)
      return name + " needs positive whole marks.";
    total += exam.marks;
    for (const day of [...exam.days, exam.result]) {
      if (!valid(day,year)) return name + " needs a valid date in the session.";
      const reason = closure(data.holidays, day);
      if (reason) return `${name} · ${dateLabel(day)} is blocked by ${reason}. Move the paper or result.`;
      if (day <= last) return name + " dates must be in sequence after " + dateLabel(last) + ".";
      last = day;
    }
    const gap = resultDelay(name);
    if (exam.result < offset(exam.days[9], gap))
      return `Allow at least ${gap} days after ${name} for results.`;
  }
  return total === 100 ? null : "Annual marks must total 100 per subject.";
}

// J&K restricted days are scheduling exclusions only, not public school closures.
const restrictedDays = new Map([
  ["2027-05-08", "Parshuram Jayanti"],
  ["2027-06-16", "Guru Arjun Dev Ji's Martyrdom Day"],
  ["2027-06-18", "Kabir Jayanti"],
  ["2027-08-17", "Raksha Bandhan"],
]);

const clearDays = 45;
const resultDelay = (name: string) => name === "T2" ? 7 : 5;
const closure = (holidays: Holiday[], day: string) => new Date(day).getUTCDay() === 0
  ? "Sunday" : holidays.find(h => covers(h, day))?.title;

function reservation(holidays: Holiday[], day: string) {
  return restrictedDays.get(day) ?? holidays.find(h => !h.confirmed && /^eid\b/i.test(h.title.trim()) &&
    (day === offset(h.from, -1) || day === offset(h.to, 1)))?.title;
}

export function calendarError(data: Schedule,year=2027): string | null {
  const invalid = storedCalendarError(data,year);
  if (invalid) return invalid;
  for (const [index, exam] of data.exams.entries()) {
    for (const day of [...exam.days, exam.result]) {
      const reason = reservation(data.holidays, day);
      if (reason) return `${exam.name} · ${dateLabel(day)} is reserved for ${reason}.`;
    }
    if (exam.days.some(day => day.startsWith((year+1)+"-01-")))
      return "January is reserved for revision. Choose a different paper date.";
    if (exam.name === "T2" && exam.days[0] !== firstFebruaryPaper(year))
      return "T2 must start on "+parseInt(firstFebruaryPaper(year).slice(8),10)+" February "+(year+1)+".";
    // Neither paper date counts as a day off.
    const previous = data.exams[index - 1];
    if (previous && exam.days[0] < offset(previous.days[9], clearDays + 1))
      return `Leave at least 45 full days between the last ${previous.name} paper and the first ${exam.name} paper.`;
  }
  return null;
}

// An administrator reviews this proposal before the existing versioned calendar save.
export type CalendarProposal = {
  data: Schedule;
  shortened: boolean;
};

export function proposeSchedule(saved: Schedule, draft: Schedule, today = todayIST(),year=2027): CalendarProposal | null {
  const {start,end}=calendarBounds(year);
  if (JSON.stringify(saved.holidays) === JSON.stringify(draft.holidays)) return null;
  // Never silently replace a manual paper/result edit in the same draft.
  if (draft.exams.some((e,i) => e.result !== saved.exams[i].result ||
      e.days.some((day,j) => day !== saved.exams[i].days[j]))) return null;
  if (draft.holidays.some(h => !valid(h.from,year) || !valid(h.to,year) || h.from > h.to || !h.title.trim())) return null;

  // Preserve the original preparation interval from a moved vacation's last day.
  // A one-day closure only displaces papers or results it actually affects.
  const shifts = new Map<number, number>();
  for (const h of draft.holidays) {
    // Only a vacation changes the preparation interval. Festivals may span
    // several days and can share names across the two calendar years.
    if (!/\b(vacation|break)\b/i.test(h.title)) continue;
    const matches = saved.holidays.filter(item => item.title.trim().toLowerCase() === h.title.trim().toLowerCase());
    if (matches.length !== 1) continue;
    const old = matches[0];
    if (old.to === h.to || (old.to < today && h.to < today)) continue;
    const i = saved.exams.findIndex(e => e.days[0] > old.to);
    if (i < 0 || saved.exams[i].name === "T2" || saved.exams[i].days[0] <= today) continue;
    shifts.set(i, (Date.parse(h.to) - Date.parse(old.to)) / 86400000);
  }

  const unavailable = (day: string) =>
    !!closure(draft.holidays, day) || !!reservation(draft.holidays, day);
  const later = (a: string, b: string) => a > b ? a : b;
  const maxShift = Math.max(0, ...Array.from(shifts.values(), Math.abs));
  // Try the full change first. Reduce it only if the remaining exams cannot fit.
  for (let trim = 0; trim <= maxShift; trim++) {
    const proposed = structuredClone(draft);
    let earliest = offset(start, 1);
    let feasible = true;
    for (const [i, e] of proposed.exams.entries()) {
      const fixed = e.name === "T2";
      const delta = shifts.get(i) ?? 0;
      const shift = Math.sign(delta) * Math.max(0, Math.abs(delta) - trim);
      const first = e.days[0];
      const minStart = later(earliest, offset(today, 1));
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
          // A new one-day closure must not bring later papers forward.
          if (!shift && target === first) cursor = later(cursor, e.days[j]);
          while (cursor <= end && unavailable(cursor)) cursor = offset(cursor, 1);
          if (cursor > end || (!fixed && cursor >= ((year+1)+"-01-01"))) {
            feasible = false;
            break;
          }
          e.days[j] = cursor;
          cursor = offset(cursor, 1);
        }
        if (!feasible) break;
      }
      if (move || (e.result > today && unavailable(e.result))) {
        let result = move ? offset(e.days[9], resultDelay(e.name)) : e.result;
        while (result <= end && unavailable(result)) result = offset(result, 1);
        // Don't push a December result into the January revision period.
        if (result > end || (!fixed && result >= ((year+1)+"-01-01"))) {
          feasible = false;
          break;
        }
        e.result = result;
      }
      earliest = later(offset(e.days[9], clearDays + 1), offset(e.result, 1));
    }
    if (!feasible || calendarError(proposed,year)) continue;
    if (JSON.stringify(proposed.exams) === JSON.stringify(draft.exams)) return null;
    return { data: proposed, shortened: trim > 0 };
  }
  return null;
}

export function holidayNotices(holidays: Holiday[], today = todayIST()) {
  const limit = offset(today, 2);
  return holidays.filter(h => h.confirmed && h.from <= limit && h.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from)).map(h => ({
      date: h.from,
      title: h.title + " — School Holiday",
      description: h.from === h.to ? "School will remain closed on " + dateLabel(h.from) + "." :
        `School will remain closed from ${dateLabel(h.from)} to ${dateLabel(h.to)}.`,
      label: h.from <= today ? "Today • School Closed" :
        h.from === limit ? "In 2 Days • Holiday Notice" : "Tomorrow • Holiday Notice",
    }));
}

function firstFebruaryPaper(year:number){
  const date=(year+1)+"-02-01";
  return new Date(date).getUTCDay()===0 ? offset(date,1) : date;
}

// Planning draft only. Never roll over festival dates or publish unconfirmed holidays.
export function planningCalendar(year:number):Schedule {
  const holidays=[["Independence Day",year+"-08-15"],["Gandhi Jayanti",year+"-10-02"],
    ["Republic Day",(year+1)+"-01-26"]].map(([title,from])=>({title,from,to:from,confirmed:false}));
  const starts=["04-25","08-01","10-04","12-01"].map(md=>year+"-"+md).concat(firstFebruaryPaper(year));
  const available=(date:string)=>{
    while(closure(holidays,date))date=offset(date,1);
    return date;
  };
  return {holidays,exams:exams.map((name,i)=>{
    const days:string[]=[];
    let cursor=starts[i];
    for(let j=0;j<10;j++){
      cursor=available(cursor);days.push(cursor);cursor=offset(cursor,1);
    }
    return {name,days,marks:[10,10,30,10,40][i],result:available(offset(days[9],resultDelay(name)))};
  })};
}
