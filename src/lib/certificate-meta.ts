const ADM_MARKER_RE = /\s*\[ADM:([^\]\r\n]{1,40})\]\s*$/;

/**
 * Cleanly embeds an optional Record Office Admission Number inside the
 * existing CertificateRequest.remarks text column (zero DB schema migration
 * required) while stripping any control brackets from user-entered values.
 */
export function sanitizeAdmissionNumber(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\[\]\r\n]/g, "")
    .trim()
    .slice(0, 40);
}

export function encodeCertificateRemarks(
  remarks: string,
  admissionNumber?: string
): string {
  const cleanNote = String(remarks || "")
    .replace(ADM_MARKER_RE, "")
    .trim()
    .slice(0, 240);
  const cleanAdm = sanitizeAdmissionNumber(admissionNumber);
  if (!cleanAdm) return cleanNote;
  return cleanNote ? `${cleanNote} [ADM:${cleanAdm}]` : `[ADM:${cleanAdm}]`;
}

export function decodeCertificateRemarks(raw: string | null | undefined): {
  remarks: string;
  admissionNumber: string;
} {
  const txt = String(raw || "");
  const match = txt.match(ADM_MARKER_RE);
  if (!match) {
    return { remarks: txt.trim(), admissionNumber: "" };
  }
  return {
    remarks: txt.replace(ADM_MARKER_RE, "").trim(),
    admissionNumber: sanitizeAdmissionNumber(match[1]),
  };
}
