import assert from "node:assert/strict";
import test from "node:test";
import { verifySameOrigin } from "../src/lib/csrf.ts";
import { checkMemoryRateLimit, resetRateLimit } from "../src/lib/rate-limit.ts";
import { isAllowedMediaKey } from "../src/lib/r2-storage.ts";

function fakeReq(headersObj) {
  return new Request("https://emphss.in/api/test", {
    method: "POST",
    headers: headersObj,
  });
}

test("verifySameOrigin blocks cross-site Sec-Fetch-Site even without Origin header", () => {
  assert.equal(
    verifySameOrigin(
      fakeReq({
        host: "emphss.in",
        "sec-fetch-site": "cross-site",
      })
    ),
    false
  );
  assert.equal(
    verifySameOrigin(
      fakeReq({
        host: "emphss.in",
        "sec-fetch-site": "same-origin",
        origin: "https://emphss.in",
      })
    ),
    true
  );
});

test("verifySameOrigin blocks mismatched Origin and mismatched Referer fallback", () => {
  assert.equal(
    verifySameOrigin(
      fakeReq({
        host: "emphss.in",
        origin: "https://evil-attacker.example",
      })
    ),
    false
  );
  assert.equal(
    verifySameOrigin(
      fakeReq({
        host: "emphss.in",
        referer: "https://evil-attacker.example/phish",
      })
    ),
    false
  );
  assert.equal(
    verifySameOrigin(
      fakeReq({
        host: "emphss.in",
        referer: "https://emphss.in/student",
      })
    ),
    true
  );
});

test("checkMemoryRateLimit blocks brute-force bursts cleanly and resets properly", async () => {
  const key = `sec-test-${Date.now()}`;
  assert.equal(checkMemoryRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkMemoryRateLimit(key, 3, 60_000).allowed, true);
  assert.equal(checkMemoryRateLimit(key, 3, 60_000).allowed, true);
  const blocked = checkMemoryRateLimit(key, 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  await resetRateLimit(key);
  assert.equal(checkMemoryRateLimit(key, 3, 60_000).allowed, true);
});

test("isAllowedMediaKey strictly blocks path traversal and disallowed folders/extensions", () => {
  assert.equal(isAllowedMediaKey("students/EMPHSS-001.jpg"), true);
  assert.equal(isAllowedMediaKey("homework/hw_123.webp"), true);
  assert.equal(isAllowedMediaKey("../.env"), false);
  assert.equal(isAllowedMediaKey("students/../secret.jpg"), false);
  assert.equal(isAllowedMediaKey("students/shell.php"), false);
  assert.equal(isAllowedMediaKey("private/dump.sql"), false);
  assert.equal(isAllowedMediaKey("students/a/b/c.jpg"), false);
});
