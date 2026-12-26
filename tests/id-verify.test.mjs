import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStudentVerifyUrl,
  buildTeacherVerifyUrl,
  sanitizeStudentForVerify,
  sanitizeTeacherForVerify,
} from "../src/lib/id-verify.ts";

const SAMPLE_STUDENT = {
  referenceId: "EMPHSS-042",
  alumniOriginalId: null,
  studentName: "AAYAT FATIMA",
  fatherName: "TARIQ MEHMOOD",
  motherName: "NAZIA KOUSER",
  dateOfBirth: "2013-08-22",
  mobileNumber: "9906123456",
  currentClass: "7th",
  rollNumber: 4,
  academicYear: "2026-27",
  address: "NEAR MASJID SHARIF, BAWLI",
  transportMode: "School Transport",
  vehicleRoute: "VAN-02 PLANGER",
  photoData: "/api/media/students/stu-42.jpg",
  status: "Active",
  graduatedBatch: null,
  graduatedStream: null,
};

const SAMPLE_TEACHER = {
  teacherCode: "EMPHSS-T01",
  fullName: "NAFEES AHMED BHATTI",
  fatherName: "NASEER AHMED",
  motherName: "PRIVATE MOTHER",
  address: "SAAJ, RAJOURI",
  mobileNumber: "6005115884",
  qualification: "BTECH",
  classesTaught: "8th, 9th, 10th, 11th (Medical)",
  formTeacherClass: "9th",
  subjects: "COMPUTER SCIENCE, MATH",
  roleSummary: "Teaching Faculty",
  photoData: "/api/media/teachers/t01.jpg",
  isActive: true,
  monthlySalary: 35000,
  pinHash: "$2b$10$secretHashValueNeverExpose",
};

test("builds clean https://emphss.in/verify URLs for students and teachers", () => {
  assert.equal(
    buildStudentVerifyUrl(" emphss-042 "),
    "https://emphss.in/verify/student/EMPHSS-042"
  );
  assert.equal(
    buildTeacherVerifyUrl("emphss-t01"),
    "https://emphss.in/verify/teacher/EMPHSS-T01"
  );
});

test("CHILD PRIVACY SHIELD: public student scan NEVER leaks mobile, DOB, mother name, address, or bus route", () => {
  const result = sanitizeStudentForVerify(SAMPLE_STUDENT, {
    isAuthorizedStaff: false,
    role: "public",
  });

  assert.equal(result.publicCard.isVerifiedActive, true);
  assert.equal(result.publicCard.studentName, "AAYAT FATIMA");
  assert.equal(result.publicCard.currentClass, "7th");
  assert.equal(result.publicCard.rollNumber, 4);
  assert.equal(result.staffEmergency, null);

  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes("9906123456"), false, "mobileNumber leaked!");
  assert.equal(serialized.includes("2013-08-22"), false, "dateOfBirth leaked!");
  assert.equal(serialized.includes("NAZIA KOUSER"), false, "motherName leaked!");
  assert.equal(serialized.includes("MASJID SHARIF"), false, "address leaked!");
  assert.equal(serialized.includes("VAN-02"), false, "vehicleRoute leaked!");
});

test("STAFF EMERGENCY UNLOCK: verified Teacher/Admin unlocks parent mobile, route & address", () => {
  const result = sanitizeStudentForVerify(SAMPLE_STUDENT, {
    isAuthorizedStaff: true,
    viewerLabel: "Principal Ahtasham",
    role: "teacher",
  });

  assert.ok(result.staffEmergency);
  assert.equal(result.staffEmergency.mobileNumber, "9906123456");
  assert.equal(result.staffEmergency.vehicleRoute, "VAN-02 PLANGER");
  assert.equal(result.staffEmergency.address, "NEAR MASJID SHARIF, BAWLI");
  assert.equal(result.staffEmergency.motherName, "NAZIA KOUSER");
});

test("Passed Out 12th Alumni & Left students NEVER show as Verified Active Student", () => {
  const alumni = sanitizeStudentForVerify(
    {
      ...SAMPLE_STUDENT,
      referenceId: "ALUM-2026-27-042",
      alumniOriginalId: "EMPHSS-042",
      status: "Passed Out",
      graduatedBatch: "2026-27",
      graduatedStream: "12th (Medical)",
    },
    { isAuthorizedStaff: false, role: "public" }
  );
  assert.equal(alumni.publicCard.isVerifiedActive, false);
  assert.equal(alumni.publicCard.referenceId, "EMPHSS-042");
  assert.equal(alumni.publicCard.currentClass, "12th (Medical)");
  assert.equal(alumni.publicCard.rollNumber, null);

  const left = sanitizeStudentForVerify(
    { ...SAMPLE_STUDENT, status: "Left" },
    { isAuthorizedStaff: false, role: "public" }
  );
  assert.equal(left.publicCard.isVerifiedActive, false);
  assert.equal(left.publicCard.rollNumber, null);
});

test("FACULTY PRIVACY & LIVE ALLOCATION: public scan shows live classes + Primary Subject ONLY, never mobile/salary/pinHash/address", () => {
  const result = sanitizeTeacherForVerify(SAMPLE_TEACHER, {
    isAuthorizedStaff: false,
    role: "public",
  });

  assert.equal(result.publicCard.isActive, true);
  assert.equal(result.publicCard.primarySubject, "COMPUTER SCIENCE");
  assert.equal(result.publicCard.roleTitle, "COMPUTER SCIENCE Teacher");
  assert.equal(result.publicCard.classesTaught, "8th, 9th, 10th, 11th (Medical)");
  assert.equal(result.publicCard.formTeacherClass, "9th");
  assert.equal(result.staffDetails, null);

  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes("6005115884"), false, "teacher mobile leaked!");
  assert.equal(serialized.includes("NASEER AHMED"), false, "teacher fatherName leaked!");
  assert.equal(serialized.includes("SAAJ"), false, "teacher address leaked!");
  assert.equal(serialized.includes("35000"), false, "salary leaked!");
  assert.equal(serialized.includes("secretHash"), false, "pinHash leaked!");
  assert.equal(serialized.includes("MATH"), false, "secondary subject leaked on public badge!");
});

test("inactive / former faculty clearly flags isActive = false", () => {
  const result = sanitizeTeacherForVerify(
    { ...SAMPLE_TEACHER, isActive: false },
    { isAuthorizedStaff: false, role: "public" }
  );
  assert.equal(result.publicCard.isActive, false);
});
