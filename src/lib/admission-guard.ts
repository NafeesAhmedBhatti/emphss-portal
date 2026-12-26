export interface ActiveStudentCandidate {
  referenceId: string;
  studentName: string;
  currentClass: string;
}

export interface ActiveEnquiryCandidate {
  enquiryNo: string;
  studentName: string;
  status: string;
}

export function normalizePersonName(name: string): string {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Matches an active student already enrolled at EMPHSS on the same mobile number
 * AND with the same normalized student name.
 * Deliberately requires BOTH mobile + name match so younger siblings sharing a
 * parent's mobile number are still allowed to apply for New Admission.
 */
export function findMatchingActiveStudent(
  studentsOnSameMobile: ActiveStudentCandidate[],
  candidateName: string
): ActiveStudentCandidate | null {
  const target = normalizePersonName(candidateName);
  if (!target) return null;
  for (const stu of studentsOnSameMobile) {
    if (normalizePersonName(stu.studentName) === target) {
      return stu;
    }
  }
  return null;
}

/**
 * Prevents accidental duplicate online admission enquiries for the same student
 * (same session + mobile + normalized student name) when an active enquiry exists.
 */
export function findDuplicateActiveEnquiry(
  enquiriesOnSameMobile: ActiveEnquiryCandidate[],
  candidateName: string
): ActiveEnquiryCandidate | null {
  const target = normalizePersonName(candidateName);
  if (!target) return null;
  for (const enq of enquiriesOnSameMobile) {
    if (
      enq.status !== "Rejected" &&
      normalizePersonName(enq.studentName) === target
    ) {
      return enq;
    }
  }
  return null;
}
