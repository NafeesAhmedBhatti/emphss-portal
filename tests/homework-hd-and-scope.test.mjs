import assert from "node:assert/strict";
import test from "node:test";
import {
  detectImageMimeFromBytes,
  extractIncomingHomeworkPhotos,
  MAX_HOMEWORK_BINARY_BYTES,
  resolveStaffHomeworkScope,
  signUploadedHomeworkPhoto,
  verifyUploadedHomeworkPhoto,
} from "../src/lib/homework-photos.ts";
import { extractDeletableHomeworkR2Keys } from "../src/lib/r2-storage.ts";

test("regular teacher (e.g. Nafees Sir) ONLY sees own posted homework + own Form Class — NEVER another teacher's 11th/12th homework", () => {
  const scope = resolveStaffHomeworkScope({
    isAdmin: false,
    schoolWideMonitor: false,
    loggedInTeacher: { id: "teacher-nafees", formTeacherClass: "4th" },
    viewedTeacher: null,
  });

  assert.deepEqual(scope, {
    mode: "teacher_owned_and_form",
    teacherId: "teacher-nafees",
    formClass: "4th",
  });
});

test("Admin previewing a regular Teacher ID (?teacherId=nafees) sees ONLY that teacher's homework + Form Class — NOT all school 11th/12th", () => {
  const scope = resolveStaffHomeworkScope({
    isAdmin: true,
    schoolWideMonitor: true,
    loggedInTeacher: null,
    viewedTeacher: {
      id: "teacher-nafees",
      formTeacherClass: "4th",
      isMonitorRole: false,
    },
  });

  assert.deepEqual(scope, {
    mode: "teacher_owned_and_form",
    teacherId: "teacher-nafees",
    formClass: "4th",
  });
});

test("Admin on /admin/homework (no viewedTeacher) retains full school-wide monitor view", () => {
  const scope = resolveStaffHomeworkScope({
    isAdmin: true,
    schoolWideMonitor: true,
    loggedInTeacher: null,
    viewedTeacher: null,
  });

  assert.deepEqual(scope, { mode: "all" });
});

test("Principal/Monitor sees all school when view=all and own+form when view=mine", () => {
  const allScope = resolveStaffHomeworkScope({
    isAdmin: false,
    schoolWideMonitor: true,
    loggedInTeacher: { id: "principal-1", formTeacherClass: "None" },
    viewedTeacher: null,
    viewMode: "all",
  });
  assert.deepEqual(allScope, { mode: "all" });

  const mineScope = resolveStaffHomeworkScope({
    isAdmin: false,
    schoolWideMonitor: true,
    loggedInTeacher: { id: "principal-1", formTeacherClass: "None" },
    viewedTeacher: null,
    viewMode: "mine",
  });
  assert.deepEqual(mineScope, {
    mode: "teacher_owned_and_form",
    teacherId: "principal-1",
    formClass: null,
  });
});

test("Full-HD pre-uploaded R2 photo tokens reject tampering, wrong uploader, and expiry", () => {
  const url = "/api/media/homework/a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg";
  const signed = signUploadedHomeworkPhoto(url, "teacher-nafees", 1000);

  assert.equal(verifyUploadedHomeworkPhoto(signed, "teacher-nafees", 1500), url);
  // Wrong teacher cannot reuse another teacher's uploaded URL
  assert.equal(verifyUploadedHomeworkPhoto(signed, "teacher-other", 1500), null);
  // Tampered URL rejected
  assert.equal(
    verifyUploadedHomeworkPhoto(
      { ...signed, url: "/api/media/homework/other-file.jpg" },
      "teacher-nafees",
      1500
    ),
    null
  );
  // Expired token rejected
  assert.equal(verifyUploadedHomeworkPhoto(signed, "teacher-nafees", 5000), null);

  // extractIncomingHomeworkPhotos accepts verified pre-uploaded HD refs cleanly
  const validNow = signUploadedHomeworkPhoto(url, "teacher-nafees");
  const extracted = extractIncomingHomeworkPhotos(
    { uploadedPhotos: [validNow], photos: [] },
    "teacher-nafees"
  );
  assert.equal(extracted.ok, true);
  if (extracted.ok) {
    assert.deepEqual(extracted.preUploaded, [url]);
    assert.deepEqual(extracted.photos, []);
  }
});

test("binary magic-byte detector accepts valid JPEG, PNG, and WebP and rejects fake files", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  const fake = new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0x20, 0, 0, 0, 0, 0, 0, 0]);

  assert.equal(detectImageMimeFromBytes(jpeg), "image/jpeg");
  assert.equal(detectImageMimeFromBytes(png), "image/png");
  assert.equal(detectImageMimeFromBytes(webp), "image/webp");
  assert.equal(detectImageMimeFromBytes(fake), null);
});

test("R2 auto-cleanup strictly deletes ONLY homework/ keys and allows 4+ MB Full-HD original photos", () => {
  assert.ok(MAX_HOMEWORK_BINARY_BYTES >= 4_000_000);
  const keys = extractDeletableHomeworkR2Keys([
    "/api/media/homework/50bfb322-8b65-4d7b-8a9b-30f604024055.jpg",
    "/api/media/students/secret-student-photo.jpg",
    "/api/media/teachers/nafees.jpg",
    "/api/media/homework/../students/hack.jpg",
    "data:image/jpeg;base64,abc",
    "/campus-classroom.jpg",
  ]);
  assert.deepEqual(keys, [
    "homework/50bfb322-8b65-4d7b-8a9b-30f604024055.jpg",
  ]);
});
