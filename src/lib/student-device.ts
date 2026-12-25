import { invalidateClientFetchCache } from "./client-fetch";

const IDB_NAME = "emphss_student_vault";
const IDB_STORE = "kv";
const IDB_TOKEN_KEY = "student_token";

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeBackupToken(token: string): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(token, IDB_TOKEN_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function readBackupToken(): Promise<string> {
  const db = await openVaultDb();
  if (!db) return "";
  return new Promise<string>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(IDB_TOKEN_KEY);
      req.onsuccess = () => {
        const val = typeof req.result === "string" ? req.result : "";
        db.close();
        resolve(val);
      };
      req.onerror = () => {
        db.close();
        resolve("");
      };
    } catch {
      db.close();
      resolve("");
    }
  });
}

async function clearBackupToken(): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(IDB_TOKEN_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function savedStudentToken(): string {
  try {
    return localStorage.getItem("emphss_student_token") || "";
  } catch {
    return "";
  }
}

/**
 * Resolves the student session token across localStorage AND the IndexedDB backup vault.
 * On iPhone / iOS Safari, if localStorage was evicted, the IndexedDB backup restores it
 * and re-authenticates with /api/students/me so the student stays logged in permanently.
 */
export async function resolveStudentToken(): Promise<string> {
  const direct = savedStudentToken();
  if (direct) return direct;
  const backup = await readBackupToken();
  if (backup) {
    try {
      localStorage.setItem("emphss_student_token", backup);
      localStorage.setItem("emphss_has_student", "1");
    } catch {
      // ignore if localStorage is restricted
    }
  }
  return backup;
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
  // The verified record comes from /me. Keep a small home-page badge + token locally,
  // and mirror the token into IndexedDB for iOS Safari / iPhone durability.
  try {
    if (token) {
      localStorage.setItem("emphss_student_token", token);
    }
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
    /* The HTTP-only cookie + IndexedDB backup still work if localStorage is unavailable. */
  }

  if (token) {
    void writeBackupToken(token);
  }

  // Ask browser (iOS 15.2+ Safari / PWA) for persistent storage so data is not evicted
  try {
    if (
      typeof navigator !== "undefined" &&
      navigator.storage &&
      typeof navigator.storage.persist === "function"
    ) {
      void navigator.storage.persist().catch(() => {});
    }
  } catch {
    // ignore unsupported browsers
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
  void clearBackupToken();
  window.dispatchEvent(new Event("emphss-student-signed-out"));
  window.dispatchEvent(new Event("emphss-student-auth"));
}

/**
 * Detects iPhone / iPad in-app browsers (WhatsApp, Instagram, Facebook, Snapchat, Line)
 * whose WKWebView Apple iOS forcibly clears whenever closed.
 */
export function isIosInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  if (!isIos) return false;
  return /WhatsApp|Instagram|FBAN|FBAV|FBIOS|Snapchat|Line\/|CriOS.*InApp/i.test(
    ua
  );
}
