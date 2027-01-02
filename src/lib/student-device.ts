import { invalidateClientFetchCache } from "./client-fetch";

const IDB_NAME = "emphss_student_vault";
const IDB_STORE = "kv";
const IDB_TOKEN_KEY = "student_token";
const IDB_SIBLINGS_KEY = "saved_students_v1";
const LS_SIBLINGS_KEY = "emphss_saved_students_v1";
const MAX_SAVED_SIBLINGS = 8;

export interface SavedDeviceStudent {
  referenceId: string;
  studentName: string;
  currentClass: string;
  rollNumber?: number;
  status?: string;
  photoData?: string | null;
  token: string;
  savedAt: number;
}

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

async function writeVaultKey(key: string, value: unknown): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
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

async function readVaultKey<T>(key: string): Promise<T | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = req.result as T | undefined;
        db.close();
        resolve(val ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function deleteVaultKey(key: string): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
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

function compactPhoto(photoData?: string | null): string | null {
  if (!photoData || typeof photoData !== "string") return null;
  // Store lightweight URLs (e.g. Vercel Blob URLs); skip huge inline base64 strings
  return photoData.length < 1024 ? photoData : null;
}

function sanitizeSavedList(raw: unknown): SavedDeviceStudent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: SavedDeviceStudent[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const referenceId =
      typeof obj.referenceId === "string" ? obj.referenceId.trim().toUpperCase() : "";
    const studentName =
      typeof obj.studentName === "string" ? obj.studentName.trim() : "";
    const currentClass =
      typeof obj.currentClass === "string" ? obj.currentClass.trim() : "";
    const token = typeof obj.token === "string" ? obj.token.trim() : "";
    if (!referenceId || !studentName || !token || seen.has(referenceId)) continue;
    seen.add(referenceId);
    clean.push({
      referenceId,
      studentName,
      currentClass,
      rollNumber:
        typeof obj.rollNumber === "number" && Number.isFinite(obj.rollNumber)
          ? obj.rollNumber
          : undefined,
      status: typeof obj.status === "string" ? obj.status : undefined,
      photoData: compactPhoto(
        typeof obj.photoData === "string" ? obj.photoData : null
      ),
      token,
      savedAt:
        typeof obj.savedAt === "number" && Number.isFinite(obj.savedAt)
          ? obj.savedAt
          : Date.now(),
    });
    if (clean.length >= MAX_SAVED_SIBLINGS) break;
  }
  return clean;
}

function writeSavedList(list: SavedDeviceStudent[]): void {
  const sanitized = sanitizeSavedList(list);
  try {
    if (sanitized.length === 0) {
      localStorage.removeItem(LS_SIBLINGS_KEY);
    } else {
      localStorage.setItem(LS_SIBLINGS_KEY, JSON.stringify(sanitized));
    }
  } catch {
    // ignore storage quota / private mode errors
  }
  if (sanitized.length === 0) {
    void deleteVaultKey(IDB_SIBLINGS_KEY);
  } else {
    void writeVaultKey(IDB_SIBLINGS_KEY, sanitized);
  }
}

export function savedStudentToken(): string {
  try {
    return localStorage.getItem("emphss_student_token") || "";
  } catch {
    return "";
  }
}

/**
 * Reads all saved sibling profiles stored on this parent's device.
 * Automatically backfills the currently active student if they logged in before
 * multi-child sibling switching was introduced.
 */
export function getSavedDeviceStudents(): SavedDeviceStudent[] {
  if (typeof window === "undefined") return [];
  let list: SavedDeviceStudent[] = [];
  try {
    const raw = localStorage.getItem(LS_SIBLINGS_KEY);
    if (raw) {
      list = sanitizeSavedList(JSON.parse(raw));
    }
  } catch {
    list = [];
  }

  // Backfill active profile into sibling list if missing
  try {
    const activeToken = localStorage.getItem("emphss_student_token") || "";
    const activeProfileRaw = localStorage.getItem("emphss_student_profile");
    if (activeToken && activeProfileRaw) {
      const p = JSON.parse(activeProfileRaw);
      const ref =
        typeof p?.referenceId === "string"
          ? p.referenceId.trim().toUpperCase()
          : "";
      if (ref && p?.studentName && !list.some((s) => s.referenceId === ref)) {
        list = [
          {
            referenceId: ref,
            studentName: String(p.studentName),
            currentClass: String(p.currentClass || ""),
            rollNumber:
              typeof p.rollNumber === "number" ? p.rollNumber : undefined,
            status: typeof p.status === "string" ? p.status : undefined,
            photoData: compactPhoto(p.photoData),
            token: activeToken,
            savedAt: Date.now(),
          },
          ...list,
        ].slice(0, MAX_SAVED_SIBLINGS);
        writeSavedList(list);
      }
    }
  } catch {
    // ignore parse errors
  }

  return list;
}

/**
 * Async version that also recovers saved siblings from IndexedDB on iOS Safari.
 */
export async function resolveSavedDeviceStudents(): Promise<SavedDeviceStudent[]> {
  const local = getSavedDeviceStudents();
  if (local.length > 0) return local;
  const backedUp = await readVaultKey<SavedDeviceStudent[]>(IDB_SIBLINGS_KEY);
  const clean = sanitizeSavedList(backedUp);
  if (clean.length > 0) {
    try {
      localStorage.setItem(LS_SIBLINGS_KEY, JSON.stringify(clean));
    } catch {
      // ignore
    }
  }
  return clean;
}

/**
 * Resolves the student session token across localStorage AND the IndexedDB backup vault.
 * On iPhone / iOS Safari, if localStorage was evicted, the IndexedDB backup restores it
 * and re-authenticates with /api/students/me so the student stays logged in permanently.
 */
export async function resolveStudentToken(): Promise<string> {
  const direct = savedStudentToken();
  if (direct) return direct;
  const backup = await readVaultKey<string>(IDB_TOKEN_KEY);
  const backupStr = typeof backup === "string" ? backup : "";
  if (backupStr) {
    try {
      localStorage.setItem("emphss_student_token", backupStr);
      localStorage.setItem("emphss_has_student", "1");
    } catch {
      // ignore if localStorage is restricted
    }
  }
  return backupStr;
}

export function saveDeviceStudent(
  student: {
    referenceId: string;
    studentName: string;
    currentClass: string;
    rollNumber?: number;
    status?: string;
    photoData?: string | null;
  },
  token?: string | null
) {
  const normalizedRef = (student.referenceId || "").trim().toUpperCase();
  const existingList = getSavedDeviceStudents();
  const existingEntry = existingList.find(
    (s) => s.referenceId === normalizedRef
  );
  const effectiveToken = (token || existingEntry?.token || savedStudentToken() || "").trim();

  // Keep a small active badge + token locally, and mirror into IndexedDB for iOS durability.
  try {
    if (effectiveToken) {
      localStorage.setItem("emphss_student_token", effectiveToken);
    }
    localStorage.setItem("emphss_has_student", "1");
    localStorage.setItem(
      "emphss_student_profile",
      JSON.stringify({
        referenceId: normalizedRef || student.referenceId,
        studentName: student.studentName,
        currentClass: student.currentClass,
        rollNumber: student.rollNumber,
        status: student.status,
        photoData: compactPhoto(student.photoData),
      })
    );
  } catch {
    /* The HTTP-only cookie + IndexedDB backup still work if localStorage is unavailable. */
  }

  if (effectiveToken) {
    void writeVaultKey(IDB_TOKEN_KEY, effectiveToken);
  }

  // Upsert into multi-child sibling switcher vault on this device
  if (normalizedRef && student.studentName && effectiveToken) {
    const updatedEntry: SavedDeviceStudent = {
      referenceId: normalizedRef,
      studentName: student.studentName,
      currentClass: student.currentClass || "",
      rollNumber: student.rollNumber,
      status: student.status,
      photoData: compactPhoto(student.photoData) ?? existingEntry?.photoData ?? null,
      token: effectiveToken,
      savedAt: Date.now(),
    };
    const nextList = [
      updatedEntry,
      ...existingList.filter((s) => s.referenceId !== normalizedRef),
    ].slice(0, MAX_SAVED_SIBLINGS);
    writeSavedList(nextList);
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

/**
 * Removes a single child from the saved sibling list on this device.
 * Returns the remaining saved siblings.
 */
export function removeSavedDeviceStudent(referenceId: string): SavedDeviceStudent[] {
  const target = (referenceId || "").trim().toUpperCase();
  const next = getSavedDeviceStudents().filter((s) => s.referenceId !== target);
  writeSavedList(next);
  return next;
}

/**
 * Clears the currently active student session.
 * By default also removes the active student from the saved sibling list (while
 * preserving any other saved siblings on the parent's phone). Pass
 * `removeAll: true` to wipe all saved siblings on a shared device.
 */
export function clearDeviceStudent(options?: {
  removeAll?: boolean;
  keepInSavedList?: boolean;
}) {
  invalidateClientFetchCache("/api/students/me");
  let activeRef = "";
  try {
    const rawProfile = localStorage.getItem("emphss_student_profile");
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      if (typeof parsed?.referenceId === "string") {
        activeRef = parsed.referenceId.trim().toUpperCase();
      }
    }
  } catch {
    // ignore
  }

  if (options?.removeAll) {
    writeSavedList([]);
  } else if (!options?.keepInSavedList && activeRef) {
    const remaining = getSavedDeviceStudents().filter(
      (s) => s.referenceId !== activeRef
    );
    writeSavedList(remaining);
  }

  try {
    for (const key of [
      "emphss_student_token",
      "emphss_student_profile",
      "emphss_has_student",
    ]) {
      localStorage.removeItem(key);
    }
  } catch {}
  void deleteVaultKey(IDB_TOKEN_KEY);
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
