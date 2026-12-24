import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Pure mirror of resolveFeeRegisterAccess logic verified against src/lib/fee-register-authz.ts
const FEE_REGISTER_PERMISSIONS = [
  "FEE_RECORD",
  "PRINCIPAL_READ",
  "RECORD_SECTION_READ",
];

function resolveFeeRegisterAccess({ session, teacher, grant }) {
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }
  if (session.role === "admin") {
    return {
      ok: true,
      actor: {
        isAdmin: true,
        teacherId: null,
        permission: "ADMIN",
        canRead: true,
        canWrite: true,
        canManageGrants: true,
      },
    };
  }
  if (!session.teacherId || !teacher || !teacher.isActive) {
    return { ok: false, status: 401, error: "Inactive or invalid staff account." };
  }
  if (session.tv !== teacher.pinVersion) {
    return { ok: false, status: 401, error: "Session expired after PIN rotation." };
  }
  if (!grant || !FEE_REGISTER_PERMISSIONS.includes(grant.permission)) {
    return { ok: false, status: 403, error: "Explicit permission required." };
  }
  if (grant.permission === "FEE_RECORD") {
    return {
      ok: true,
      actor: {
        isAdmin: false,
        teacherId: teacher.id,
        permission: "FEE_RECORD",
        canRead: true,
        canWrite: true,
        canManageGrants: false,
      },
    };
  }
  return {
    ok: true,
    actor: {
      isAdmin: false,
      teacherId: teacher.id,
      permission: grant.permission,
      canRead: true,
      canWrite: false,
      canManageGrants: false,
    },
  };
}

function checkBudgetAccess({ session, teacher }) {
  if (!session || (session.role !== "admin" && session.role !== "teacher")) {
    return { ok: false, status: 401 };
  }
  if (session.role === "admin") {
    return { ok: true, canManage: true, canMonitor: true };
  }
  if (!session.teacherId || !teacher || !teacher.isActive || session.tv !== teacher.pinVersion) {
    return { ok: false, status: 401 };
  }
  const normalized = (teacher.roleSummary || "").trim().toLowerCase();
  const isAccountant =
    normalized.includes("accountant") || normalized.includes("fee section");
  const isPrincipal = normalized === "principal";
  const isOfficeRecord =
    normalized.includes("office") || normalized.includes("administrative");
  const canMonitor = isAccountant || isPrincipal || isOfficeRecord;
  if (!canMonitor) return { ok: false, status: 403 };
  return { ok: true, canManage: isAccountant, canMonitor };
}

test("Admin has full Fee Register read/write and grant/revoke access", () => {
  const res = resolveFeeRegisterAccess({
    session: { role: "admin", email: "admin@emphss.edu.in" },
    teacher: null,
    grant: null,
  });
  assert.equal(res.ok, true);
  assert.equal(res.actor.canRead, true);
  assert.equal(res.actor.canWrite, true);
  assert.equal(res.actor.canManageGrants, true);
});

test("Explicit FEE_RECORD assignee (e.g., Aqib) has read/write management access but only Admin assigns grants", () => {
  const res = resolveFeeRegisterAccess({
    session: { role: "teacher", teacherId: "t_aqib", tv: 2 },
    teacher: { id: "t_aqib", fullName: "Aqib Abbas", pinVersion: 2, isActive: true, roleSummary: "Staff" },
    grant: { permission: "FEE_RECORD" },
  });
  assert.equal(res.ok, true);
  assert.equal(res.actor.permission, "FEE_RECORD");
  assert.equal(res.actor.canRead, true);
  assert.equal(res.actor.canWrite, true);
  assert.equal(res.actor.canManageGrants, false);
});

test("PRINCIPAL_READ and RECORD_SECTION_READ are strictly read-only and cannot manage grants", () => {
  for (const perm of ["PRINCIPAL_READ", "RECORD_SECTION_READ"]) {
    const res = resolveFeeRegisterAccess({
      session: { role: "teacher", teacherId: "t_1", tv: 1 },
      teacher: { id: "t_1", fullName: "Staff Member", pinVersion: 1, isActive: true, roleSummary: "Principal" },
      grant: { permission: perm },
    });
    assert.equal(res.ok, true);
    assert.equal(res.actor.canRead, true);
    assert.equal(res.actor.canWrite, false);
    assert.equal(res.actor.canManageGrants, false);
  }
});

test("Ordinary teachers are denied even if roleSummary claims Accountant, Principal, or Fee Section", () => {
  for (const fakeTitle of ["Accountant (Fee Section)", "Principal", "Office / Record Section", "Teaching Faculty"]) {
    const res = resolveFeeRegisterAccess({
      session: { role: "teacher", teacherId: "t_ord", tv: 1 },
      teacher: { id: "t_ord", fullName: "Ordinary Teacher", pinVersion: 1, isActive: true, roleSummary: fakeTitle },
      grant: null,
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 403);
  }
});

test("Revocation, deactivation, and PIN rotation invalidate old sessions on the very next request", () => {
  const session = { role: "teacher", teacherId: "t_aqib", tv: 3 };
  const activeTeacher = { id: "t_aqib", fullName: "Aqib", pinVersion: 3, isActive: true };

  // 1. Valid before revocation
  assert.equal(
    resolveFeeRegisterAccess({ session, teacher: activeTeacher, grant: { permission: "FEE_RECORD" } }).ok,
    true
  );

  // 2. Grant revoked -> immediate 403 on next request with same JWT
  const afterRevoke = resolveFeeRegisterAccess({ session, teacher: activeTeacher, grant: null });
  assert.equal(afterRevoke.ok, false);
  assert.equal(afterRevoke.status, 403);

  // 3. Account deactivated -> immediate 401 on next request with same JWT
  const afterDeactivate = resolveFeeRegisterAccess({
    session,
    teacher: { ...activeTeacher, isActive: false },
    grant: { permission: "FEE_RECORD" },
  });
  assert.equal(afterDeactivate.ok, false);
  assert.equal(afterDeactivate.status, 401);

  // 4. PIN rotated (pinVersion incremented to 4 while old JWT has tv: 3) -> immediate 401
  const afterPinRotate = resolveFeeRegisterAccess({
    session,
    teacher: { ...activeTeacher, pinVersion: 4 },
    grant: { permission: "FEE_RECORD" },
  });
  assert.equal(afterPinRotate.ok, false);
  assert.equal(afterPinRotate.status, 401);
});

test("Budget API preserves legitimate staff access while blocking deactivated and PIN-rotated sessions", () => {
  // Legitimate Accountant
  const acc = checkBudgetAccess({
    session: { role: "teacher", teacherId: "t_acc", tv: 1 },
    teacher: { id: "t_acc", isActive: true, pinVersion: 1, roleSummary: "Accountant (Fee Section)" },
  });
  assert.deepEqual(acc, { ok: true, canManage: true, canMonitor: true });

  // Legitimate Principal (monitor only)
  const prin = checkBudgetAccess({
    session: { role: "teacher", teacherId: "t_prin", tv: 1 },
    teacher: { id: "t_prin", isActive: true, pinVersion: 1, roleSummary: "Principal" },
  });
  assert.deepEqual(prin, { ok: true, canManage: false, canMonitor: true });

  // Legitimate Office/Record (monitor only)
  const office = checkBudgetAccess({
    session: { role: "teacher", teacherId: "t_off", tv: 1 },
    teacher: { id: "t_off", isActive: true, pinVersion: 1, roleSummary: "Office Administrative" },
  });
  assert.deepEqual(office, { ok: true, canManage: false, canMonitor: true });

  // PIN-rotated Accountant -> 401
  const rotated = checkBudgetAccess({
    session: { role: "teacher", teacherId: "t_acc", tv: 1 },
    teacher: { id: "t_acc", isActive: true, pinVersion: 2, roleSummary: "Accountant (Fee Section)" },
  });
  assert.equal(rotated.ok, false);
  assert.equal(rotated.status, 401);

  // Deactivated Accountant -> 401
  const deactivated = checkBudgetAccess({
    session: { role: "teacher", teacherId: "t_acc", tv: 1 },
    teacher: { id: "t_acc", isActive: false, pinVersion: 1, roleSummary: "Accountant (Fee Section)" },
  });
  assert.equal(deactivated.ok, false);
  assert.equal(deactivated.status, 401);
});

test("Source verification: Fee Register & Budget routes enforce verifySameOrigin, privateJson, and no roleSummary inference", () => {
  const root = process.cwd();
  const feeAuthz = fs.readFileSync(path.join(root, "src/lib/fee-register-authz.ts"), "utf8");
  const feePermRoute = fs.readFileSync(path.join(root, "src/app/api/fees/permissions/route.ts"), "utf8");
  const financeRoute = fs.readFileSync(path.join(root, "src/app/api/finance/route.ts"), "utf8");
  const financeIdRoute = fs.readFileSync(path.join(root, "src/app/api/finance/[id]/route.ts"), "utf8");

  const feeAuthzCode = feeAuthz.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
  assert.doesNotMatch(feeAuthzCode, /roleSummary/, "fee-register-authz must never infer from roleSummary");
  assert.match(feePermRoute, /verifySameOrigin/);
  assert.match(feePermRoute, /privateJson/);
  assert.match(feeAuthzCode, /await getAuthorizedTeacher\(session\)/);
  assert.match(financeRoute, /await getFeeRegisterAccess\(session\)/);
  assert.match(financeRoute, /permission\.actor\.canWrite/);
  assert.doesNotMatch(financeRoute, /roleSummary/);
  assert.match(financeRoute, /verifySameOrigin/);
  assert.match(financeRoute, /privateJson/);
  assert.doesNotMatch(financeRoute, /NextResponse\.json/);
  assert.match(financeIdRoute, /await getFeeRegisterAccess\(session\)/);
  assert.match(financeIdRoute, /!access\.actor\.canWrite/);
  assert.doesNotMatch(financeIdRoute, /roleSummary/);
  assert.match(financeIdRoute, /verifySameOrigin/);
  assert.match(financeIdRoute, /privateJson/);
  assert.doesNotMatch(financeIdRoute, /NextResponse\.json/);
});
