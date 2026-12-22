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
function valid(day: string) {
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    day >= start && day <= end && Number.isFinite(Date.parse(day)) && offset(day, 0) === day;
}

// Keep earlier saved calendars readable while enforcing new scheduling rules on every edit.
export function storedCalendarError(data: Schedule): string | null {
  if (!Array.isArray(data?.holidays) || data.holidays.length > 150 ||
      !Array.isArray(data.exams) || data.exams.length !== exams.length) return "Invalid calendar.";
  const seen = new Set<string>();
  for (const h of data.holidays) {
    if (!h || typeof h.title !== "string" || !h.title.trim() || h.title.length > 100 ||
        typeof h.confirmed !== "boolean") return "Enter a holiday name (1–100 characters).";
    if (!valid(h.from) || !valid(h.to) || h.from > h.to) return "Check the dates for " + h.title + ".";
    if (covers(h, start)) return "Classes start on 1 March. Choose a different holiday date.";
    const key = h.from + h.title.trim().toLowerCase();
    if (seen.has(key)) return "Duplicate holiday on " + dateLabel(h.from) + ".";
    seen.add(key);
  }
  const closed = (day: string) => new Date(day).getUTCDay() === 0 ? "Sunday" :
    data.holidays.find(h => covers(h, day))?.title;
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
      if (!valid(day)) return name + " needs a valid date in the session.";
      const reason = closed(day);
      if (reason) return `${name} · ${dateLabel(day)} is blocked by ${reason}. Move the paper or result.`;
      if (day <= last) return name + " dates must be in sequence after " + dateLabel(last) + ".";
      last = day;
    }
    const gap = name === "T2" ? 7 : 5;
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

export function calendarError(data: Schedule): string | null {
  const invalid = storedCalendarError(data);
  if (invalid) return invalid;
  for (const [index, exam] of data.exams.entries()) {
    for (const day of [...exam.days, exam.result]) {
      const restricted = restrictedDays.get(day);
      if (restricted) return `${exam.name} · ${dateLabel(day)} is reserved for ${restricted}.`;
      const eid = data.holidays.find(h => !h.confirmed && /^eid\b/i.test(h.title.trim()) &&
        (day === offset(h.from, -1) || day === offset(h.to, 1)));
      if (eid) return `${exam.name} · Keep ${dateLabel(day)} free until ${eid.title} is confirmed.`;
    }
    if (exam.days.some(day => day.startsWith("2028-01-")))
      return "January is reserved for revision. Choose a different paper date.";
    if (exam.name === "T2" && exam.days[0] !== "2028-02-01")
      return "T2 must start on 1 February 2028.";
    // Neither paper date counts as a day off.
    const previous = data.exams[index - 1];
    if (previous && exam.days[0] < offset(previous.days[9], 46))
      return `Leave at least 45 full days between the last ${previous.name} paper and the first ${exam.name} paper.`;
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
