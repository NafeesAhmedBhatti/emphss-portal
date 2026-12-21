import assert from "node:assert/strict";
import test from "node:test";
import { awardAccess } from "../src/lib/award-access.ts";

test("academic monitors can inspect all classes without editing", () => {
  for (const role of ["Principal", "Vice Principal", "Office & Administrative Staff", "Record Section", "School Monitor"]) {
    assert.equal(awardAccess(role), "monitor");
  }
});

test("finance exclusion takes priority over record and monitor labels", () => {
  for (const role of ["Accountant (Fee Section)", "Fee Record", "Accountant", "Fee Monitor"]) {
    assert.equal(awardAccess(role), "none");
  }
});

test("ordinary staff never inherit school-wide monitoring", () => {
  for (const role of ["Teaching Faculty", "Class Teacher", "Staff", ""]) {
    assert.equal(awardAccess(role), "assigned");
  }
});
