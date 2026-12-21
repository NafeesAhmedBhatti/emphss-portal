export const BASE_CLASS_ORDER = [
  "Nursery",
  "LKG",
  "UKG",
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "9th",
  "10th",
  "11th",
  "12th",
] as const;

export const CLASS_ORDER = [
  "Nursery",
  "LKG",
  "UKG (Section A)",
  "UKG (Section B)",
  "1st",
  "2nd (Section A)",
  "2nd (Section B)",
  "3rd (Section A)",
  "3rd (Section B)",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "9th",
  "10th",
  "11th (Arts)",
  "11th (Medical)",
  "12th (Arts)",
  "12th (Medical)",
] as const;

export type SchoolClass = (typeof CLASS_ORDER)[number];

export const SECTION_CLASSES = ["UKG", "2nd", "3rd"] as const;
export const STREAM_CLASSES = ["11th", "12th"] as const;
export const CLASS_SECTIONS = ["Section A", "Section B"] as const;
export const HIGHER_SECONDARY_STREAMS = ["Arts", "Medical"] as const;

export function parseClassSelection(fullClass: string): {
  baseClass: string;
  subOption: string;
} {
  if (!fullClass || fullClass === "None") {
    return { baseClass: fullClass || "", subOption: "" };
  }
  const match = fullClass.match(/^(\S+)\s*\((.+)\)$/);
  if (match) {
    return { baseClass: match[1], subOption: match[2] };
  }
  if (fullClass === "UKG" || fullClass === "2nd" || fullClass === "3rd") {
    return { baseClass: fullClass, subOption: "Section A" };
  }
  if (fullClass === "11th" || fullClass === "12th") {
    return { baseClass: fullClass, subOption: "Medical" };
  }
  return { baseClass: fullClass, subOption: "" };
}

export function formatFullClassName(
  baseClass: string,
  subOption?: string
): string {
  if (!baseClass || baseClass === "None") return baseClass;
  if (baseClass === "UKG" || baseClass === "2nd" || baseClass === "3rd") {
    const sec =
      subOption === "Section B" ? "Section B" : subOption === "Section A" ? "Section A" : "";
    return sec ? `${baseClass} (${sec})` : "";
  }
  if (baseClass === "11th" || baseClass === "12th") {
    const stream =
      subOption === "Arts" ? "Arts" : subOption === "Medical" ? "Medical" : "";
    return stream ? `${baseClass} (${stream})` : "";
  }
  return baseClass;
}

/**
 * Returns live current IST "YYYY-MM" (e.g. "2026-12", "2027-01", "2027-03").
 * Automatically rolls over every month and year without manual updates.
 */
export function getCurrentIstMonth(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * Returns the active EMPHSS academic session string (switches automatically on 1st February:
 * Feb 2026 – Jan 2027 -> "2026-27"; 1 Feb 2027 – Jan 2028 -> "2027-28"; etc.).
 */
export function getCurrentAcademicSession(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth() + 1; // 1..12
  const startYear = m >= 2 ? y : y - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/**
 * Returns the target admission session label:
 * - Sep–Jan (preparing for upcoming session): next session (e.g. Dec 2026 -> "2027-28")
 * - Feb–Aug (active new session from 1st Feb): current session (e.g. 1 Feb 2027 -> "2027-28")
 */
export function getAdmissionSessionForDate(
  currentSession: string,
  now: Date = new Date()
): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const m = ist.getUTCMonth() + 1; // 1..12
  const match = String(currentSession || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) return getCurrentAcademicSession(now);
  const startYear = Number.parseInt(match[1], 10);
  if (m >= 2 && m <= 8) {
    return currentSession;
  }
  const nextStart = startYear + 1;
  return `${nextStart}-${String((nextStart + 1) % 100).padStart(2, "0")}`;
}

export const ALL_EXAM_DEFINITIONS = [
  { code: "U1", short: "U1", label: "Unit Test 1 (U1)" },
  { code: "U2", short: "U2", label: "Unit Test 2 (U2)" },
  { code: "T1", short: "T1", label: "Term 1 (T1)" },
  { code: "U3", short: "U3", label: "Unit Test 3 (U3)" },
  { code: "T2", short: "T2", label: "Final Term 2 (T2)" },
] as const;

/**
 * Session 2026-27 has U3 & T2 remaining; from 1st February 2027 (Session 2027-28 onwards),
 * all 5 exams (U1, U2, T1, U3, T2) appear automatically across Award Rolls, Marks Cards & Hall of Fame.
 */
export function getExamOptionsForSession(
  session: string,
  now: Date = new Date()
): string[] {
  const match = String(session || "").match(/^(\d{4})-/);
  const startYear = match ? Number.parseInt(match[1], 10) : 2026;
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const todayIso = ist.toISOString().slice(0, 10);
  if (startYear >= 2027 || todayIso >= "2027-02-01") {
    return ["U1", "U2", "T1", "U3", "T2"];
  }
  return ["U3", "T2"];
}

export function getExamTabsForSession(session: string, now: Date = new Date()) {
  const allowed = new Set(getExamOptionsForSession(session, now));
  return ALL_EXAM_DEFINITIONS.filter((e) => allowed.has(e.code));
}

/**
 * Generates the 12 March–February billing months for any academic session
 * (e.g. "2026-27" -> 2026-03..2027-02; "2027-28" -> 2027-03..2028-02).
 */
export function getSessionMonths(
  sessionYear: string
): Array<{ ym: string; label: string }> {
  const match = String(sessionYear || "").match(/^(\d{4})-/);
  const fallbackSession = getCurrentAcademicSession();
  const startYear = match
    ? Number.parseInt(match[1], 10)
    : Number.parseInt(fallbackSession.slice(0, 4), 10);
  const endYear = startYear + 1;
  return [
    { ym: `${startYear}-03`, label: "March" },
    { ym: `${startYear}-04`, label: "April" },
    { ym: `${startYear}-05`, label: "May" },
    { ym: `${startYear}-06`, label: "June" },
    { ym: `${startYear}-07`, label: "July" },
    { ym: `${startYear}-08`, label: "August" },
    { ym: `${startYear}-09`, label: "September" },
    { ym: `${startYear}-10`, label: "October" },
    { ym: `${startYear}-11`, label: "November" },
    { ym: `${startYear}-12`, label: "December" },
    { ym: `${endYear}-01`, label: "January" },
    { ym: `${endYear}-02`, label: "February" },
  ];
}

/**
 * Formats any ISO date string ("YYYY-MM-DD", ISO timestamp) or Date object into
 * Indian standard "DD-MM-YYYY" (Date-Month-Year) for all visible UI, attendance,
 * payroll, fee receipts, leaves, and printable sheets.
 */
export function formatDateDMY(
  value: string | Date | null | undefined
): string {
  if (!value) return "—";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "—";
    const dd = String(value.getDate()).padStart(2, "0");
    const mm = String(value.getMonth() + 1).padStart(2, "0");
    const yyyy = value.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  const trimmed = String(value).trim();
  if (!trimmed) return "—";
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }
  return trimmed;
}

/**
 * Formats an ISO date string ("YYYY-MM-DD") into Indian standard "DD-MM-YYYY"
 * for clean display across ID Cards, Marks Cards, Admin & Teacher portals.
 */
export function formatDobDisplay(dob: string | null | undefined): string {
  return formatDateDMY(dob);
}

export const PASSED_OUT_STATUS = "Passed Out";

export const GENDER_OPTIONS = ["Male", "Female", "Other"] as const;

export const TRANSPORT_OPTIONS = ["Local", "School Transport"] as const;

// Official EMPHSS Bawli School Bus / Van Routes (ALL CAPS)
export const TRANSPORT_ROUTES = [
  "SAJ A",
  "SAJ B",
  "BHATIAN",
  "BADAKANNA",
  "MAHARAJPURA",
  "LAH",
  "DODASAN",
  "HASYOTE",
  "NADYALA",
] as const;

export const NOTICE_CATEGORIES = [
  "Date Sheet",
  "Time Table",
  "Examination",
  "Holiday",
  "Admission",
  "Transport",
  "Timing",
  "General",
  "Staff Only",
] as const;

/**
 * Official canonical subject order for EMPHSS Award Rolls & Report Cards:
 * 8-subject classes: English, Math, Science, SST, Urdu, Hindi, Arabic, Computer
 * 5-subject classes: English, Math, Science, SST, Urdu
 */
export const CANONICAL_SUBJECT_PRIORITY = [
  "English",
  "Math",
  "Science",
  "SST",
  "Urdu",
  "Hindi",
  "Arabic",
  "Computer",
  "Physics",
  "Chemistry",
  "Botany",
  "Zoology",
  "History",
  "Political Science",
  "Geography",
  "Physical Education",
  "IP (Information Practice)",
] as const;

export function sortSubjectsCanonically(subjects: string[]): string[] {
  const rankMap = new Map<string, number>();
  CANONICAL_SUBJECT_PRIORITY.forEach((s, idx) => {
    rankMap.set(s.toLowerCase(), idx);
  });
  return [...subjects].sort((a, b) => {
    const ra = rankMap.get(a.trim().toLowerCase()) ?? 999;
    const rb = rankMap.get(b.trim().toLowerCase()) ?? 999;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });
}

/**
 * Standard subject list by class wing / stream for EMPHSS Bawli.
 */
export function getSubjectsForClass(cls: string): string[] {
  if (["Nursery", "LKG", "UKG", "UKG (Section A)", "UKG (Section B)"].includes(cls)) {
    return ["English", "Math", "Science", "Urdu", "Hindi"];
  }
  if (
    [
      "1st",
      "2nd",
      "2nd (Section A)",
      "2nd (Section B)",
      "3rd",
      "3rd (Section A)",
      "3rd (Section B)",
      "4th",
      "5th",
      "6th",
      "7th",
    ].includes(cls)
  ) {
    return [
      "English",
      "Math",
      "Science",
      "SST",
      "Urdu",
      "Hindi",
      "Arabic",
      "Computer",
    ];
  }
  if (["8th", "9th", "10th"].includes(cls)) {
    return ["English", "Math", "Science", "SST", "Urdu"];
  }
  if (cls === "11th (Arts)" || cls === "12th (Arts)") {
    return [
      "English",
      "History",
      "Political Science",
      "Geography",
      "Urdu",
      "Arabic",
      "Computer",
      "Physical Education",
      "IP (Information Practice)",
    ];
  }
  if (cls === "11th (Medical)" || cls === "12th (Medical)") {
    return [
      "English",
      "Math",
      "Physics",
      "Chemistry",
      "Botany",
      "Zoology",
      "Physical Education",
    ];
  }
  // Fallback for generic 11th & 12th
  return [
    "English",
    "Math",
    "Physics",
    "Chemistry",
    "Botany",
    "Zoology",
    "Physical Education",
    "History",
    "Political Science",
    "Geography",
    "Computer",
    "IP (Information Practice)",
    "Urdu",
    "Arabic",
  ];
}

/**
 * Given a student's current class, returns the next class upon annual promotion.
 */
export function getNextClass(currentClass: string): string {
  switch (currentClass) {
    case "Nursery":
      return "LKG";
    case "LKG":
      return "UKG (Section A)";
    case "UKG":
    case "UKG (Section A)":
    case "UKG (Section B)":
      return "1st";
    case "1st":
      return "2nd (Section A)";
    case "2nd":
    case "2nd (Section A)":
      return "3rd (Section A)";
    case "2nd (Section B)":
      return "3rd (Section B)";
    case "3rd":
    case "3rd (Section A)":
    case "3rd (Section B)":
      return "4th";
    case "4th":
      return "5th";
    case "5th":
      return "6th";
    case "6th":
      return "7th";
    case "7th":
      return "8th";
    case "8th":
      return "9th";
    case "9th":
      return "10th";
    case "10th":
      return "11th (Medical)";
    case "11th":
    case "11th (Medical)":
      return "12th (Medical)";
    case "11th (Arts)":
      return "12th (Arts)";
    case "12th":
    case "12th (Medical)":
    case "12th (Arts)":
      return PASSED_OUT_STATUS;
    default:
      return currentClass;
  }
}
