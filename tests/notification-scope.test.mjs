import assert from "node:assert/strict";
import test from "node:test";
import {
  parseNotificationScope,
  resolveEffectiveNotificationRole,
  resolveNotificationScope,
} from "../src/lib/notification-scope.ts";

test("resolveNotificationScope maps portal routes strictly", () => {
  assert.equal(resolveNotificationScope("/student"), "student");
  assert.equal(resolveNotificationScope("/results"), "student");
  assert.equal(resolveNotificationScope("/admin"), "admin");
  assert.equal(resolveNotificationScope("/admin/students"), "admin");
  assert.equal(resolveNotificationScope("/teacher/dashboard"), "teacher");
  assert.equal(resolveNotificationScope("/"), "auto");
  assert.equal(resolveNotificationScope("/hall-of-fame"), "auto");
});

test("student scope NEVER returns admin alerts even when admin cookie is also present", () => {
  assert.equal(
    resolveEffectiveNotificationRole({
      scope: "student",
      staffRole: "admin",
      hasStudent: true,
    }),
    "student"
  );
  assert.equal(
    resolveEffectiveNotificationRole({
      scope: "student",
      staffRole: "admin",
      hasStudent: false,
    }),
    "guest"
  );
});

test("teacher and admin scopes enforce strict matching staff role", () => {
  assert.equal(
    resolveEffectiveNotificationRole({
      scope: "teacher",
      staffRole: "teacher",
      hasStudent: true,
    }),
    "teacher"
  );
  assert.equal(
    resolveEffectiveNotificationRole({
      scope: "teacher",
      staffRole: "admin",
      hasStudent: false,
    }),
    "guest"
  );
  assert.equal(
    resolveEffectiveNotificationRole({
      scope: "admin",
      staffRole: "admin",
      hasStudent: true,
    }),
    "admin"
  );
  assert.equal(parseNotificationScope("student"), "student");
  assert.equal(parseNotificationScope("invalid"), "auto");
});
