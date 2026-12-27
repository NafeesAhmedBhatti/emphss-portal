import crypto from "node:crypto";

/**
 * Normalizes any Date of Birth string ("YYYY-MM-DD", "DD-MM-YYYY", "D/M/YYYY")
 * into canonical "YYYY-MM-DD" so format differences never cause false rejections.
 */
export function normalizeDob(raw: string): string {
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

/**
 * Normalizes a Mother's Full Name strictly:
 * - Trims leading/trailing whitespace
 * - Collapses repeated internal spaces to a single space
 * - Lowercases for case-insensitive comparison
 *
 * Security rule: NEVER strips surnames (e.g. "Begum", "Kouser"), NEVER accepts
 * first-word-only matches (e.g. "Rifat" for "Rifat Naaz Begum"), and NEVER allows
 * fuzzy/phonetic spelling guesses.
 */
export function normalizeMotherNameStrict(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isStrictMotherNameMatch(
  dbMotherName: string,
  inputMotherName: string
): boolean {
  const dbNorm = normalizeMotherNameStrict(dbMotherName || "");
  const inpNorm = normalizeMotherNameStrict(inputMotherName || "");
  if (!dbNorm || !inpNorm) return false;

  const dbBuf = Buffer.from(dbNorm, "utf8");
  const inpBuf = Buffer.from(inpNorm, "utf8");
  if (dbBuf.length !== inpBuf.length) return false;
  return crypto.timingSafeEqual(dbBuf, inpBuf);
}
