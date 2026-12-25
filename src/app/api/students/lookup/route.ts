import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";
import { signStudentToken, STUDENT_COOKIE_NAME } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { LOCAL_DEMO_STUDENT } from "@/lib/local-demo";
import { CLASS_ORDER, parseClassSelection } from "@/lib/constants";

/**
 * Normalizes any Date of Birth string ("YYYY-MM-DD", "DD-MM-YYYY", "D/M/YYYY")
 * into canonical "YYYY-MM-DD" so format differences never cause false rejections.
 */
function normalizeDob(raw: string): string {
  const s = raw.trim();
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  }
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  return s;
}

function normalizeMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function normalizeReferenceId(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return "";
  if (cleaned === "EMPHSS-DEMO") return cleaned;
  const digitsMatch = cleaned.match(/^(?:EMPHSS[-_]?)?(\d+)$/);
  if (digitsMatch) {
    const numStr = digitsMatch[1].replace(/^0+/, "") || "0";
    const padded = numStr.length < 3 ? numStr.padStart(3, "0") : numStr;
    return `EMPHSS-${padded}`;
  }
  return cleaned;
}

const HONORIFIC_PREFIXES = /^(mrs|mst|smt|miss|ms|mohtarma|late)\b\s*/i;
const COMMON_SURNAME_SUFFIXES = new Set([
  "kouser",
  "kosser",
  "koser",
  "kousser",
  "kauser",
  "kausar",
  "kousar",
  "akhter",
  "akther",
  "akhtar",
  "begum",
  "bagum",
  "beguem",
  "bano",
  "banoo",
  "bibi",
  "bi",
  "jan",
  "jhan",
  "jhon",
  "khatoon",
  "khatun",
  "ara",
  "parveen",
  "perveen",
  "jabeen",
  "nisa",
  "unnisa",
]);

function cleanMotherTokens(raw: string): { full: string; core: string } {
  const cleaned = raw
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(HONORIFIC_PREFIXES, "")
    .trim();

  if (!cleaned) return { full: "", core: "" };
  const tokens = cleaned.split(" ").filter(Boolean);
  // Strip trailing "un nisa" or common surname suffixes while keeping at least the first token
  const coreTokens = [...tokens];
  while (
    coreTokens.length > 1 &&
    COMMON_SURNAME_SUFFIXES.has(coreTokens[coreTokens.length - 1])
  ) {
    coreTokens.pop();
  }
  if (coreTokens.length > 1 && coreTokens[coreTokens.length - 1] === "un") {
    coreTokens.pop();
  }
  return {
    full: tokens.join(" "),
    core: coreTokens.join(" "),
  };
}

function phoneticKey(s: string): string {
  return s
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/aa/g, "a")
    .replace(/ou/g, "o")
    .replace(/au/g, "o")
    .replace(/ph/g, "f")
    .replace(/th/g, "t")
    .replace(/kh/g, "k")
    .replace(/sh/g, "s")
    .replace(/q/g, "k")
    .replace(/z/g, "j")
    .replace(/y/g, "i")
    .replace(/(.)\1+/g, "$1")
    .replace(/\s+/g, "");
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function isMotherNameMatch(dbMotherName: string, inputMotherName: string): boolean {
  const db = cleanMotherTokens(dbMotherName);
  const inp = cleanMotherTokens(inputMotherName);
  if (!db.full || !inp.full) return false;

  if (db.full === inp.full || db.core === inp.core) return true;
  if (
    db.full.replace(/\s+/g, "") === inp.full.replace(/\s+/g, "") ||
    db.core.replace(/\s+/g, "") === inp.core.replace(/\s+/g, "")
  ) {
    return true;
  }

  // Compare first given name if >= 3 chars
  const dbFirst = db.core.split(" ")[0] || "";
  const inpFirst = inp.core.split(" ")[0] || "";
  if (dbFirst.length >= 3 && dbFirst === inpFirst) return true;

  // Phonetic & small typo tolerance (e.g. SHAHDIA vs SHAHIDA, RAHEELA vs RAHILA, RUBINA vs RABINA)
  const pDb = phoneticKey(db.core);
  const pInp = phoneticKey(inp.core);
  if (pDb.length >= 3 && pDb === pInp) return true;

  const compactDb = db.core.replace(/\s+/g, "");
  const compactInp = inp.core.replace(/\s+/g, "");
  const minLen = Math.min(compactDb.length, compactInp.length);
  if (minLen >= 5 && damerauLevenshtein(compactDb, compactInp) <= 2) {
    return true;
  }
  if (minLen >= 4 && damerauLevenshtein(compactDb, compactInp) <= 1) {
    return true;
  }
  if (
    Math.min(pDb.length, pInp.length) >= 4 &&
    damerauLevenshtein(pDb, pInp) <= 1
  ) {
    return true;
  }

  return false;
}

function getCandidateClasses(selectedClass: string): string[] {
  const trimmed = selectedClass.trim();
  if (!trimmed) return [];
  const { baseClass } = parseClassSelection(trimmed);
  const siblings = CLASS_ORDER.filter(
    (cls) => parseClassSelection(cls).baseClass === baseClass
  );
  return Array.from(new Set([trimmed, ...siblings]));
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const lookupMode =
      body.lookupMode === "class_roll" ? "class_roll" : "reference_id";
    const referenceId =
      typeof body.referenceId === "string"
        ? normalizeReferenceId(body.referenceId)
        : "";
    const currentClass =
      typeof body.currentClass === "string" ? body.currentClass.trim() : "";
    const rollNumber =
      typeof body.rollNumber === "number"
        ? body.rollNumber
        : typeof body.rollNumber === "string" && body.rollNumber.trim()
        ? Number.parseInt(body.rollNumber.trim(), 10)
        : Number.NaN;

    const dateOfBirth =
      typeof body.dateOfBirth === "string" ? normalizeDob(body.dateOfBirth) : "";
    const motherName =
      typeof body.motherName === "string" ? body.motherName.trim() : "";

    if (!dateOfBirth || !motherName) {
      return privateJson(
        {
          error:
            "Please enter Date of Birth and Mother's Name.",
        },
        { status: 400 }
      );
    }

    if (lookupMode === "class_roll") {
      if (
        !currentClass ||
        Number.isNaN(rollNumber) ||
        rollNumber < 1 ||
        rollNumber > 500
      ) {
        return privateJson(
          { error: "Please select your Class and enter your valid Roll Number." },
          { status: 400 }
        );
      }
    } else if (!referenceId) {
      return privateJson(
        {
          error:
            "Please enter your Student ID (or switch to Class & Roll No. login).",
        },
        { status: 400 }
      );
    }

    const { baseClass } = parseClassSelection(currentClass);
    const identifierKey =
      lookupMode === "class_roll"
        ? `${baseClass || currentClass}#${rollNumber}`
        : referenceId;
    const rateKey = `stu-lookup:${ip}:${identifierKey}`;
    const rl = await checkRateLimit(rateKey, 10, 15 * 60_000);
    if (!rl.allowed) {
      return privateJson(
        {
          error: `Too many failed attempts. Locked for ${Math.ceil(
            rl.retryAfterSec / 60
          )} minute(s) for security.`,
        },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    let student = null;
    let partialHintError: string | null = null;

    if (
      process.env.NODE_ENV !== "production" &&
      ((lookupMode === "reference_id" && referenceId === "EMPHSS-DEMO") ||
        (lookupMode === "class_roll" &&
          currentClass === "7th" &&
          rollNumber === 1))
    ) {
      student = LOCAL_DEMO_STUDENT as unknown as Awaited<
        ReturnType<typeof prisma.student.findUnique>
      >;
    } else if (lookupMode === "class_roll") {
      const candidateClasses = getCandidateClasses(currentClass);
      const classPool = await prisma.student.findMany({
        where: {
          currentClass: { in: candidateClasses },
        },
      });

      // Sort so exact selected section/stream comes before sibling section/stream
      const orderedPool = [...classPool].sort((a, b) => {
        const aExact = a.currentClass === currentClass ? 0 : 1;
        const bExact = b.currentClass === currentClass ? 0 : 1;
        return aExact - bExact;
      });

      // 1. Primary match: Roll No + DOB + Mother's Name (exact section first, then sibling section/stream)
      student =
        orderedPool.find(
          (c) =>
            c.rollNumber === rollNumber &&
            normalizeDob(c.dateOfBirth) === dateOfBirth &&
            isMotherNameMatch(c.motherName, motherName)
        ) ?? null;

      // 2. Safe unique fallback: If parent entered wrong/updated Roll No in the right Class,
      //    but DOB + Mother's Name uniquely identify 1 student in that Class
      if (!student) {
        const rollFallbackMatches = orderedPool.filter(
          (c) =>
            normalizeDob(c.dateOfBirth) === dateOfBirth &&
            isMotherNameMatch(c.motherName, motherName)
        );
        if (rollFallbackMatches.length === 1) {
          student = rollFallbackMatches[0];
        }
      }

      // 3. Diagnostic hint when Class + Roll match, so parent knows WHICH single field didn't match
      if (!student) {
        const sameRoll = orderedPool.find((c) => c.rollNumber === rollNumber);
        if (sameRoll) {
          const dobOk = normalizeDob(sameRoll.dateOfBirth) === dateOfBirth;
          const motherOk = isMotherNameMatch(sameRoll.motherName, motherName);
          if (!dobOk && motherOk) {
            partialHintError =
              "Class, Roll No. & Mother's Name matched, but the Date of Birth did not match our school record. Please check the Date of Birth filled during registration (or ask your Class Teacher).";
          } else if (dobOk && !motherOk) {
            partialHintError =
              "Class, Roll No. & Date of Birth matched, but Mother's Name did not match our school record. Please check the spelling entered during registration.";
          }
        }
      }
    } else {
      const found = await prisma.student.findUnique({
        where: { referenceId },
      });
      if (found) {
        const dobOk = normalizeDob(found.dateOfBirth) === dateOfBirth;
        const motherOk = isMotherNameMatch(found.motherName, motherName);
        if (dobOk && motherOk) {
          student = found;
        } else if (motherOk && !dobOk) {
          partialHintError =
            "Student ID & Mother's Name matched, but the Date of Birth did not match our school record.";
        } else if (dobOk && !motherOk) {
          partialHintError =
            "Student ID & Date of Birth matched, but Mother's Name did not match our school record.";
        }
      }
    }

    if (!student) {
      // Check if this student's ID was deleted by Teacher or Admin and show the exact deletion reason
      const candidateClasses =
        lookupMode === "class_roll" ? getCandidateClasses(currentClass) : [];
      const deletedCandidates = await prisma.deletedStudentNotice.findMany({
        where:
          lookupMode === "class_roll"
            ? {
                currentClass: { in: candidateClasses },
                rollNumber,
              }
            : {
                referenceId,
              },
        orderBy: { deletedAt: "desc" },
        take: 10,
      });

      const deletedMatch = deletedCandidates.find(
        (d) =>
          normalizeDob(d.dateOfBirth) === dateOfBirth &&
          isMotherNameMatch(d.motherName, motherName)
      );

      if (deletedMatch) {
        return privateJson(
          {
            deletedNotice: deletedMatch,
            error: `Your Student ID (${deletedMatch.referenceId}) was deleted by ${deletedMatch.deletedBy}. Reason: "${deletedMatch.reason}". Please fill the Student Form again with correct details.`,
          },
          { status: 410 }
        );
      }

      return privateJson(
        {
          error:
            partialHintError ??
            (lookupMode === "class_roll"
              ? "Details did not match. Please check your Class (and Section/Stream), Roll No., Date of Birth, and Mother's Name."
              : "Details did not match. Please check your Student ID, Date of Birth, and Mother's Name."),
        },
        { status: 401 }
      );
    }

    // Block re-login if Admin has permanently revoked & archived this graduated 12th Batch ID
    if (student.portalAccessRevoked) {
      return privateJson(
        {
          graduatedNotice: {
            studentName: student.studentName,
            batch: student.graduatedBatch || student.academicYear,
            stream: student.graduatedStream || "Class 12th",
            originalId: student.alumniOriginalId || student.referenceId,
          },
          error: `Congratulations, ${student.studentName}! Your EMPHSS Batch ${student.graduatedBatch || student.academicYear} Class 12th Student ID has been archived after graduation. Please contact the School Record Office for TC, Character Certificate, or official records.`,
        },
        { status: 403 }
      );
    }

    await resetRateLimit(rateKey);
    const settings = await prisma.schoolSettings.findUnique({
      where: { id: "main" }, select: { currentSession: true, feeCardOpen: true }
    });

    const token = await signStudentToken({
      studentId: student.id,
      referenceId: student.referenceId,
    });

    const safeStudent =
      student.status === "Pending" ? { ...student, photoData: null } : student;

    const response = privateJson({
      student: safeStudent, settings,
      studentToken: token,
    });
    const cookieExpires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365);
    response.cookies.set(STUDENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      expires: cookieExpires,
    });
    return response;
  } catch (error) {
    console.error("Student lookup error:", error);
    return privateJson(
      { error: "Unable to load student profile right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const response = privateJson({ success: true });
  response.cookies.set(STUDENT_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
  return response;
}
