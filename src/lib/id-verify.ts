export const VERIFY_SITE_URL = "https://emphss.in";

export interface RawStudentForVerify {
  referenceId: string;
  alumniOriginalId?: string | null;
  studentName: string;
  fatherName: string;
  gender?: string | null;
  motherName?: string | null;
  dateOfBirth?: string | null;
  mobileNumber?: string | null;
  currentClass: string;
  rollNumber: number;
  academicYear: string;
  address?: string | null;
  transportMode?: string | null;
  vehicleRoute?: string | null;
  photoData?: string | null;
  status: string;
  graduatedBatch?: string | null;
  graduatedStream?: string | null;
}

export interface RawTeacherForVerify {
  teacherCode: string;
  fullName: string;
  fatherName?: string | null;
  motherName?: string | null;
  address?: string | null;
  mobileNumber?: string | null;
  qualification: string;
  classesTaught: string;
  formTeacherClass?: string | null;
  subjects: string;
  roleSummary: string;
  photoData?: string | null;
  isActive: boolean;
  monthlySalary?: number;
  pinHash?: string | null;
}

export interface VerifyViewer {
  isAuthorizedStaff: boolean;
  viewerLabel?: string;
  role?: "admin" | "teacher" | "public";
}

export interface SafeStudentVerifyPayload {
  publicCard: {
    referenceId: string;
    studentName: string;
    fatherName: string;
    relationLabel: "S/O" | "D/O" | "C/O";
    currentClass: string;
    rollNumber: number | null;
    academicYear: string;
    photoData: string | null;
    status: string;
    isVerifiedActive: boolean;
    graduatedBatch: string | null;
    graduatedStream: string | null;
  };
  staffEmergency: {
    mobileNumber: string;
    motherName: string;
    dateOfBirth: string;
    transportMode: string;
    vehicleRoute: string | null;
    address: string;
    viewerLabel: string;
    role: "admin" | "teacher";
  } | null;
}

export interface SafeTeacherVerifyPayload {
  publicCard: {
    teacherCode: string;
    fullName: string;
    photoData: string | null;
    qualification: string;
    roleSummary: string;
    primarySubject: string;
    roleTitle: string;
    classesTaught: string;
    formTeacherClass: string | null;
    isActive: boolean;
    isPrincipal: boolean;
  };
  staffDetails: {
    mobileNumber: string;
    address: string;
    subjects: string;
    viewerLabel: string;
    role: "admin" | "teacher";
  } | null;
}

export function buildStudentVerifyUrl(referenceId: string): string {
  const clean = encodeURIComponent((referenceId || "").trim().toUpperCase());
  return `${VERIFY_SITE_URL}/verify/student/${clean}`;
}

export function buildTeacherVerifyUrl(teacherCode: string): string {
  const clean = encodeURIComponent((teacherCode || "").trim().toUpperCase());
  return `${VERIFY_SITE_URL}/verify/teacher/${clean}`;
}

export function extractPrimaryTeacherSubject(
  subjects: string,
  roleSummary: string
): string {
  const isNonTeaching =
    /\bprincipal\b|accountant|fee|record|office|admin|driver|peon|clerk/i.test(
      roleSummary || ""
    ) && !/\bvice\s*principal\b/i.test(roleSummary || "");
  if (isNonTeaching) return "";
  const first =
    (subjects || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)[0] || "";
  if (
    !first ||
    /institutional\s+leadership|school\s+office|administration|general\s+faculty|all\s+wings|awaiting/i.test(
      first
    )
  ) {
    return "";
  }
  return first;
}

export function formatVerifiedTeacherTitle(
  roleSummary: string,
  primarySubject: string
): { isPrincipal: boolean; roleTitle: string } {
  const isPrincipal =
    /\bprincipal\b/i.test(roleSummary || "") &&
    !/\bvice\s*principal\b/i.test(roleSummary || "");
  if (isPrincipal) return { isPrincipal: true, roleTitle: "Principal" };
  const isOffice =
    /accountant|fee|record|office|admin|driver|peon|clerk|vice\s*principal|coordinator/i.test(
      roleSummary || ""
    );
  if (!isOffice && primarySubject) {
    const clean = primarySubject.trim();
    return {
      isPrincipal: false,
      roleTitle: /teacher|faculty|lecturer|instructor/i.test(clean)
        ? clean
        : `${clean} Teacher`,
    };
  }
  return {
    isPrincipal: false,
    roleTitle: (roleSummary || "").trim() || "Teaching Faculty",
  };
}

/**
 * STRICT CHILD-SAFETY SANITIZER:
 * Public visitors NEVER receive mobileNumber, dateOfBirth, motherName,
 * address, transportMode, or vehicleRoute in HTML or JSON payloads.
 * Only verified school Admin / active Faculty receive staffEmergency.
 */
export function sanitizeStudentForVerify(
  student: RawStudentForVerify,
  viewer: VerifyViewer
): SafeStudentVerifyPayload {
  const isActive = student.status === "Active";
  const displayId =
    student.status === "Passed Out" && student.alumniOriginalId
      ? student.alumniOriginalId
      : student.referenceId;

  const normalizedGender = (student.gender || "").trim().toLowerCase();
  const relationLabel: "S/O" | "D/O" | "C/O" =
    normalizedGender === "female" || normalizedGender === "girl" || normalizedGender === "f"
      ? "D/O"
      : normalizedGender === "male" || normalizedGender === "boy" || normalizedGender === "m"
        ? "S/O"
        : "C/O";

  const publicCard = {
    referenceId: displayId,
    studentName: student.studentName,
    fatherName: student.fatherName,
    relationLabel,
    currentClass:
      student.status === "Passed Out"
        ? student.graduatedStream || "Class 12th"
        : student.currentClass,
    rollNumber: isActive ? student.rollNumber : null,
    academicYear:
      student.status === "Passed Out"
        ? student.graduatedBatch || student.academicYear
        : student.academicYear,
    photoData: student.photoData || null,
    status: student.status,
    isVerifiedActive: isActive,
    graduatedBatch: student.graduatedBatch || null,
    graduatedStream: student.graduatedStream || null,
  };

  const staffEmergency =
    viewer.isAuthorizedStaff && (viewer.role === "admin" || viewer.role === "teacher")
      ? {
          mobileNumber: student.mobileNumber || "—",
          motherName: student.motherName || "—",
          dateOfBirth: student.dateOfBirth || "—",
          transportMode: student.transportMode || "Local",
          vehicleRoute: student.vehicleRoute || null,
          address: student.address || "—",
          viewerLabel: viewer.viewerLabel || "EMPHSS Staff",
          role: viewer.role,
        }
      : null;

  return { publicCard, staffEmergency };
}

/**
 * STRICT FACULTY PRIVACY SANITIZER:
 * Public visitors see live classesTaught & formTeacherClass (so printed cards
 * never go stale), while personal mobile, parents, address, salary & pinHash
 * stay strictly hidden from outsiders.
 */
function cleanVerifiedTeacherClasses(
  classesTaught: string | null | undefined,
  formTeacherClass: string | null | undefined
): string {
  const rawTokens = String(classesTaught || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => Boolean(s) && s !== "None");

  const specificPrefixes = new Set<string>();
  const allToCheck = [
    ...rawTokens,
    ...(formTeacherClass && formTeacherClass !== "None"
      ? [formTeacherClass.trim()]
      : []),
  ];
  for (const tok of allToCheck) {
    const parenIdx = tok.indexOf(" (");
    if (parenIdx > 0) {
      specificPrefixes.add(tok.slice(0, parenIdx).trim().toLowerCase());
    }
  }

  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const tok of rawTokens) {
    const key = tok.toLowerCase();
    // Drop stale bare "2nd" / "3rd" / "UKG" / "11th" / "12th" when a specific section/stream is already assigned
    if (specificPrefixes.has(key)) continue;
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(tok);
    }
  }

  return cleaned.length > 0 ? cleaned.join(", ") : "Assigned Classes";
}

export function sanitizeTeacherForVerify(
  teacher: RawTeacherForVerify,
  viewer: VerifyViewer
): SafeTeacherVerifyPayload {
  const primarySubject = extractPrimaryTeacherSubject(
    teacher.subjects,
    teacher.roleSummary
  );
  const { isPrincipal, roleTitle } = formatVerifiedTeacherTitle(
    teacher.roleSummary,
    primarySubject
  );

  const publicCard = {
    teacherCode: teacher.teacherCode,
    fullName: teacher.fullName,
    photoData: teacher.photoData || null,
    qualification: teacher.qualification || "Faculty",
    roleSummary: teacher.roleSummary || "Teaching Faculty",
    primarySubject,
    roleTitle,
    classesTaught: cleanVerifiedTeacherClasses(
      teacher.classesTaught,
      teacher.formTeacherClass
    ),
    formTeacherClass:
      teacher.formTeacherClass && teacher.formTeacherClass !== "None"
        ? teacher.formTeacherClass
        : null,
    isActive: Boolean(teacher.isActive),
    isPrincipal,
  };

  const staffDetails =
    viewer.isAuthorizedStaff && (viewer.role === "admin" || viewer.role === "teacher")
      ? {
          mobileNumber: teacher.mobileNumber || "—",
          address: teacher.address || "—",
          subjects: teacher.subjects || "—",
          viewerLabel: viewer.viewerLabel || "EMPHSS Staff",
          role: viewer.role,
        }
      : null;

  return { publicCard, staffDetails };
}
