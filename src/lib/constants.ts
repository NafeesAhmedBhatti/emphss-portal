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
  "UKG",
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

export const SECTION_CLASSES = ["2nd", "3rd"] as const;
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
  if (fullClass === "2nd" || fullClass === "3rd") {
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
  if (baseClass === "2nd" || baseClass === "3rd") {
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

export const PASSED_OUT_STATUS = "Passed Out";

export const GENDER_OPTIONS = ["Male", "Female", "Other"] as const;

export const TRANSPORT_OPTIONS = ["Local", "School Transport"] as const;

// Official EMPHSS Bawli School Bus / Van Routes
export const TRANSPORT_ROUTES = [
  "Saj A",
  "Saj B",
  "Bhatian",
  "Badakanna",
  "Maharajpura",
  "Lah",
  "Dodasan",
  "Hasyot",
] as const;

export const NOTICE_CATEGORIES = [
  "Admission",
  "Transport",
  "Timing",
  "General",
] as const;

/**
 * Standard subject list by class wing / stream for EMPHSS Bawli.
 */
export function getSubjectsForClass(cls: string): string[] {
  if (["Nursery", "LKG", "UKG"].includes(cls)) {
    return ["English", "Mathematics", "Hindi / Urdu", "EVS / General Awareness"];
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
    ].includes(cls)
  ) {
    return [
      "English",
      "Mathematics",
      "EVS / Science",
      "Hindi",
      "Urdu",
      "Computer",
    ];
  }
  if (["6th", "7th", "8th"].includes(cls)) {
    return [
      "English",
      "Mathematics",
      "Science",
      "Social Science",
      "Hindi",
      "Urdu",
      "Computer",
    ];
  }
  if (["9th", "10th"].includes(cls)) {
    return [
      "English",
      "Mathematics",
      "Science",
      "Social Science",
      "Hindi / Urdu",
      "Computer / IT",
    ];
  }
  if (cls === "11th (Medical)" || cls === "12th (Medical)") {
    return [
      "English",
      "Physics",
      "Chemistry",
      "Biology",
      "Physical Education",
      "Environmental Science",
      "Computer Science",
    ];
  }
  if (cls === "11th (Arts)" || cls === "12th (Arts)") {
    return [
      "English",
      "History",
      "Political Science",
      "Education",
      "Sociology",
      "Economics",
      "Urdu",
      "Hindi",
      "Physical Education",
    ];
  }
  // Fallback for generic 11th & 12th
  return [
    "English",
    "Physics",
    "Chemistry",
    "Biology",
    "Mathematics",
    "History",
    "Political Science",
    "Economics",
    "Education",
    "Sociology",
    "Urdu / Hindi",
    "Computer Science",
    "Physical Education",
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
      return "UKG";
    case "UKG":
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
