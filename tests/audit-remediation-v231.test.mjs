import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("1. [C-1] POST /api/students blocks unauthenticated pre-admitted takeover via fuzzy father-first-word match", () => {
  const src = read("src/app/api/students/route.ts");
  assert.doesNotMatch(src, /nameDobMatches/);
  assert.match(src, /isStrictMotherNameMatch\(s\.motherName, motherName\)/);
  assert.match(src, /normExact\(s\.studentName\) !== normExact\(studentName\)/);
  assert.match(src, /normExact\(s\.fatherName\) !== normExact\(fatherName\)/);
  assert.match(src, /hasRecordedMother\s*\?\s*preAdmittedMatch\.motherName\s*:\s*motherName/);
});

test("2. [C-2] PATCH /api/teachers/[id] restricts saveTeaching strictly to admin", () => {
  const src = read("src/app/api/teachers/[id]/route.ts");
  assert.match(src, /if \(session\.role === "admin"\)\s*\{\s*await saveTeaching\(/);
});

test("3. [C-3] Print popups in IdCardPreview & TeacherSalaryPanel HTML-escape all dynamic fields", () => {
  const idCard = read("src/components/IdCardPreview.tsx");
  const salaryPanel = read("src/components/TeacherSalaryPanel.tsx");
  assert.match(idCard, /function escapePrintHtml\(/);
  assert.match(idCard, /const safeName = escapePrintHtml\(card\.name\)/);
  assert.match(idCard, /const safeId = escapePrintHtml\(card\.idNumber\)/);
  assert.match(salaryPanel, /escHtml\(row\.teacher\.fullName\.toUpperCase\(\)\)/);
  assert.match(salaryPanel, /escHtml\(row\.teacher\.roleSummary \|\| "Staff"\)/);
});

test("4. [H-1..H-8] Rate limit DB persistence, SVG upload rejection, IDOR/CSRF/SSRF/AI/Logout hardening", () => {
  const rl = read("src/lib/rate-limit.ts");
  assert.match(rl, /INSERT INTO "RateLimit"/);

  const r2 = read("src/lib/r2-storage.ts");
  assert.match(r2, /Only valid JPEG, PNG, WebP, or GIF images are allowed/);

  const corr = read("src/app/api/students/correction/route.ts");
  assert.match(corr, /validateStudentPhotoDataUrl\(requestedValue\)/);

  const notice = read("src/app/api/admin/notices/route.ts");
  assert.match(notice, /parseImageDataUrl\(rawAttachment\)/);

  const stuPhoto = read("src/app/api/admin/students/[id]/route.ts");
  assert.match(stuPhoto, /getAuthorizedTeacher\(session\)/);
  assert.match(stuPhoto, /canAccessClass\(authz, student\.currentClass\)/);
  assert.match(stuPhoto, /pushSubscription\.deleteMany/);

  const leaves = read("src/app/api/teacher-leaves/[id]/route.ts");
  assert.match(leaves, /export async function DELETE[\s\S]*verifySameOrigin\(request\)/);
  assert.match(leaves, /export async function DELETE[\s\S]*getAuthorizedTeacher\(session\)/);

  const pushSub = read("src/app/api/notifications/subscribe/route.ts");
  assert.match(pushSub, /isAllowedWebPushEndpoint\(sub\.endpoint\)/);

  const ai = read("src/app/api/ai/chat/route.ts");
  assert.match(ai, /public:\$\{clientIp\}/);
  assert.match(ai, /dailyUserLimit/);
  assert.doesNotMatch(ai, /NextResponse\.json/);

  const salary = read("src/app/api/salary/route.ts");
  assert.match(salary, /existingAdj\.kind === "ADVANCE" \|\| existingAdj\.kind === "BONUS"/);

  const summary = read("src/app/api/admin/students/[id]/summary/route.ts");
  assert.match(summary, /getFeeRegisterAccess\(session\)/);
  assert.match(summary, /privateJson\(/);

  const logout = read("src/app/api/auth/logout/route.ts");
  assert.match(logout, /TEACHER_DEVICE_COOKIE_NAME/);

  const calStu = read("src/app/api/academic-calendar/student/route.ts");
  assert.match(calStu, /getStudentSession\(\)/);

  const adminDemo = read("src/app/admin-demo/page.tsx");
  assert.match(adminDemo, /process\.env\.NODE_ENV === "production"[\s\S]*notFound\(\)/);

  const sw = read("public/sw.js");
  assert.match(sw, /parsed\.origin === self\.location\.origin/);
});

test("5. Public & Student UX bug fixes: Record Office, Hero CTA, Gallery Reveal, Marks Card photo, ID Card Back", () => {
  const hero = read("src/components/HeroSlider.tsx");
  assert.doesNotMatch(hero, /emphss-mask-reveal-d3 mt-5 flex flex-col/);

  const campusPreview = read("src/components/CampusLifePreview.tsx");
  assert.match(campusPreview, /useState\(true\)/);

  const recordOffice = read("src/app/record-office/page.tsx");
  assert.match(recordOffice, /loading="eager"/);
  assert.match(recordOffice, /Online Admissions Currently Closed/);

  const reportCard = read("src/components/StudentReportCard.tsx");
  assert.match(reportCard, /object-cover object-center/);

  const idCard = read("src/components/IdCardPreview.tsx");
  assert.match(idCard, /EMPHSS Bawli • Student ID/);
});

test("6. Admin & Staff Role UX Cleanups: Corrections Pending+Paginated, Activity Paginated, Aaqib & Khalid Desktop Navs, Avatar object-top", () => {
  const settings = read("src/components/AdminSettingsClient.tsx");
  assert.match(settings, />"Pending"\)|>\("Pending"\)/);
  assert.match(settings, /corrVisibleCount/);

  const ops = read("src/components/AdminOperationsClient.tsx");
  assert.match(ops, /filteredEvents\.slice\(0, visibleCount\)/);

  const tp = read("src/components/TeacherPortalClient.tsx");
  assert.match(tp, /overflow-x-clip bg-\[#F8FAFC\]/);
  assert.match(tp, /h-7 w-7 rounded-full border border-amber-400 object-cover object-top/);
  assert.match(tp, /Staff &amp; Ratings/);
  assert.match(tp, /canManageFinance \? \(/);
  assert.match(tp, /isRecordProfile \? \(/);
});
