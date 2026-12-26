import assert from "node:assert/strict";
import test from "node:test";
import {
  findDuplicateActiveEnquiry,
  findMatchingActiveStudent,
  normalizePersonName,
} from "../src/lib/admission-guard.ts";

test("normalizePersonName trims, lowercases, and collapses whitespace", () => {
  assert.equal(normalizePersonName("  Mohd   SARFRAZ "), "mohd sarfraz");
  assert.equal(normalizePersonName(""), "");
});

test("findMatchingActiveStudent blocks already-enrolled student regardless of casing/spaces", () => {
  const existing = [
    {
      referenceId: "EMPHSS-271",
      studentName: "MOHD SARFRAZ",
      currentClass: "9th",
    },
  ];

  const match = findMatchingActiveStudent(existing, "  Mohd   sarfraz ");
  assert.ok(match);
  assert.equal(match.referenceId, "EMPHSS-271");
  assert.equal(match.currentClass, "9th");
});

test("findMatchingActiveStudent allows younger sibling sharing parent mobile number", () => {
  const existing = [
    {
      referenceId: "EMPHSS-271",
      studentName: "MOHD SARFRAZ",
      currentClass: "9th",
    },
  ];

  const match = findMatchingActiveStudent(existing, "Mohd Ayaan");
  assert.equal(match, null);
});

test("findDuplicateActiveEnquiry blocks duplicate pending/approved enquiry but allows re-apply after Rejected", () => {
  const activeList = [
    { enquiryNo: "ADM-2027-001", studentName: "Aaliya Jan", status: "New" },
    { enquiryNo: "ADM-2027-002", studentName: "Zainab Noor", status: "Rejected" },
  ];

  const dup = findDuplicateActiveEnquiry(activeList, "  aaliya  jan ");
  assert.ok(dup);
  assert.equal(dup.enquiryNo, "ADM-2027-001");

  const rejectedReapply = findDuplicateActiveEnquiry(activeList, "Zainab Noor");
  assert.equal(rejectedReapply, null);
});
