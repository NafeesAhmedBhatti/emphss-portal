export type Duty = {
  group: string;
  subject: string;
  teacher: string;
  periods: number;
  locked?: boolean;
  room: string;
};
export type Plan = {
  fit?: boolean;
  start: string;
  end: string;
  length: number;
  count: number;
  breakAfter: number;
  breakMinutes: number;
  duties: Duty[];
};
export type Lesson = { duty: number; slot: number };
export type Week = { plan: Plan; lessons: Lesson[] };
export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const enabled = (session: string) =>
  /^\d{4}-\d\d$/.test(session) &&
  session >= "2027-28" &&
  Number(session.slice(5)) === (Number(session.slice(0, 4)) + 1) % 100;
export const identity = (d: Duty) => [d.group, d.subject, d.teacher].join("|");
function minutes(s: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw Error("Check school hours.");
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
}
export function time(p: Plan, i: number) {
  const start = minutes(p.start);
  const duration = p.fit
    ? (minutes(p.end) - start - p.breakMinutes) / p.count
    : p.length;
  const offset = start + (i >= p.breakAfter ? p.breakMinutes : 0);
  const t = offset + Math.floor(duration * i);
  const finish = offset + Math.floor(duration * (i + 1) + 1e-8);
  const fmt = (v: number) =>
    String(Math.floor(v / 60)).padStart(2, "0") +
    ":" +
    String(v % 60).padStart(2, "0");
  return fmt(t) + "–" + fmt(finish);
}
function resources(d: Duty) {
  return [
    "class:" + d.group,
    "teacher:" + d.teacher,
    ...(d.room.trim() ? ["room:" + d.room.trim().toLowerCase()] : []),
  ];
}
export function validate(p: Plan) {
  const { length, count, breakAfter, breakMinutes, duties } = p;
  if (
    ![length, count, breakAfter, breakMinutes].every(Number.isInteger) ||
    length < 10 ||
    length > 120 ||
    count < 1 ||
    count > 12 ||
    breakAfter < 1 ||
    breakAfter > count ||
    breakMinutes < 0 ||
    breakMinutes > 120 ||
    (p.fit && fitHours(p).length !== length) ||
    minutes(p.start) + length * count + breakMinutes > minutes(p.end)
  )
    throw Error("Periods and break must fit within school hours.");
  if (!Array.isArray(duties) || !duties.length || duties.length > 700)
    throw Error("Add teacher assignments first.");
  const used = new Map<string, number>(),
    seen = new Set<string>();
  for (const d of duties) {
    if (
      !Number.isInteger(d.periods) ||
      d.periods < 1 ||
      d.periods > 6 * count ||
      typeof d.room !== "string" ||
      d.room.length > 48
    )
      throw Error(
        "Check weekly periods and room for " + d.group + " " + d.subject,
      );
    const key = d.group + "|" + d.subject;
    if (seen.has(key))
      throw Error("Multiple assignments for " + d.group + " " + d.subject);
    seen.add(key);
    for (const k of resources(d)) {
      const n = (used.get(k) || 0) + d.periods;
      if (n > 6 * count)
        throw Error(
          "Weekly capacity exceeded for " + k + " (" + n + " periods).",
        );
      used.set(k, n);
    }
  }
  return used;
}
export function checkWeek(w: Week) {
  const p = w.plan;
  validate(p);
  if (
    !Array.isArray(w.lessons) ||
    w.lessons.length > 6 * p.count * p.duties.length
  )
    throw Error("Invalid schedule.");
  const totals = p.duties.map(() => 0),
    occupied = new Set<string>();
  for (const { slot, duty } of w.lessons) {
    if (
      !Number.isInteger(slot) ||
      slot < 0 ||
      slot >= 6 * p.count ||
      !Number.isInteger(duty) ||
      !p.duties[duty]
    )
      throw Error("Invalid period.");
    totals[duty]++;
    for (const k of resources(p.duties[duty])) {
      const id = k + "|" + slot;
      if (occupied.has(id))
        throw Error(
          "Clash on " +
            days[Math.floor(slot / p.count)] +
            ", period " +
            (1 + (slot % p.count)) +
            " for " +
            k,
        );
      occupied.add(id);
    }
  }
  if (totals.some((n, i) => n !== p.duties[i].periods))
    throw Error("Weekly period counts do not match.");
}
// Preserve the period order and split leftover minutes across the day.
export function fitHours(p: Plan): Plan {
  const available = minutes(p.end) - minutes(p.start) - p.breakMinutes;
  const length = Math.floor(available / p.count);
  if (
    !Number.isInteger(p.count) ||
    p.count < 2 ||
    p.count > 12 ||
    length < 10 ||
    available > 120 * p.count
  )
    throw Error("Check school start, finish and daily periods.");
  return { ...p, fit: true, length };
}

export function repeatsDaily(w: Week) {
  const first = new Set(
    w.lessons
      .filter((l) => l.slot < w.plan.count)
      .map((l) => l.duty + "|" + l.slot),
  );
  return (
    w.lessons.length === first.size * days.length &&
    w.lessons.every((l) => first.has(l.duty + "|" + (l.slot % w.plan.count)))
  );
}

export function swapDaily(
  w: Week,
  selected: Lesson,
  destination: number,
): Week {
  const { plan, lessons } = w;
  const group = plan.duties[selected.duty].group;
  const from = selected.slot % plan.count;
  return {
    plan,
    lessons: lessons.map((l) => {
      if (plan.duties[l.duty].group !== group) return l;
      const i = l.slot % plan.count;
      const to = i === from ? destination : i === destination ? from : i;
      return { ...l, slot: l.slot - i + to };
    }),
  };
}

export function dailyCount(courses: Course[]) {
  const sizes = new Map<string, number>();
  for (const c of courses) sizes.set(c.group, 1 + (sizes.get(c.group) || 0));
  return Math.max(7, ...sizes.values());
}
export function generate(plan: Plan): Week {
  if (plan.duties.some((d) => d.periods % 6 || !d.teacher))
    throw Error("Assign a teacher and whole daily periods for each subject.");
  const over = plan.duties.find(
    (d) =>
      plan.duties.reduce(
        (sum, x) => sum + (x.group === d.group ? x.periods : 0),
        0,
      ) >
      plan.count * 6,
  );
  if (over)
    throw Error(
      over.group +
        " needs more periods. Increase periods per day or review subjects.",
    );
  const load = validate(plan),
    n = plan.count,
    size = n,
    duties = plan.duties;
  const items = duties.flatMap((d, i) =>
    Array.from({ length: d.periods / 6 }, (_, r) => ({
      i,
      r,
      weight: Math.max(...resources(d).map((k) => load.get(k)!)),
    })),
  );
  if (items.length > 3000) throw Error("Too many periods.");
  const slots = Array.from({ length: size }, (_, i) => i);
  const deadline = Date.now() + 2000;
  let conflict = "";
  for (let attempt = 0; attempt < 32 && Date.now() < deadline; attempt++) {
    const occupied = new Map<string, Map<number, Lesson>>();
    const book = (key: string) => {
      if (!occupied.has(key)) occupied.set(key, new Map());
      return occupied.get(key)!;
    };
    const lessons: Lesson[] = [];
    const keys = duties.map(resources);
    const put = (l: Lesson) =>
      keys[l.duty].forEach((k) => book(k).set(l.slot, l));
    items.sort(
      (a, b) =>
        Number(!!duties[b.i].room) - Number(!!duties[a.i].room) ||
        a.r - b.r ||
        b.weight - a.weight ||
        ((a.i * 37 + attempt * 11) % 101) - ((b.i * 37 + attempt * 11) % 101),
    );
    for (const { i } of items) {
      const [c, t, room] = keys[i],
        cls = book(c),
        teacher = book(t);
      const score = slots.map((s) => {
        const base = s - (s % n);
        let cost = 0;
        for (let k = base; k < base + n; k++)
          cost +=
            (teacher.has(k) ? 4 : 0) +
            (cls.has(k) ? 2 : 0) +
            (cls.get(k)?.duty === i ? 100 : 0);
        return (
          cost +
          (s % n) *
            (/math|science|physics/i.test(duties[i].subject) ? 1.5 : 0.2) +
          ((s * 17 + i * 7 + attempt * 23) % 29) / 7
        );
      });
      const choices = [...slots].sort((a, b) => score[a] - score[b]);
      let s = choices.find(
        (j) => !cls.has(j) && !teacher.has(j) && (!room || !book(room).has(j)),
      );
      if (s === undefined && !room) {
        outer: for (const a of choices.filter((j) => !cls.has(j)))
          for (const b of choices.filter((j) => !teacher.has(j))) {
            let vertex = c,
              color = b;
            const chain: Lesson[] = [];
            while (book(vertex).has(color)) {
              const edge = book(vertex).get(color)!;
              if (keys[edge.duty][2]) break;
              chain.push(edge);
              const [x, y] = keys[edge.duty];
              vertex = vertex === x ? y : x;
              color = color === a ? b : a;
            }
            if (book(vertex).has(color) || vertex === t) continue;
            for (const e of chain)
              for (const k of keys[e.duty]) book(k).delete(e.slot);
            for (const e of chain) {
              e.slot = e.slot === a ? b : a;
              put(e);
            }
            s = b;
            break outer;
          }
      }
      if (s === undefined) {
        conflict = duties[i].group + " · " + duties[i].subject;
        break;
      }
      const lesson = { duty: i, slot: s };
      lessons.push(lesson);
      put(lesson);
    }
    if (lessons.length === items.length) {
      const week = {
        plan,
        lessons: days.flatMap((_, day) =>
          lessons.map((l) => ({ ...l, slot: l.slot + day * n })),
        ),
      };
      checkWeek(week);
      return week;
    }
  }
  throw Error(
    "No safe slot found for " + conflict + ". Check the room or weekly load.",
  );
}
type Adjustment = { teacherId: string; kind: string; departureTime: string };
export type CoverRecord = {
  date: string;
  publishedAt: string;
  slot: number;
  group: string;
  subject: string;
  original: string;
  teacher: string;
  supervision?: boolean;
  manual?: boolean;
};
export type DailyChange = {
  period: number;
  group: string;
  subject: string;
  name: string | null;
  original?: string;
  teacher?: string;
  cover?: string | null;
  confirmed: boolean;
  supervision: boolean;
  assigned?: boolean;
  released?: boolean;
};
export type DayCell = {
  slot: number;
  duty: number;
  period: number;
  group: string;
  subject: string;
  original: string;
  teacher: string;
  eligible: string[];
  options: string[];
  supervisors: string[];
  cover: string | null;
  confirmed: boolean;
  supervision: boolean;
};
export type LivePeriod = {
  period: number;
  slot: number;
  free: string[];
  unavailable: string[];
  cells: DayCell[];
};
export function schoolClock(plan: Plan, clock: string) {
  const t = minutes(clock);
  for (let i = 0; i < plan.count; i++) {
    const [start, end] = time(plan, i).split("–").map(minutes);
    if (t < start)
      return { index: i, label: i === 0 ? "Before school" : "Lunch break" };
    if (t < end) return { index: i, label: "Now" };
  }
  return { index: plan.count - 1, label: "School finished" };
}
export function currentSchoolTime(now = Date.now()) {
  const day = new Date(now + 19800000);
  return {
    date: day.toISOString().slice(0, 10),
    index: day.getUTCDay() - 1,
    clock: day.toISOString().slice(11, 16),
  };
}
export function dayBoard(
  w: Week,
  absent: string[],
  courses: Course[] | undefined,
  entries: Adjustment[],
  day: number | undefined,
  history: CoverRecord[] = [],
  date = "",
  publishedAt = "",
  active?: Set<string>,
  supervisors: Record<string, string[]> = {},
): LivePeriod[] {
  const { plan, lessons } = w;
  const groups = [...new Set(plan.duties.map((d) => d.group))];
  const live: LivePeriod[] = [];
  const loads = new Map<string, number>();
  for (const c of history)
    if (c.date < date && c.teacher)
      loads.set(c.teacher, (loads.get(c.teacher) || 0) + 1);
  const slots =
    day === undefined
      ? [...new Set(lessons.map((l) => l.slot))].sort((a, b) => a - b)
      : day < 0 || day >= days.length
        ? []
        : Array.from({ length: plan.count }, (_, i) => day * plan.count + i);
  const today = history.filter(
    (c) => c.date === date && c.publishedAt === publishedAt,
  );
  for (const slot of slots) {
    const period = slot % plan.count;
    const [start, end] = time(plan, period).split("–");
    const unavailable = new Set(absent);
    for (const a of entries) {
      const clock = a.departureTime.trim().padStart(5, "0");
      if (
        a.kind === "FULL_DAY" ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock) ||
        (a.kind === "LATE_ENTRY" && clock > start) ||
        (a.kind === "HALF_DAY" && clock < end)
      )
        unavailable.add(a.teacherId);
    }
    const available = (id: string) =>
      !!id && !unavailable.has(id) && (!active || active.has(id));
    const scheduled = new Map(
      lessons
        .filter((l) => l.slot === slot)
        .map((l) => [plan.duties[l.duty].group, l.duty]),
    );
    const busy = new Set<string>();
    const backups = new Map<string, string[]>();
    const cells: DayCell[] = groups.map((group) => {
      const duty = scheduled.get(group) ?? -1,
        d = plan.duties[duty];
      const original = d?.teacher || "",
        subject = d?.subject || "Supervision";
      const course = courses?.find(
        (c) => c.group === group && c.subject === subject,
      );
      const backup = d ? course?.coverOnly || [] : supervisors[group] || [];
      backups.set(group, backup);
      const eligible = [
        ...new Set([
          original,
          ...(courses
            ? course?.eligible || []
            : plan.duties
                .filter((x) => x.subject === subject)
                .map((x) => x.teacher)),
          ...backup,
        ]),
      ].filter(available);
      // Resolve explicit moves before cover suggestions. A moved teacher cannot
      // also occupy their old slot, even after an attendance correction.
      const saved = today.find(
        (c) =>
          c.slot === slot &&
          c.group === group &&
          c.original === original &&
          c.subject === subject,
      );
      const teacher = saved?.manual
        ? available(saved.teacher)
          ? saved.teacher
          : ""
        : available(original)
          ? original
          : "";
      if (teacher) busy.add(teacher);
      const confirmed = !!teacher && teacher !== original;
      return {
        group,
        slot,
        period,
        duty,
        original,
        subject,
        teacher,
        confirmed,
        eligible,
        supervisors: backup,
        options: [],
        cover: confirmed ? teacher : null,
        supervision: confirmed && !!saved?.supervision,
      };
    });
    for (const cell of cells) {
      if (cell.teacher) continue;
      const saved = today.find(
        (c) =>
          c.slot === slot &&
          c.group === cell.group &&
          c.original === cell.original &&
          c.subject === cell.subject,
      );
      if (saved && available(saved.teacher) && !busy.has(saved.teacher)) {
        cell.teacher = saved.teacher;
        cell.confirmed = true;
        cell.cover = saved.teacher;
        cell.supervision =
          !!saved.supervision ||
          backups.get(cell.group)!.includes(saved.teacher);
        busy.add(saved.teacher);
      }
    }
    for (const c of cells) {
      const reserve = backups.get(c.group)!;
      c.options = c.eligible
        .filter((id) => !busy.has(id))
        .sort(
          (a, b) =>
            Number(reserve.includes(a)) - Number(reserve.includes(b)) ||
            (loads.get(a) || 0) - (loads.get(b) || 0),
        );
    }
    // Reserve scarce subject specialists for scheduled lessons before study periods.
    const owners = new Map<string, DayCell>();
    function match(c: DayCell, seen: Set<string>): boolean {
      for (const id of c.options) {
        if (seen.has(id)) continue;
        seen.add(id);
        const previous = owners.get(id);
        if (!previous || match(previous, seen)) {
          owners.set(id, c);
          return true;
        }
      }
      return false;
    }
    for (const c of cells) if (!c.teacher && c.duty >= 0) match(c, new Set());
    for (const c of cells)
      if (!c.teacher && c.duty < 0) {
        const id = c.options.find((t) => !owners.has(t));
        if (id) owners.set(id, c);
      }
    for (const [id, c] of owners) {
      c.cover = id;
      c.supervision = backups.get(c.group)!.includes(id);
    }
    for (const c of cells)
      if (c.cover) loads.set(c.cover, (loads.get(c.cover) || 0) + 1);
    live.push({
      slot,
      period,
      cells,
      free: [...(active || [])].filter((id) => available(id) && !busy.has(id)),
      unavailable: [...unavailable].filter((id) => active?.has(id)),
    });
  }
  return live;
}
export function coverOptions(...args: Parameters<typeof dayBoard>) {
  return dayBoard(...args).flatMap((p) =>
    p.cells
      .filter((c) => c.duty >= 0 && (!c.teacher || c.confirmed))
      .sort((a, b) => a.duty - b.duty),
  );
}
export type DayEdit = {
  teacher: string;
  group: string;
  source: string;
  expected: string;
  period: number;
};
export function canPlace(p: LivePeriod, id: string, to: DayCell) {
  const from = p.cells.find((c) => c.teacher === id);
  if (!id || !to.eligible.includes(id) || to.teacher === id) return false;
  if (!from) return p.free.includes(id);
  return !to.teacher || from.eligible.includes(to.teacher);
}
export function editPeriod(
  p: LivePeriod,
  input: DayEdit,
  date: string,
  publishedAt: string,
  limits: Limits,
) {
  const to = p.cells.find((c) => c.group === input.group);
  const from = p.cells.find((c) => c.teacher === input.teacher);
  if (
    !to ||
    input.period !== p.period ||
    input.expected !== to.teacher ||
    input.source !== (from?.group || "") ||
    !canPlace(p, input.teacher, to)
  )
    return null;
  const record = (cell: DayCell, teacher: string): CoverRecord => ({
    date,
    publishedAt,
    slot: p.slot,
    group: cell.group,
    subject: cell.subject,
    original: cell.original,
    teacher,
    manual: true,
    supervision: cell.duty === -1 || limits[teacher] === 0,
  });
  return [
    record(to, input.teacher),
    ...(from ? [record(from, to.teacher)] : []),
  ];
}
export function substitutes(
  w: Week,
  absent: string[],
  courses?: Course[],
  entries: Adjustment[] = [],
  day?: number,
) {
  return coverOptions(w, absent, courses, entries, day).map(
    ({ slot, duty, cover }) => ({ slot, duty, cover }),
  );
}

export function subjectKey(subject: string) {
  const key = subject.trim().toUpperCase();
  return /^IP(?:$| )/.test(key)
    ? "IP"
    : key === "COMPUTER SCIENCE"
      ? "COMPUTER"
      : key;
}
export function timetableSubjects(
  group: string,
  catalog: string[],
  chosen: Set<string>,
) {
  if (!/^(11th|12th)/.test(group)) return catalog;
  const options = [
    ...new Set([...catalog, "Computer", "IP (Information Practice)"]),
  ];
  const ip = chosen.has("IP");
  return options.filter((subject) => {
    const key = subjectKey(subject);
    if (key === "IP") return ip;
    if (key === "COMPUTER") return !ip && chosen.has("COMPUTER");
    return !chosen.size || chosen.has(key);
  });
}

export type Course = {
  group: string;
  subject: string;
  eligible: string[];
  coverOnly?: string[];
};
export type Limits = Record<string, number>;
export type Preference = { subject: string; groups: string[] };
export type TeacherChoice = {
  id: string;
  subjects: string;
  classesTaught: string;
};
export type StaffRule =
  | "foundation"
  | "primary"
  | "mixed"
  | "chemistry"
  | "cover"
  | "office"
  | "pe"
  | "regular";
export function allowedGroup(rule: StaffRule, group: string) {
  const early = /^(Nursery|LKG|UKG)\b/.test(group);
  if (rule === "foundation") return early;
  if (rule === "mixed") return early || group === "3rd (Section B)";
  if (rule === "primary") return /^(1st|2nd|3rd)\b/.test(group);
  if (rule === "chemistry") return /^(11th|12th) /.test(group);
  return true;
}
export function subjectAllowed(rule: StaffRule, subject: string) {
  return rule === "chemistry"
    ? subjectKey(subject) === "CHEMISTRY"
    : rule === "pe"
      ? subjectKey(subject) === "PHYSICAL EDUCATION"
      : true;
}
export function profileChoices(
  t: TeacherChoice,
  rule: StaffRule,
  catalog: Record<string, string[]>,
): Preference[] {
  const classes = t.classesTaught.split(",").map((c) => c.trim());
  const subjects = [
    ...new Set(t.subjects.split(",").map(subjectKey).filter(Boolean)),
  ];
  // Two independent lists do not prove which subject goes with which class.
  const ambiguous = subjects.length > 1 && classes.filter(Boolean).length > 1;
  const all = Object.values(catalog).flat();
  return subjects
    .filter(
      (s) => all.some((x) => subjectKey(x) === s) && subjectAllowed(rule, s),
    )
    .slice(0, 2)
    .map((s) => ({
      subject: all.find((x) => subjectKey(x) === s)!,
      groups: Object.entries(catalog)
        .filter(
          ([g, options]) =>
            allowedGroup(rule, g) &&
            !ambiguous &&
            classes.includes(g) &&
            options.some((x) => subjectKey(x) === s),
        )
        .map(([g]) => g),
    }));
}
export function validPreferences(
  value: unknown,
  rule: StaffRule,
  catalog: Record<string, string[]>,
): value is Preference[] {
  return (
    Array.isArray(value) &&
    value.length <= 2 &&
    new Set(
      value.map((x) =>
        typeof x?.subject === "string" ? subjectKey(x.subject) : "",
      ),
    ).size === value.length &&
    value.every(
      (row) =>
        typeof row?.subject === "string" &&
        subjectAllowed(rule, row.subject) &&
        Array.isArray(row.groups) &&
        row.groups.length > 0 &&
        row.groups.length <= Object.keys(catalog).length &&
        new Set(row.groups).size === row.groups.length &&
        row.groups.every(
          (g: unknown) =>
            typeof g === "string" &&
            Object.hasOwn(catalog, g) &&
            allowedGroup(rule, g) &&
            catalog[g].includes(row.subject),
        ),
    )
  );
}
export function makeCourses(
  groups: Record<string, string[]>,
  staff: { id: string; choices: Preference[]; rule: StaffRule }[],
): Course[] {
  return Object.entries(groups).flatMap(([group, subjects]) =>
    subjects.map((subject) => {
      const candidates = staff
        .map((t) => ({
          ...t,
          rank: t.choices.findIndex(
            (p) =>
              p.groups.includes(group) &&
              subjectKey(p.subject) === subjectKey(subject),
          ),
        }))
        .filter(
          (t) =>
            t.rank >= 0 &&
            allowedGroup(t.rule, group) &&
            subjectAllowed(t.rule, subject),
        )
        .sort((a, b) => a.rank - b.rank);
      return {
        group,
        subject,
        eligible: candidates.filter((t) => t.rule !== "cover").map((t) => t.id),
        coverOnly: staff
          .filter(
            (t) =>
              t.rule === "cover" &&
              (!t.choices.some((p) => p.groups.length) ||
                candidates.some((c) => c.id === t.id)),
          )
          .map((t) => t.id),
      };
    }),
  );
}
export function dailyLoads(duties: Duty[]) {
  const loads = new Map<string, number>();
  for (const d of duties)
    if (d.teacher)
      loads.set(d.teacher, (loads.get(d.teacher) || 0) + d.periods / 6);
  return loads;
}

// Keep a multi-period subject together. For single periods, find an augmenting
// path to the least-loaded reachable teacher, moving unlocked duties as needed.
export function allocate(
  courses: Course[],
  count: number,
  edits: Duty[] = [],
  limits: Limits = {},
): Duty[] {
  const cap = (id: string) => Math.min(count, limits[id] ?? count);
  const tasks = courses.map((c) => {
    const old = edits.find(
      (d) => d.group === c.group && d.subject === c.subject,
    );
    const valid = old && c.eligible.includes(old.teacher);
    return {
      c,
      old,
      duty: {
        group: c.group,
        subject: c.subject,
        periods: old?.periods && old.periods % 6 === 0 ? old.periods : 6,
        room: old?.room ?? "",
        teacher: "",
        locked: !!old?.locked,
      } as Duty,
      prior: valid ? old.teacher : "",
    };
  });
  const load = new Map<string, number>();
  const assigned = new Map<string, Set<(typeof tasks)[number]>>();
  const size = (id: string) => load.get(id) || 0;
  function assign(t: (typeof tasks)[number], id: string) {
    const prev = t.duty.teacher,
      n = t.duty.periods / 6;
    if (prev) {
      load.set(prev, size(prev) - n);
      assigned.get(prev)?.delete(t);
    }
    t.duty.teacher = id;
    if (id) {
      load.set(id, size(id) + n);
      if (!assigned.has(id)) assigned.set(id, new Set());
      assigned.get(id)!.add(t);
    }
  }
  const order = [...tasks].sort(
    (a, b) => a.c.eligible.length - b.c.eligible.length,
  );
  for (const t of order) if (t.duty.locked && t.prior) assign(t, t.prior);
  const heavy = order.filter((t) => !t.duty.locked && t.duty.periods > 6);
  const singles = order.filter((t) => !t.duty.locked && t.duty.periods === 6);
  const cost = (id: string) =>
    size(id) + (limits[id] !== undefined ? count : 0);
  function fill() {
    for (const first of singles) {
      const queue = [first],
        parent = new Map<string, typeof first>();
      let best = "";
      for (const t of queue) {
        const options = t.prior ? [t.prior, ...t.c.eligible] : t.c.eligible;
        for (const id of options) {
          if (parent.has(id)) continue;
          parent.set(id, t);
          if (size(id) < cap(id) && (!best || cost(id) < cost(best))) best = id;
          for (const other of assigned.get(id) || [])
            if (!other.duty.locked && other.duty.periods === 6)
              queue.push(other);
        }
      }
      while (best) {
        const t = parent.get(best)!;
        const prev = t.duty.teacher;
        assign(t, best);
        best = prev;
      }
    }
  }
  if (!heavy.length) {
    fill();
    return tasks.map((t) => t.duty);
  }
  let best: string[] = [],
    score = Infinity,
    budget = Math.max(
      1,
      Math.min(160, Math.floor(1200000 / (tasks.length ** 2 + 1))),
    );
  function search(i: number) {
    if (!budget) return;
    if (i === heavy.length) {
      budget--;
      fill();
      const penalty =
        tasks.filter((t) => !t.duty.teacher).length * 1e7 +
        [...load].reduce(
          (sum, [id, n]) =>
            sum + n * n + (limits[id] !== undefined ? 2 * n * count : 0),
          0,
        );
      if (penalty < score) {
        score = penalty;
        best = tasks.map((t) => t.duty.teacher);
      }
      for (const s of singles) assign(s, "");
      return;
    }
    const t = heavy[i];
    const candidates = t.c.eligible
      .filter((id) => size(id) + t.duty.periods / 6 <= cap(id))
      .sort(
        (a, b) =>
          cost(a) - cost(b) || Number(b === t.prior) - Number(a === t.prior),
      );
    for (const id of candidates.length ? candidates : [""]) {
      assign(t, id);
      search(i + 1);
      assign(t, "");
      if (!budget) break;
    }
  }
  search(0);
  return tasks.map((t, i) => ({ ...t.duty, teacher: best[i] || "" }));
}
export function verifyCourses(
  courses: Course[],
  plan: Plan,
  excluded: string[],
  limits: Limits = {},
) {
  for (const [id, n] of dailyLoads(plan.duties))
    if (n > (limits[id] ?? plan.count)) return false;
  if (
    !Array.isArray(excluded) ||
    plan.breakMinutes < 10 ||
    plan.breakMinutes > 20 ||
    plan.breakAfter >= plan.count
  )
    return false;
  const left = new Map(courses.map((c) => [c.group + "|" + c.subject, c]));
  for (const d of plan.duties) {
    const key = d.group + "|" + d.subject;
    if (
      typeof d.teacher !== "string" ||
      !left.get(key)?.eligible.includes(d.teacher)
    )
      return false;
    left.delete(key);
  }
  for (const key of excluded) if (!left.delete(key)) return false;
  return !left.size;
}
