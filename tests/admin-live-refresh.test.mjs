import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Admin overview & monitor routes serve fresh live data without stale caches", () => {
  const root = process.cwd();
  const adminPage = fs.readFileSync(path.join(root, "src/app/admin/page.tsx"), "utf8");
  const adminLayout = fs.readFileSync(path.join(root, "src/app/admin/layout.tsx"), "utf8");
  const monitorRoute = fs.readFileSync(path.join(root, "src/app/api/monitor/today/route.ts"), "utf8");
  const salaryRoute = fs.readFileSync(path.join(root, "src/app/api/salary/route.ts"), "utf8");
  const pulseHub = fs.readFileSync(path.join(root, "src/components/AdminSchoolPulseHub.tsx"), "utf8");
  const livePanel = fs.readFileSync(path.join(root, "src/components/AdminOverviewLivePanel.tsx"), "utf8");
  const monitorTab = fs.readFileSync(path.join(root, "src/components/SchoolMonitoringTab.tsx"), "utf8");

  // 1. /admin page never wraps live overview counts in unstable_cache and enforces force-dynamic + noStore
  assert.doesNotMatch(adminPage, /unstable_cache/);
  assert.match(adminPage, /noStore\(\)/);
  assert.match(adminPage, /export const dynamic = "force-dynamic"/);
  assert.match(adminLayout, /export const dynamic = "force-dynamic"/);

  // 2. /api/monitor/today has no 30-second stale in-memory cache
  assert.doesNotMatch(monitorRoute, /todayCache/);
  assert.match(monitorRoute, /export const dynamic = "force-dynamic"/);

  // 3. /api/salary invalidates admin overview on staff absent/late/payroll mutations
  assert.match(salaryRoute, /import \{ invalidateAdminOverview \} from "@\/lib\/admin-cache"/);
  assert.ok(
    (salaryRoute.match(/invalidateAdminOverview\(\)/g) || []).length >= 6,
    "All salary write actions should call invalidateAdminOverview()"
  );

  // 4. Admin overview & SchoolMonitoringTab auto-refresh every 15s while visible + on focus & sync props
  assert.match(pulseHub, /15_000/);
  assert.match(pulseHub, /visibilitychange/);
  assert.match(pulseHub, /window\.addEventListener\("focus"/);
  assert.match(pulseHub, /setPendingStudents\(initialPendingStudents\)/);
  assert.match(pulseHub, /setPendingLeaves\(initialPendingLeaves\)/);
  assert.match(livePanel, /setPendingLeaves\(initialPendingLeaves\)/);
  assert.match(monitorTab, /15_000/);
});
