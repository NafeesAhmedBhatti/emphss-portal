import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_HOMEWORK_PHOTOS,
  MAX_HOMEWORK_PHOTO_DATA_URL_LEN,
  extractIncomingHomeworkPhotos,
  parseHomeworkPhotos,
  serializeHomeworkPhotos,
} from "../src/lib/homework-photos.ts";

const SAMPLE_JPG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAg=";
const SAMPLE_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

test("parseHomeworkPhotos handles null, empty, legacy single photo, and JSON arrays", () => {
  assert.deepEqual(parseHomeworkPhotos(null), []);
  assert.deepEqual(parseHomeworkPhotos(undefined), []);
  assert.deepEqual(parseHomeworkPhotos("   "), []);

  // Legacy single R2 media ref
  assert.deepEqual(parseHomeworkPhotos("/api/media/homework/abc.jpg"), [
    "/api/media/homework/abc.jpg",
  ]);
  // Legacy single base64 image
  assert.deepEqual(parseHomeworkPhotos(SAMPLE_JPG), [SAMPLE_JPG]);

  // Multi-photo JSON array
  const raw = JSON.stringify([
    "/api/media/homework/1.jpg",
    "/api/media/homework/2.jpg",
    "/api/media/homework/3.jpg",
  ]);
  assert.deepEqual(parseHomeworkPhotos(raw), [
    "/api/media/homework/1.jpg",
    "/api/media/homework/2.jpg",
    "/api/media/homework/3.jpg",
  ]);

  // Rejects unsafe protocols like javascript: or external http://
  assert.deepEqual(parseHomeworkPhotos("javascript:alert(1)"), []);
  assert.deepEqual(parseHomeworkPhotos("https://evil.example/x.jpg"), []);
  assert.deepEqual(parseHomeworkPhotos("//evil.example/x.jpg"), []);
  assert.deepEqual(parseHomeworkPhotos("[broken json"), []);
});

test("serializeHomeworkPhotos preserves single-string legacy format and JSON-encodes multi-photo", () => {
  assert.equal(serializeHomeworkPhotos([]), null);
  assert.equal(
    serializeHomeworkPhotos(["/api/media/homework/only.jpg"]),
    "/api/media/homework/only.jpg"
  );

  const many = [
    "/api/media/homework/a.jpg",
    "/api/media/homework/b.jpg",
    "/api/media/homework/c.jpg",
    "/api/media/homework/d.jpg",
  ];
  const serialized = serializeHomeworkPhotos(many);
  assert.ok(serialized?.startsWith("["));
  assert.deepEqual(parseHomeworkPhotos(serialized), many);

  // Deduplicates and caps at MAX_HOMEWORK_PHOTOS
  const tooMany = Array.from(
    { length: MAX_HOMEWORK_PHOTOS + 3 },
    (_, i) => `/api/media/homework/p${i}.jpg`
  );
  const capped = parseHomeworkPhotos(serializeHomeworkPhotos(tooMany));
  assert.equal(capped.length, MAX_HOMEWORK_PHOTOS);
});

test("extractIncomingHomeworkPhotos validates multi-photo arrays and legacy photoData", () => {
  // Empty
  assert.deepEqual(extractIncomingHomeworkPhotos({}), { ok: true, photos: [] });

  // Legacy single photoData
  assert.deepEqual(extractIncomingHomeworkPhotos({ photoData: SAMPLE_JPG }), {
    ok: true,
    photos: [SAMPLE_JPG],
  });

  // New multi-photo array
  const multi = extractIncomingHomeworkPhotos({
    photos: [SAMPLE_JPG, SAMPLE_PNG, SAMPLE_JPG],
  });
  assert.equal(multi.ok, true);
  if (multi.ok) assert.equal(multi.photos.length, 3);

  // Rejects > MAX_HOMEWORK_PHOTOS
  const overLimit = extractIncomingHomeworkPhotos({
    photos: Array.from({ length: MAX_HOMEWORK_PHOTOS + 1 }, () => SAMPLE_JPG),
  });
  assert.equal(overLimit.ok, false);

  // Rejects non-image data URL / SVG XSS
  const svgAttempt = extractIncomingHomeworkPhotos({
    photos: ["data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="],
  });
  assert.equal(svgAttempt.ok, false);

  // Rejects oversized image
  const huge =
    "data:image/jpeg;base64," + "A".repeat(MAX_HOMEWORK_PHOTO_DATA_URL_LEN);
  const tooBig = extractIncomingHomeworkPhotos({ photos: [huge] });
  assert.equal(tooBig.ok, false);
});
