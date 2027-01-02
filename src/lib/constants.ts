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
  "Nursery (Section A)",
  "Nursery (Section B)",
  "LKG",
  "LKG (Section A)",
  "LKG (Section B)",
  "UKG",
  "UKG (Section A)",
  "UKG (Section B)",
  "1st",
  "1st (Section A)",
  "1st (Section B)",
  "2nd",
  "2nd (Section A)",
  "2nd (Section B)",
  "3rd",
  "3rd (Section A)",
  "3rd (Section B)",
  "4th",
  "4th (Section A)",
  "4th (Section B)",
  "5th",
  "5th (Section A)",
  "5th (Section B)",
  "6th",
  "6th (Section A)",
  "6th (Section B)",
  "7th",
  "7th (Section A)",
  "7th (Section B)",
  "8th",
  "8th (Section A)",
  "8th (Section B)",
  "9th",
  "9th (Section A)",
  "9th (Section B)",
  "10th",
  "10th (Section A)",
  "10th (Section B)",
  "11th (Arts)",
  "11th (Medical)",
  "11th (Non-Medical)",
  "11th (Combined)",
  "12th (Arts)",
  "12th (Medical)",
  "12th (Non-Medical)",
  "12th (Combined)",
] as const;

export type SchoolClass = (typeof CLASS_ORDER)[number];

export const SECTION_CLASSES = ["UKG", "2nd", "3rd"] as const;
export const STREAM_CLASSES = ["11th", "12th"] as const;
export const CLASS_SECTIONS = ["Section A", "Section B"] as const;
export const HIGHER_SECONDARY_STREAMS = [
  "Arts",
  "Medical",
  "Non-Medical",
  "Combined",
] as const;
export type HigherSecondaryStream = (typeof HIGHER_SECONDARY_STREAMS)[number];

/**
 * Shared canonical subject options for Primary & Secondary Teacher Subject pickers
 * across both Teacher Edit Profile and Admin Edit Teacher Profile.
 */
export const TEACHER_SUBJECT_OPTIONS = [
  "English",
  "Math",
  "Science",
  "SST",
  "Urdu",
  "Hindi",
  "Arabic",
  "Computer Science",
  "Computer",
  "Physical Education",
  "Physics",
  "Chemistry",
  "Biology",
  "Botany",
  "Zoology",
  "Political Science",
  "Geography",
  "History",
  "Economics",
  "Education",
  "EVS",
  "GK",
  "Kashmiri",
  "Islamic Studies",
  "IP (Information Practice)",
] as const;

/**
 * Dynamic section splits supported across ALL grades Nursery -> 10th.
 * - Any grade with NO active students in Section A/B stays clean as a single class.
 * - The moment students are promoted or split into Section A/B, both sections
 *   appear automatically across every dropdown on the site.
 */
const CONDITIONAL_SECTION_SPLITS: Record<string, readonly [string, string]> = {
  Nursery: ["Nursery (Section A)", "Nursery (Section B)"],
  LKG: ["LKG (Section A)", "LKG (Section B)"],
  UKG: ["UKG (Section A)", "UKG (Section B)"],
  "1st": ["1st (Section A)", "1st (Section B)"],
  "2nd": ["2nd (Section A)", "2nd (Section B)"],
  "3rd": ["3rd (Section A)", "3rd (Section B)"],
  "4th": ["4th (Section A)", "4th (Section B)"],
  "5th": ["5th (Section A)", "5th (Section B)"],
  "6th": ["6th (Section A)", "6th (Section B)"],
  "7th": ["7th (Section A)", "7th (Section B)"],
  "8th": ["8th (Section A)", "8th (Section B)"],
  "9th": ["9th (Section A)", "9th (Section B)"],
  "10th": ["10th (Section A)", "10th (Section B)"],
};

const DEFAULT_ACTIVE_SPLIT_BASES = new Set<string>(["UKG", "2nd", "3rd"]);

/**
 * Returns the canonical list of classes to show in dropdowns & summaries.
 * - When activeClasses from DB is provided, ONLY classes that actually have
 *   Section A/B students show Section A/B; single-section classes stay bare.
 * - When bare class has 0 students left after splitting/promoting into A/B,
 *   the bare class automatically hides.
 * - When called without DB data (static fallback), defaults to UKG/2nd/3rd splits.
 */
export function getVisibleClassOptions(
  activeClasses?: readonly string[]
): string[] {
  const cleaned = (activeClasses ?? []).map((c) => c.trim()).filter(Boolean);
  const activeSet = new Set(cleaned);
  const splitActiveBases = new Set<string>();

  if (cleaned.length === 0) {
    for (const base of DEFAULT_ACTIVE_SPLIT_BASES) {
      splitActiveBases.add(base);
    }
  } else {
    for (const [base, [secA, secB]] of Object.entries(
      CONDITIONAL_SECTION_SPLITS
    )) {
      if (activeSet.has(secA) || activeSet.has(secB)) {
        splitActiveBases.add(base);
      }
    }
  }

  const conditionalSet = new Set<string>(
    Object.values(CONDITIONAL_SECTION_SPLITS).flat()
  );

  const result: string[] = [];
  for (const cls of CLASS_ORDER) {
    if (conditionalSet.has(cls)) {
      const base = cls.split(" (")[0];
      if (splitActiveBases.has(base)) {
        result.push(cls);
      }
      continue;
    }
    if (
      cls in CONDITIONAL_SECTION_SPLITS &&
      splitActiveBases.has(cls) &&
      !activeSet.has(cls)
    ) {
      continue;
    }
    result.push(cls);
  }
  return result;
}

/**
 * True when a base class currently uses Section A / Section B splits.
 * Automatically reflects live DB active sections across Nursery -> 10th.
 */
export function hasSectionSplitForClass(
  baseClass: string,
  activeClasses?: readonly string[]
): boolean {
  const split = CONDITIONAL_SECTION_SPLITS[baseClass];
  if (!split) return false;
  const cleaned = (activeClasses ?? []).map((c) => c.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return DEFAULT_ACTIVE_SPLIT_BASES.has(baseClass);
  }
  const activeSet = new Set(cleaned);
  return activeSet.has(split[0]) || activeSet.has(split[1]);
}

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
      subOption === "Section B"
        ? "Section B"
        : subOption === "Section A"
          ? "Section A"
          : "";
    return sec ? `${baseClass} (${sec})` : "";
  }
  if (
    baseClass in CONDITIONAL_SECTION_SPLITS &&
    (subOption === "Section A" || subOption === "Section B")
  ) {
    return `${baseClass} (${subOption})`;
  }
  if (baseClass === "11th" || baseClass === "12th") {
    const stream =
      subOption === "Arts" ||
      subOption === "Medical" ||
      subOption === "Non-Medical" ||
      subOption === "Combined"
        ? subOption
        : "";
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

/** IST fallback only. Portal Controls is authoritative. */
export function getCurrentAcademicSession(now = new Date()) {
  return sessionOfMonth(getCurrentIstMonth(now));
}

export function yearLabel(year: number) {
  return `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
}

export function validSession(value: string) {
  return /^\d{4}-\d{2}$/.test(value) && yearLabel(Number(value.slice(0,4))) === value;
}

export function nextAcademicSession(current: string) {
  if (!validSession(current)) throw new Error("Invalid school session");
  return yearLabel(Number(current.slice(0, 4)) + 1);
}

export function sessionOfMonth(month: string) {
  return yearLabel(Number(month.slice(0,4)) - (Number(month.slice(5,7)) < 3 ? 1 : 0));
}

export const firstFullSession = yearLabel(2027);
export const operationalSession = (active: string) => active < firstFullSession ? firstFullSession : active;
export function sessionRange(active: string, first = 2026, ahead = 1) {
  const end = Number(active.slice(0,4)) + ahead;
  return Array.from({length: end - first + 1}, (_,i) => yearLabel(first+i));
}
export function feeChoices(active: string) {
  return sessionRange(operationalSession(active), 2027).map(value => ({value,label: "Session " + value}));
}
export function feeMonths(session: string) {
  return getSessionMonths(session).map(({ym,label})=>({value:ym, label:label+" "+ym.slice(0,4),shortLabel:label.slice(0,3)}));
}

export function getAdmissionSessionForDate(currentSession: string) {
  return operationalSession(currentSession);
}

export const ALL_EXAM_DEFINITIONS = [
  { code: "U1", short: "U1", label: "Unit Test 1 (U1)" },
  { code: "U2", short: "U2", label: "Unit Test 2 (U2)" },
  { code: "T1", short: "T1", label: "Term 1 (T1)" },
  { code: "U3", short: "U3", label: "Unit Test 3 (U3)" },
  { code: "T2", short: "T2", label: "Final Term 2 (T2)" },
  { code: "F1", short: "F1", label: "Formative 1 (F1)" },
  { code: "F2", short: "F2", label: "Formative 2 (F2)" },
  { code: "F3", short: "F3", label: "Formative 3 (F3)" },
  { code: "F4", short: "F4", label: "Formative 4 (F4)" },
  { code: "F5", short: "F5", label: "Formative 5 (F5)" },
  { code: "F6", short: "F6", label: "Formative 6 (F6)" },
  { code: "Pre-Board", short: "Pre-Board", label: "Pre-Board Exam" },
  { code: "SA", short: "SA", label: "Summative Assessment (SA)" },
] as const;

export const CCE_FA_CODES = ["F1", "F2", "F3", "F4", "F5", "F6"] as const;
export type CceFaCode = (typeof CCE_FA_CODES)[number];

/**
 * Returns true for Session 2027-28 onwards where the school follows the
 * J&K Govt / SCERT CCE scheme: F1–F6 (5 marks each = 30) + SA (70 marks) = 100.
 * Session 2026-27 stays on the legacy U3 / T2 model untouched.
 */
export function isCceSession(session?: string | null): boolean {
  const match = String(session || "").match(/^(\d{4})-/);
  const startYear = match ? Number.parseInt(match[1], 10) : 2026;
  return startYear >= 2027;
}

export function getDefaultMarksForExam(examName: string): {
  maxMarks: number;
  passMarks: number;
} {
  const code = String(examName || "").trim();
  if (/^F[1-6]$/i.test(code)) return { maxMarks: 5, passMarks: 2 };
  if (code.toUpperCase() === "SA") return { maxMarks: 70, passMarks: 23 };
  if (code.toUpperCase() === "PRE-BOARD") return { maxMarks: 80, passMarks: 27 };
  return { maxMarks: 50, passMarks: 17 };
}

export function formatCleanMark(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * School Grand Total rounding rule: F1–F6, FA Total, SA, and Subject Totals
 * may carry decimals (e.g., 4.5, 27.5, 80.5), but Grand Total is strictly a
 * whole integer (e.g., 168.5 -> 169).
 */
export function roundGrandTotal(rawTotal: number): number {
  return Math.round(rawTotal);
}

/**
 * Higher Secondary JKBOSE Classes (11th & 12th across all streams).
 * These classes do NOT have school U3 / T2 / F1–F6 exams — they appear in
 * school Pre-Board (plus Weekly Class Tests) and Official JKBOSE Board Exams.
 */
export function isHigherSecondaryClass(className?: string | null): boolean {
  if (!className) return false;
  const trimmed = className.trim();
  return (
    trimmed === "11th" ||
    trimmed === "12th" ||
    trimmed.startsWith("11th (") ||
    trimmed.startsWith("12th (")
  );
}

/**
 * JKBOSE Board Classes (10th, 11th, 12th) — their Final Exam is conducted by JKBOSE Board,
 * NOT school T2/SA.
 */
export function isBoardClass(className?: string | null): boolean {
  if (!className) return false;
  const trimmed = className.trim();
  return (
    trimmed === "10th" ||
    trimmed.startsWith("10th (") ||
    isHigherSecondaryClass(trimmed)
  );
}

/**
 * Session 2026-27:
 *  - Nursery – 9th: U3 & T2
 *  - Class 10th: U3 (plus Pre-Board / JKBOSE Board Result)
 *  - Classes 11th & 12th (Higher Secondary): Pre-Board ONLY (NO U3 / NO T2!)
 * Session 2027-28 onwards (CCE):
 *  - Nursery – 9th: F1–F6 (5m each = 30m) + SA (70m) = 100m
 *  - Class 10th: F1–F6 + Pre-Board
 *  - Classes 11th & 12th (Higher Secondary): Pre-Board ONLY (NO F1–F6 / NO SA!)
 */
export function getExamOptionsForSession(
  session: string,
  className?: string | null
): string[] {
  if (isHigherSecondaryClass(className)) {
    return ["Pre-Board"];
  }
  if (isCceSession(session)) {
    return isBoardClass(className)
      ? ["F1", "F2", "F3", "F4", "F5", "F6", "Pre-Board"]
      : ["F1", "F2", "F3", "F4", "F5", "F6", "SA"];
  }
  return isBoardClass(className) ? ["U3"] : ["U3", "T2"];
}

export function getExamTabsForSession(
  session: string,
  className?: string | null
) {
  const allowed = new Set(getExamOptionsForSession(session, className));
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
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).formatToParts(value);
      const dd = parts.find((p) => p.type === "day")?.value;
      const mm = parts.find((p) => p.type === "month")?.value;
      const yyyy = parts.find((p) => p.type === "year")?.value;
      if (dd && mm && yyyy) return `${dd}-${mm}-${yyyy}`;
    } catch {
      // fallback below
    }
    const dd = String(value.getDate()).padStart(2, "0");
    const mm = String(value.getMonth() + 1).padStart(2, "0");
    const yyyy = value.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  const trimmed = String(value).trim();
  if (!trimmed) return "—";
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const dt = new Date(trimmed);
    if (!Number.isNaN(dt.getTime())) return formatDateDMY(dt);
  }
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|\s)/);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }
  return trimmed;
}

const MONTH_NAMES_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * Formats any "YYYY-MM" month key into clean readable "Month YYYY" (e.g. "2027-02" -> "February 2027")
 * so raw year-first "YYYY-MM" codes never leak into visible UI dropdowns, headings, or logs.
 */
export function formatMonthYear(ym: string | null | undefined): string {
  const m = String(ym || "").trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(ym || "—");
  const idx = Number.parseInt(m[2], 10) - 1;
  const name = MONTH_NAMES_FULL[idx];
  return name ? `${name} ${m[1]}` : String(ym);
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
/**
 * Official EMPHSS Bawli Higher Secondary Stream Subject Rules (JKBOSE):
 * - Medical: English, Physics, Chemistry, Botany, Zoology, Physical Education (NO Math)
 * - Non-Medical: English, Math, Physics, Chemistry, Physical Education (+ optional Computer/IP)
 * - Combined (Medical + Non-Medical): English, Physics, Chemistry, Math, Botany, Zoology, Physical Education
 * - Arts: English (compulsory) + Electives (History, Political Science, Geography, Urdu, Arabic, Computer, Physical Education, IP)
 */
export const STREAM_SUBJECT_CATALOG: Record<
  HigherSecondaryStream,
  {
    label: string;
    shortDesc: string;
    compulsory: string[];
    defaultSelected: string[];
    electives: string[];
    minSubjects: number;
  }
> = {
  Medical: {
    label: "Medical (PCB)",
    shortDesc: "Biology stream — Botany, Zoology, Physics, Chemistry",
    compulsory: ["English", "Physics", "Chemistry", "Botany", "Zoology"],
    defaultSelected: [
      "English",
      "Physics",
      "Chemistry",
      "Botany",
      "Zoology",
      "Physical Education",
    ],
    electives: ["Physical Education", "IP (Information Practice)"],
    minSubjects: 5,
  },
  "Non-Medical": {
    label: "Non-Medical (PCM)",
    shortDesc: "Mathematics stream — Math, Physics, Chemistry",
    compulsory: ["English", "Math", "Physics", "Chemistry"],
    defaultSelected: [
      "English",
      "Math",
      "Physics",
      "Chemistry",
      "Physical Education",
    ],
    electives: [
      "Physical Education",
      "Computer",
      "IP (Information Practice)",
    ],
    minSubjects: 5,
  },
  Combined: {
    label: "Combined (Med + Non-Med)",
    shortDesc: "PCMB — Physics, Chemistry, Math, Botany & Zoology",
    compulsory: [
      "English",
      "Physics",
      "Chemistry",
      "Math",
      "Botany",
      "Zoology",
    ],
    defaultSelected: [
      "English",
      "Physics",
      "Chemistry",
      "Math",
      "Botany",
      "Zoology",
      "Physical Education",
    ],
    electives: ["Physical Education"],
    minSubjects: 6,
  },
  Arts: {
    label: "Arts / Humanities",
    shortDesc: "English + choose your Arts elective subjects",
    compulsory: ["English"],
    defaultSelected: [
      "English",
      "History",
      "Political Science",
      "Urdu",
      "Physical Education",
    ],
    electives: [
      "History",
      "Political Science",
      "Geography",
      "Urdu",
      "Arabic",
      "Computer",
      "Physical Education",
      "IP (Information Practice)",
    ],
    minSubjects: 5,
  },
};

export function getSubjectsForClass(cls: string): string[] {
  cls=cls.replace(/ \(Section [AB]\)$/,"");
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
      "Physics",
      "Chemistry",
      "Botany",
      "Zoology",
      "Physical Education",
    ];
  }
  if (cls === "11th (Non-Medical)" || cls === "12th (Non-Medical)") {
    return [
      "English",
      "Math",
      "Physics",
      "Chemistry",
      "Physical Education",
    ];
  }
  if (cls === "11th (Combined)" || cls === "12th (Combined)") {
    return [
      "English",
      "Physics",
      "Chemistry",
      "Math",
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
    case "Nursery (Section A)":
      return "LKG (Section A)";
    case "Nursery (Section B)":
      return "LKG (Section B)";
    case "LKG":
      return "UKG";
    case "LKG (Section A)":
      return "UKG (Section A)";
    case "LKG (Section B)":
      return "UKG (Section B)";
    case "UKG":
      return "1st";
    case "UKG (Section A)":
      return "1st (Section A)";
    case "UKG (Section B)":
      return "1st (Section B)";
    case "1st":
      return "2nd";
    case "1st (Section A)":
      return "2nd (Section A)";
    case "1st (Section B)":
      return "2nd (Section B)";
    case "2nd":
      return "3rd";
    case "2nd (Section A)":
      return "3rd (Section A)";
    case "2nd (Section B)":
      return "3rd (Section B)";
    case "3rd":
      return "4th";
    case "3rd (Section A)":
      return "4th (Section A)";
    case "3rd (Section B)":
      return "4th (Section B)";
    case "4th":
      return "5th";
    case "4th (Section A)":
      return "5th (Section A)";
    case "4th (Section B)":
      return "5th (Section B)";
    case "5th":
      return "6th";
    case "5th (Section A)":
      return "6th (Section A)";
    case "5th (Section B)":
      return "6th (Section B)";
    case "6th":
      return "7th";
    case "6th (Section A)":
      return "7th (Section A)";
    case "6th (Section B)":
      return "7th (Section B)";
    case "7th":
      return "8th";
    case "7th (Section A)":
      return "8th (Section A)";
    case "7th (Section B)":
      return "8th (Section B)";
    case "8th":
      return "9th";
    case "8th (Section A)":
      return "9th (Section A)";
    case "8th (Section B)":
      return "9th (Section B)";
    case "9th":
      return "10th";
    case "9th (Section A)":
      return "10th (Section A)";
    case "9th (Section B)":
      return "10th (Section B)";
    case "10th":
    case "10th (Section A)":
    case "10th (Section B)":
      return "11th (Medical)";
    case "11th":
    case "11th (Medical)":
      return "12th (Medical)";
    case "11th (Non-Medical)":
      return "12th (Non-Medical)";
    case "11th (Combined)":
      return "12th (Combined)";
    case "11th (Arts)":
      return "12th (Arts)";
    case "12th":
    case "12th (Medical)":
    case "12th (Non-Medical)":
    case "12th (Combined)":
    case "12th (Arts)":
      return PASSED_OUT_STATUS;
    default:
      return currentClass;
  }
}
