import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as tt from "../src/lib/timetable.ts";
import * as constants from "../src/lib/constants.ts";

const planFor = (duties, count = 8) =>
  tt.fitHours({
    count,
    duties,
    start: "08:30",
    end: "14:00",
    breakAfter: 4,
    breakMinutes: 15,
  });
const courses = (n, eligible) =>
  Array.from({ length: n }, (_, i) => ({
    group: "G" + i,
    subject: "Math",
    eligible,
  }));
const choice = (subject, ...groups) => ({ subject, groups });

test("exact teaching pairs, limits by wing, and session boundaries", () => {
  assert.deepEqual(
    ["2026-27", "2027-28", "2028-29", "2028-31", "oops"].map(tt.enabled),
    [false, true, true, false, false],
  );
  const catalog = {
    "4th (Section A)": ["Math", "Science"],
    "4th (Section B)": ["Science", "Math"],
    "1st": ["Math"],
  };
  const staff = [
    {
      id: "one",
      rule: "regular",
      choices: [
        choice("Math", "4th (Section A)"),
        choice("Science", "4th (Section B)"),
      ],
    },
    {
      id: "junior",
      rule: "primary",
      choices: [choice("Math", "1st", "4th (Section A)")],
    },
    { id: "reserve", rule: "cover", choices: [] },
  ];
  assert.deepEqual(
    tt.makeCourses(catalog, staff).map((c) => c.eligible),
    [["one"], [], ["one"], [], ["junior"]],
  );
  assert.equal(tt.validPreferences(staff[0].choices, "regular", catalog), true);
  assert.equal(
    tt.validPreferences(staff[1].choices, "primary", catalog),
    false,
  );
  assert.equal(
    tt.validPreferences(
      [choice("Math", "1st"), choice("Math", "1st")],
      "primary",
      catalog,
    ),
    false,
  );
  assert.equal(
    tt.validPreferences([choice("Math", "1st")], "foundation", catalog),
    false,
  );
  assert.equal(tt.allowedGroup("foundation", "UKG (Section B)"), true);
  assert.equal(tt.allowedGroup("chemistry", "10th"), false);
  assert.equal(tt.subjectAllowed("chemistry", "Chemistry"), true);
  assert.equal(tt.subjectAllowed("pe", "Math"), false);
  assert.deepEqual(
    tt
      .profileChoices(
        {
          subjects: "Math,Science",
          classesTaught: "4th (Section A),4th (Section B)",
        },
        "regular",
        catalog,
      )
      .map((c) => c.groups),
    [[], []],
  );
});
test("everyone has one free, everyone full, and indivisible workloads", () => {
  const ids = ["A", "B", "C", "D"];
  for (const [n, expected] of [
    [28, [7, 7, 7, 7]],
    [32, [8, 8, 8, 8]],
    [29, [7, 7, 7, 8]],
  ]) {
    const duties = tt.allocate(courses(n, ids), 8);
    assert.deepEqual([...tt.dailyLoads(duties).values()].sort(), expected);
    const week = tt.generate(planFor(duties));
    tt.checkWeek(week);
    assert.ok(tt.repeatsDaily(week));
  }
});
test("reassigns through eligible alternatives, honors explicit locks and daily office caps", () => {
  const options = [
    ["A", "B"],
    ["A", "C"],
    ["A", "C"],
    ["A", "C"],
    ["A", "C"],
  ];
  const list = courses(5, []).map((c, i) => ({ ...c, eligible: options[i] }));
  const duties = tt.allocate(list, 2);
  assert.equal(duties[0].teacher, "B");
  assert.ok(duties.every((d) => d.teacher));
  const locked = tt.allocate(list, 2, [
    { ...duties[0], teacher: "A", locked: true },
  ]);
  assert.equal(locked[0].teacher, "A");
  assert.equal(locked.filter((d) => !d.teacher).length, 1);
  const limits = { office: 1, pe: 2, cover: 0 };
  const c = courses(4, Object.keys(limits));
  const result = tt.allocate(c, 8, [], limits);
  assert.equal(result.filter((d) => !d.teacher).length, 1);
  assert.equal(
    tt.verifyCourses(
      c,
      planFor(result.map((d) => ({ ...d, teacher: d.teacher || "office" }))),
      [],
      limits,
    ),
    false,
  );
  const heavy = tt.allocate(courses(3, ["A", "B"]), 8, [
    { ...duties[0], periods: 12 },
  ]);
  assert.deepEqual([...tt.dailyLoads(heavy).values()], [2, 2]);
});
test("cover avoids simultaneous duties, absences, late and early exits and honors confirmed supervision", () => {
  const list = courses(3, ["a", "b", "busy", "x", "y", "late", "early"]).map(
    (c) => ({ ...c, coverOnly: ["z"] }),
  );
  const duties = list.map(({ group, subject }, i) => ({
    group,
    subject,
    teacher: ["a", "b", "busy"][i],
    periods: 6,
    room: "",
  }));
  const w = {
    plan: planFor(duties),
    lessons: duties.map((_, duty) => ({ slot: 0, duty })),
  };
  const entries = [
    { kind: "LATE_ENTRY", teacherId: "late", departureTime: "08:45" },
    { kind: "HALF_DAY", teacherId: "early", departureTime: "08:40" },
  ];
  const history = [
    {
      date: "2027-03-01",
      publishedAt: "p",
      slot: 0,
      group: "G0",
      original: "a",
      subject: "Math",
      teacher: "z",
      supervision: true,
    },
  ];
  const r = tt.coverOptions(
    w,
    ["a", "b"],
    list,
    entries,
    0,
    history,
    "2027-03-01",
    "p",
  );
  assert.ok(r[0].confirmed && r[0].supervision);
  assert.equal(r[0].cover, "z");
  assert.deepEqual(r[1].options, ["x", "y"]);
  const changed = tt.coverOptions(
    w,
    ["a"],
    [],
    entries,
    0,
    history,
    "2027-03-01",
    "p",
    new Set(["a", "b", "busy", "z"]),
  );
  assert.ok(changed[0].confirmed && changed[0].supervision);
  const second = tt.coverOptions(
    w,
    ["a", "b", "x", "z"],
    list,
    entries,
    0,
    history,
    "2027-03-01",
    "p",
  );
  assert.equal(second.filter((c) => c.cover).length, 1);
  assert.ok(second.every((c) => !c.confirmed));
});

// Load the actual route handlers with in-memory storage and synthetic identities.
const compiled = ts.transpileModule(
  readFileSync(
    new URL("../src/app/api/timetable/route.ts", import.meta.url),
    "utf8",
  ),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
function fixture() {
  const session = "2027-28",
    notices = [],
    rows = new Map();
  const school = { currentSession: session, sessionVersion: 7 };
  const staff = ["8th", "9th"].flatMap((group) =>
    constants.getSubjectsForClass(group).map((subject, i) => ({
      id: group + i,
      teacherCode: group + i,
      subjects: subject,
      classesTaught: group,
      fullName: "Teacher " + group + i,
    })),
  );
  staff.push({
    id: "cover",
    teacherCode: "sub",
    subjects: "",
    classesTaught: "",
    fullName: "Reserve",
  });
  const absences = [],
    ctx = { role: "admin", v: 7 };
  const mocks = {
    auth: {
      getSession: async () => ctx,
      getStudentSession: async () =>
        ctx.role === "student" ? { studentId: "s", referenceId: "s" } : null,
    },
    "teacher-authz": {
      getAuthorizedTeacher: async () =>
        ctx.role === "admin"
          ? { isAdmin: true }
          : ctx.role === "teacher"
            ? {
                teacher: {
                  ...staff.find((t) => t.id === ctx.id),
                  roleSummary: ctx.designation,
                },
              }
            : null,
      isPrincipalRole: (r) => r === "principal",
      hasSchoolWideMonitoringAccess: (c) =>
        c.isAdmin || c.teacher?.roleSummary === "principal",
    },
    http: {
      privateJson: (v, i) => Response.json(v, i),
      verifySameOrigin: () => true,
    },
    "fee-register-authz": { feeManagerId: () => "cover" },
    "web-push": {
      createNotificationAndDispatchPush: async (v) => notices.push(v),
    },
    "r2-storage": {
      fetchR2Object: async (key) =>
        rows.has(key)
          ? Response.json(rows.get(key).state, {
              headers: { etag: rows.get(key).etag },
            })
          : new Response("", { status: 404 }),
      putPrivateJson: async (key, state, version) => {
        if ((rows.get(key)?.etag ?? null) !== version)
          return new Response("", { status: 412 });
        rows.set(key, {
          state: structuredClone(state),
          etag: crypto.randomUUID(),
        });
        return new Response("");
      },
    },
    prisma: {
      prisma: {
        schoolSettings: { findUniqueOrThrow: async () => school },
        teacher: { findMany: async () => staff },
        student: {
          findMany: async () =>
            ["8th", "9th"].map((currentClass) => ({
              currentClass,
              subjects: "",
            })),
          findFirst: async () => ({ currentClass: "8th" }),
        },
        teacherLeave: { findMany: async () => absences },
        teacherSalaryAdjustment: { findMany: async () => [] },
      },
    },
    constants,
    timetable: tt,
  };
  const handlers = {};
  new Function("exports", "require", "Date", compiled)(
    handlers,
    (id) => mocks[id.replace("@/lib/", "")],
    class extends Date {
      static now() {
        return Date.parse("2027-03-01T03:00:00Z");
      }
    },
  );
  const call = (method = "GET", body, view = "") =>
    handlers[method](
      new Request("http://localhost/api/timetable?view=" + view, {
        method,
        body: JSON.stringify(body),
      }),
    );
  return {
    call,
    ctx,
    session,
    notices,
    school,
    absences,
    rows,
    get: async (view = "") => (await call("GET", undefined, view)).json(),
  };
}
test("session unlock, own profile only, concurrent saves, stale revisions and session isolation", async () => {
  const { ctx, call, school, session, get } = fixture();
  school.currentSession = "2026-27";
  assert.ok((await get()).closed);
  ctx.role = "teacher";
  ctx.id = "8th0";
  assert.equal((await call("GET", undefined, "preferences")).status, 403);
  school.currentSession = session;
  const view = await get("preferences");
  assert.equal(view.teacher, "8th0");
  const body = {
    session,
    teacher: ctx.id,
    action: "preferences",
    revision: null,
    choices: [choice("English", "8th")],
  };
  assert.equal((await call("PATCH", { ...body, teacher: "8th1" })).status, 403);
  assert.equal(
    (await call("PATCH", { ...body, choices: [choice("Fake", "8th")] })).status,
    400,
  );
  const saves = await Promise.all([call("PATCH", body), call("PATCH", body)]);
  assert.deepEqual(saves.map((r) => r.status).sort(), [200, 409]);
  assert.deepEqual((await get("preferences")).choices, body.choices);
  assert.equal((await call("PUT", {})).status, 403);
  school.currentSession = "2028-29";
  assert.equal((await get("preferences")).revision, null);
  assert.equal((await call("PATCH", body)).status, 409);
  ctx.v = 6;
  assert.equal((await call()).status, 403);
});
test("admin draft to publication, principal confirmation, one notification and scoped student view", async () => {
  const { ctx, call, session, get, notices, absences } = fixture();
  const admin = await get();
  const week = tt.generate(planFor(admin.duties));
  const payload = {
    session,
    version: admin.version,
    week,
    excluded: [],
    action: "draft",
  };
  const invalid = structuredClone(payload);
  invalid.week.plan.duties[0].teacher = "cover";
  assert.equal((await call("PUT", invalid)).status, 409);
  assert.equal((await call("PUT", payload)).status, 200);
  ctx.role = "student";
  assert.deepEqual(await get("student"), { session });
  ctx.role = "admin";
  const draft = await get();
  assert.deepEqual(draft.draft.plan.duties, draft.duties);
  assert.equal(
    (
      await call("PUT", {
        ...payload,
        version: draft.version,
        action: "publish",
      })
    ).status,
    200,
  );
  absences.push({ teacherId: "8th0" });
  ctx.role = "teacher";
  ctx.id = "9th0";
  ctx.designation = "principal";
  const principal = await get();
  assert.ok(principal.canCover);
  assert.equal(principal.draft, undefined);
  const [c] = principal.changes;
  assert.equal(c.cover, "cover");
  const confirm = {
    session,
    version: principal.version,
    action: "cover",
    teacher: c.cover,
    slot: c.slot,
    duty: c.duty,
    date: principal.date,
  };
  ctx.designation = "regular";
  assert.equal((await call("PATCH", confirm)).status, 403);
  const regular = await get();
  assert.equal(regular.published.plan.duties.length, 1);
  assert.deepEqual(regular.changes, []);
  ctx.designation = "principal";
  assert.equal((await call("PATCH", confirm)).status, 200);
  assert.equal((await call("PATCH", confirm)).status, 409);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].targetValue, "sub");
  ctx.role = "student";
  const pupil = await get("student");
  assert.ok(pupil.published.plan.duties.every((d) => d.group === "8th"));
  assert.equal(pupil.changes[0].name, "Reserve");
  assert.equal(pupil.changes[0].options, undefined);
  assert.equal(pupil.names["9th0"], undefined);
  ctx.role = "admin";
  assert.equal(
    (
      await call("PUT", {
        session,
        version: (await get()).version,
        action: "withdraw",
      })
    ).status,
    409,
  );
});
