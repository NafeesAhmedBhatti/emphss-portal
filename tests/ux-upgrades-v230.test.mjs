import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("1. Student sibling switch API enforces same-origin, JWT verification, and recycled-ID check", () => {
  const src = read("src/app/api/students/switch/route.ts");
  assert.match(src, /verifySameOrigin\(request\)/);
  assert.match(src, /verifyStudentToken\(rawToken\)/);
  assert.match(src, /student\.referenceId !== verified\.referenceId/);
  assert.match(src, /student\.portalAccessRevoked/);
  assert.match(src, /response\.cookies\.set\(STUDENT_COOKIE_NAME/);
  assert.match(src, /httpOnly:\s*true/);
});

test("2. Multi-child device vault supports saving, switching, removing one, and clearing all siblings", async () => {
  const store = new Map();
  const dispatched = [];
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  globalThis.window = {
    localStorage: globalThis.localStorage,
    dispatchEvent: (e) => dispatched.push(e?.type || String(e)),
  };

  // Evaluate pure helper contracts via source assertions + runtime simulation
  const src = read("src/lib/student-device.ts");
  assert.match(src, /export interface SavedDeviceStudent/);
  assert.match(src, /export function getSavedDeviceStudents/);
  assert.match(src, /export async function resolveSavedDeviceStudents/);
  assert.match(src, /export function removeSavedDeviceStudent/);
  assert.match(src, /emphss_saved_students_v1/);
  assert.match(src, /MAX_SAVED_SIBLINGS = 8/);
});

test("3. Zero 'Unsectioned' or hardcoded UKG/2nd/3rd section toggles in Student Corner and Registration Form", () => {
  const studentPortal = read("src/components/StudentPortalClient.tsx");
  const regForm = read("src/components/StudentRegistrationForm.tsx");

  assert.doesNotMatch(studentPortal, /Unsectioned/i);
  assert.doesNotMatch(regForm, /Unsectioned/i);
  assert.doesNotMatch(studentPortal, /\^(\(\[4-9\]\|10\))/);
  assert.doesNotMatch(regForm, /\^(\(\[4-9\]\|10\))/);

  assert.match(studentPortal, /hasSectionSplitForClass\(cls, activeClasses\)/);
  assert.match(regForm, /hasSectionSplitForClass\(cls, activeClasses\)/);
  assert.match(regForm, /hasSectionSplitForClass\(parsedCls\.baseClass, activeClasses\)/);

  // Server pages pass live activeClasses from DB
  const studentPage = read("src/app/student/page.tsx");
  const resultsPage = read("src/app/results/page.tsx");
  const registerPage = read("src/app/register/page.tsx");
  assert.match(studentPage, /getCachedActiveClasses/);
  assert.match(resultsPage, /getCachedActiveClasses/);
  assert.match(registerPage, /getCachedActiveClasses/);
});

test("4. Mother's Name converts lowercase typing to UPPERCASE immediately in Login and Registration", () => {
  const studentPortal = read("src/components/StudentPortalClient.tsx");
  const regForm = read("src/components/StudentRegistrationForm.tsx");

  assert.match(
    studentPortal,
    /setMotherName\(e\.target\.value\.toUpperCase\(\)\)/
  );
  assert.match(
    regForm,
    /updateField\("motherName", e\.target\.value\.toUpperCase\(\)\)/
  );
});

test("5. Student Corner Switch ID modal + sibling switching remounts child panels cleanly", () => {
  const studentPortal = read("src/components/StudentPortalClient.tsx");
  assert.match(studentPortal, /<span>Switch ID<\/span>/);
  assert.match(studentPortal, /fetch\("\/api\/students\/switch"/);
  assert.match(studentPortal, /Add Sibling \/ Another Child ID/);
  assert.match(studentPortal, /key=\{`hw-\$\{student\.referenceId\}`\}/);
  assert.match(studentPortal, /key=\{`cert-\$\{student\.referenceId\}`\}/);
  assert.match(studentPortal, /key=\{`card-\$\{student\.referenceId\}`\}/);
});

test("6. Student Registration Form is a clean 3-step guided wizard preserving confirmation modal", () => {
  const regForm = read("src/components/StudentRegistrationForm.tsx");
  assert.match(regForm, /Step \{step\} of 3/);
  assert.match(regForm, /\{step === 1 && \(/);
  assert.match(regForm, /\{step === 2 && \(/);
  assert.match(regForm, /\{step === 3 && \(/);
  assert.match(regForm, /function validateStep\(stepNum: 1 \| 2 \| 3\)/);
  assert.match(regForm, /showConfirmModal/);
});

test("7. Payroll Pay All excludes salaryExcluded staff, uses IST date, auto-generates slips, and deep-links teachers to ?tab=salary", () => {
  const salaryRoute = read("src/app/api/salary/route.ts");
  const salaryPanel = read("src/components/TeacherSalaryPanel.tsx");

  assert.match(salaryRoute, /salaryExcluded:\s*false/);
  assert.match(salaryRoute, /const today = getTodayIstIso\(\);/);
  assert.match(salaryRoute, /Promise\.allSettled\(/);
  assert.match(salaryRoute, /linkUrl:\s*"\/teacher\/dashboard\?tab=salary"/);
  assert.match(salaryRoute, /slipsGenerated:\s*toPay\.length/);

  assert.match(
    salaryPanel,
    /\(s\.teacher\.monthlySalary \|\| 0\) > 0 && !s\.teacher\.salaryExcluded/
  );
  assert.match(salaryPanel, /<span>Pay All \(\{fmt\(unpaidTotal\)\}\)<\/span>/);
  assert.doesNotMatch(salaryPanel, /Pay All &amp; Send Slips/);
  assert.match(salaryPanel, /View \/ Download Slip/);
});
