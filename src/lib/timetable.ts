export type Duty = {
  group: string;
  subject: string;
  teacher: string;
  periods: number;
  room: string;
};
export type Plan = {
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
  /^\d{4}-\d\d$/.test(session) && session >= "2027-28";
export const identity = (d: Duty) => [d.group, d.subject, d.teacher].join("|");
function minutes(s: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw Error("Check school hours.");
  return Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
}
export function time(p: Plan, i: number) {
  const t =
    minutes(p.start) + p.length * i + (i >= p.breakAfter ? p.breakMinutes : 0);
  const fmt = (v: number) =>
    String(Math.floor(v / 60)).padStart(2, "0") +
    ":" +
    String(v % 60).padStart(2, "0");
  return fmt(t) + "–" + fmt(t + p.length);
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
// Colour class–teacher edges with weekly slots. A two-colour alternating
// path frees a common slot even when both teacher and class are nearly full.
export function generate(plan: Plan): Week {
  const load = validate(plan),
    n = plan.count,
    size = n * 6,
    duties = plan.duties;
  const items = duties.flatMap((d, i) =>
    Array.from({ length: d.periods }, (_, r) => ({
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
      const week = { plan, lessons };
      checkWeek(week);
      return week;
    }
  }
  throw Error(
    "No safe slot found for " + conflict + ". Check the room or weekly load.",
  );
}
export function substitutes(w: Week, absent: string[]) {
  const busy = new Set(
    w.lessons.map((l) => l.slot + "|" + w.plan.duties[l.duty].teacher),
  );
  return w.lessons
    .filter((l) => absent.includes(w.plan.duties[l.duty].teacher))
    .map((l) => {
      const d = w.plan.duties[l.duty];
      const options = [
        ...new Set(
          w.plan.duties
            .filter(
              (x) =>
                x.subject === d.subject &&
                !absent.includes(x.teacher) &&
                !busy.has(l.slot + "|" + x.teacher),
            )
            .map((x) => x.teacher),
        ),
      ];
      if (options.length) busy.add(l.slot + "|" + options[0]);
      return { ...l, cover: options[0] || null };
    });
}

export type Course = {group:string;subject:string;eligible:string[]};
export function allocate(courses:Course[], count:number, edits:Duty[]=[]):Duty[]{
 const loads=new Map<string,number>();
 const capacity=6*count;
 const targets=courses.map(c=>{
   const old=edits.find(d=>d.group===c.group&&d.subject===c.subject);
   const size=courses.filter(x=>x.group===c.group).length;
   return {...c,periods:old?.periods??Math.min(6,Math.floor(capacity/size)),room:old?.room??""};
 });
 // Schedule the subjects with fewest alternatives first.
 const assigned=new Map<typeof targets[number],string>();
 for(const c of [...targets].sort((a,b)=>a.eligible.length-b.eligible.length||b.periods-a.periods)){
   const teacher=c.eligible.filter(id=>(loads.get(id)||0)+c.periods<=capacity)
     .sort((a,b)=>(loads.get(a)||0)-(loads.get(b)||0))[0]||"";
   assigned.set(c,teacher);
   if(teacher)loads.set(teacher,(loads.get(teacher)||0)+c.periods);
 }
 return targets.map(({group,subject,periods,room},i)=>({group,subject,periods,room,teacher:assigned.get(targets[i])!}));
}
export function verifyCourses(courses:Course[],plan:Plan,excluded:string[]){
 if(!Array.isArray(excluded)||plan.breakMinutes<10||plan.breakMinutes>20||plan.breakAfter>=plan.count)return false;
 const left=new Map(courses.map(c=>[c.group+"|"+c.subject,c]));
 for(const d of plan.duties){
   const key=d.group+"|"+d.subject;
   if(!left.get(key)?.eligible.includes(d.teacher))return false;
   left.delete(key);
 }
 for(const key of excluded)if(!left.delete(key))return false;
 return !left.size;
}
