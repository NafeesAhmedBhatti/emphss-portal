import { invalidateClientFetchCache } from "./client-fetch";

export function savedStudentToken() {
  try {
    return localStorage.getItem("emphss_student_token") || "";
  } catch {
    return "";
  }
}

export function saveDeviceStudent(
  student: {
    referenceId: string;
    studentName: string;
    currentClass: string;
    status?: string;
    photoData?: string | null;
  },
  token?: string | null,
) {
  // The verified record comes from /me. Keep only a small home-page badge locally.
  try {
    localStorage.removeItem("emphss_student_profile");
    if (token) localStorage.setItem("emphss_student_token", token);
    localStorage.setItem("emphss_has_student", "1");
    const { referenceId, studentName, currentClass, status, photoData } =
      student;
    localStorage.setItem(
      "emphss_student_profile",
      JSON.stringify({
        referenceId,
        studentName,
        currentClass,
        status,
        photoData: photoData && photoData.length < 512 ? photoData : null,
      }),
    );
  } catch {
    /* The HTTP-only cookie still works if storage is unavailable. */
  }
}

export function clearDeviceStudent() {
  invalidateClientFetchCache("/api/students/me");
  try {
    for (const key of [
      "emphss_student_token",
      "emphss_student_profile",
      "emphss_has_student",
    ])
      localStorage.removeItem(key);
  } catch {}
  window.dispatchEvent(new Event("emphss-student-signed-out"));
  window.dispatchEvent(new Event("emphss-student-auth"));
}
