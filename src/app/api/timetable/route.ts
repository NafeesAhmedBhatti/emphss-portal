import { getSession, getStudentSession } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import {
  getAuthorizedTeacher,
  hasSchoolWideMonitoringAccess,
} from "@/lib/teacher-authz";
import {getSubjectsForClass} from "@/lib/constants";
import { fetchR2Object, putPrivateJson } from "@/lib/r2-storage";
import {
  checkWeek,
  enabled,
  allocate,verifyCourses,
  substitutes, repeatsDaily, dailyCount, timetableSubjects, subjectKey,
  type Week,
  type Course,
} from "@/lib/timetable";
export const dynamic = "force-dynamic";
type Store = { excluded?:string[]; draft?: Week; published?: Week; publishedAt?: string };
async function read(key: string) {
  const res = await fetchR2Object(key);
  if (res?.status === 404) return { version: "initial", state: {} as Store };
  const version = res?.headers.get("etag");
  if (!res?.ok || !version) throw Error("Storage unavailable");
  const state: Store = await res.json();
  if (state.published) checkWeek(state.published);
  if (state.draft) checkWeek(state.draft);
  return { version, state };
}
const denied = () => privateJson({ error: "Access denied." }, { status: 403 });
const unavailable = () =>
  privateJson(
    { error: "Timetable storage unavailable. Retry shortly." },
    { status: 503 },
  );
const settings = () =>
  prisma.schoolSettings.findUniqueOrThrow({
    where: { id: "main" },
    select: {
      currentSession: true,
      sessionVersion: true,
      salarySchoolStart: true,
      salarySchoolEnd: true,
    },
  });
// Locked by stable account ID, independent of editable classes and designations.
const foundation=new Set(["cmwym6hoj0000jr08efhubb0v","cmwyn2ijo000mjw07hutklvj9","cmwyn8ik6000bjv08999k849r"]);
const primary=new Set(["cmwxp69g60000jx08ng4ykxg8","cmwydwvh70000jv08khq152nc","cmwyehqpb000ejw088jslemo9"]);
function permits(id:string,classes:string,group:string,subject:string){
 const base=group.split(" ")[0];
 const early=["Nursery","LKG","UKG"].includes(base);
 const junior=["1st","2nd","3rd"].includes(base);
 if(foundation.has(id))return early;
 if(primary.has(id))return junior;
 if(id==="cmwym9zt1000kl507yl738iqr")return early||group==="3rd (Section B)";
 if(id==="cmwx3uav60000ku08sv5wejf5")return /^(11th|12th) /.test(group)&&subject==="Chemistry";
 const grades=classes.split(",").map(c=>c.trim().split(" ")[0]);
 if(early)return grades.includes(base);
 if(junior)return grades.some(g=>["1st","2nd","3rd"].includes(g));
 if(["11th","12th"].includes(base))return grades.some(g=>["11th","12th"].includes(g));
 return grades.some(g=>/^([4-9]|10)th$/.test(g)) || classes==="Awaiting timetable";
}
async function profile(){
 const [staff,students]=await Promise.all([
  prisma.teacher.findMany({where:{isActive:true},select:{id:true,fullName:true,classesTaught:true,subjects:true},orderBy:{teacherCode:"asc"}}),
  prisma.student.findMany({where:{status:"Active"},select:{currentClass:true,subjects:true},orderBy:{currentClass:"asc"}})
 ]);
 const courses:Course[]=[];
 for(const group of new Set(students.map(s=>s.currentClass))){
   const chosen=new Set(students.filter(s=>s.currentClass===group).flatMap(s=>s.subjects.split(",").map(subjectKey)).filter(Boolean));
   for(const subject of timetableSubjects(group,getSubjectsForClass(group),chosen)){
     const eligible=staff.map(t=>({t,rank:t.subjects.split(",").map(subjectKey).slice(0,2).indexOf(subjectKey(subject))}))
       .filter(({t,rank})=>rank>=0&&permits(t.id,t.classesTaught,group,subject))
       .sort((a,b)=>a.rank-b.rank).map(({t})=>t.id);
     courses.push({group,subject,eligible});
   }
 }
 return {courses,names:Object.fromEntries(staff.map(t=>[t.id,t.fullName]))};
}
const keyFor = (s: string) => "private/timetable-" + s + ".json";
export async function GET(req: Request) {
  try {
    const s = await settings(),
      session = s.currentSession;
    const studentMode = new URL(req.url).searchParams.get("view") === "student";
    const auth = studentMode ? null : await getSession();
    const ctx =
      auth && auth.v === s.sessionVersion
        ? await getAuthorizedTeacher(auth)
        : null;
    const student = studentMode ? await getStudentSession() : null;
    const pupil =
      student &&
      (await prisma.student.findFirst({
        where: {
          id: student.studentId,
          referenceId: student.referenceId,
          status: "Active",
          portalAccessRevoked: false,
        },
        select: { currentClass: true },
      }));
    if (!pupil && !ctx) return denied();
    if (!enabled(session))
      return ctx?.isAdmin ? privateJson({ session, closed: true }) : denied();
    const admin = !!ctx?.isAdmin,
      monitor = !!ctx && hasSchoolWideMonitoringAccess(ctx);
    const { state, version } = await read(keyFor(session));
    if (!admin && !state.published) return privateJson({ session });
    const { names,courses } = await profile();
    const excluded=(state.excluded||[]).filter(key=>courses.some(c=>key===c.group+"|"+c.subject));
    const week = state.published;
    const today = new Date(Date.now() + 19800000), date = today.toISOString().slice(0,10);
    const [absent,entries]=week && today.getUTCDay() ? await Promise.all([
      prisma.teacherLeave.findMany({
        where:{status:"Approved",fromDate:{lte:date},toDate:{gte:date}},
        select:{teacherId:true}
      }),
      prisma.teacherSalaryAdjustment.findMany({
        where:{entryDate:date,kind:{in:["FULL_DAY","HALF_DAY","LATE_ENTRY"]}},
        select:{teacherId:true,kind:true,departureTime:true}
      })
    ]):[[],[]];
    const cover=week && (absent.length || entries.length)
      ? substitutes(week,absent.map(a=>a.teacherId),courses,entries,today.getUTCDay()-1):[];
    const todayDuties=week ? cover.map(l=>{
      const d=week.plan.duties[l.duty];
      return {period:l.slot%week.plan.count,group:d.group,subject:d.subject,original:d.teacher,cover:l.cover};
    }):[];
    if (!monitor && week) {
      const plan = week.plan;
      const chosen = plan.duties.filter((d) =>
        pupil ? d.group === pupil.currentClass : d.teacher === ctx?.teacher?.id,
      );
      const lessons = week.lessons.flatMap((l) => {
        const duty = chosen.indexOf(plan.duties[l.duty]);
        return duty < 0 ? [] : [{ ...l, duty }];
      });
      const visible=todayDuties.filter(d=>pupil ? d.group===pupil.currentClass : d.cover===ctx?.teacher?.id);
      return privateJson({
        session, date,
        changes:visible.map(d=>({period:d.period,group:d.group,subject:d.subject,name:d.cover?names[d.cover]:null})),
        publishedAt: state.publishedAt,
        published: { plan: { ...plan, duties: chosen }, lessons },
        names: Object.fromEntries(
          chosen.map((d) => [d.teacher, names[d.teacher] || "Staff"]),
        ),
      });
    }
    return privateJson({
      session,
      admin,
      monitor,
      names,
      published: week,
      publishedAt: state.publishedAt,
      date,changes:todayDuties.map(d=>({...d,name:d.cover?names[d.cover]:null})),
      ...(admin
        ? {
            version,
            draft: state.draft,
            courses,excluded,
            duties:allocate(courses.filter(c=>!excluded.includes(c.group+"|"+c.subject)),state.draft?.plan.count||dailyCount(courses),state.draft?.plan.duties),
            start: s.salarySchoolStart,
            end: s.salarySchoolEnd,
          }
        : {}),
    });
  } catch {
    return unavailable();
  }
}
export async function PUT(req: Request) {
  const a = await getSession();
  if (!verifySameOrigin(req) || a?.role !== "admin") return denied();
  const s = await settings(),
    session = s.currentSession;
  if (a.v !== s.sessionVersion || !enabled(session)) return denied();
  const data = await req.json().catch(() => null);
  if (
    data?.session !== session ||
    !["draft", "publish", "withdraw"].includes(data?.action) ||
    JSON.stringify(data).length > 500000
  )
    return privateJson({ error: "Check session or refresh." }, { status: 400 });
  const stale = () =>
    privateJson(
      { error: "Timetable or assignments changed. Reload and review." },
      { status: 409 },
    );
  try {
    const key = keyFor(session);
    const { state, version } = await read(key);
    if (version !== data.version) return stale();
    if (data.action === "withdraw") {
      delete state.published;
      delete state.publishedAt;
    } else {
      const w: Week = data.week;
      try {
        checkWeek(w);
      } catch {
        return privateJson(
          { error: "Invalid or conflicting timetable." },
          { status: 400 },
        );
      }
      if(!repeatsDaily(w))return privateJson({error:"All six days must have the same timetable."},{status:400});
      const { courses } = await profile();
      if(!verifyCourses(courses,w.plan,data.excluded))return stale();
      state.excluded=data.excluded;
      const { start, end, length, count, breakAfter, breakMinutes } = w.plan;
      const clean: Week = {
        plan: {
          fit: w.plan.fit === true,
          start,
          end,
          length,
          count,
          breakAfter,
          breakMinutes,
          duties: w.plan.duties.map(
            ({ teacher, subject, group, periods, room }) => ({
              teacher,
              subject,
              group,
              periods,
              room,
            }),
          ),
        },
        lessons: w.lessons.map(({ slot, duty }) => ({ slot, duty })),
      };
      state.draft = clean;
      if (data.action === "publish") {
        state.published = clean;
        state.publishedAt = new Date().toISOString();
      }
    }
    if ((await settings()).currentSession !== session) return stale();
    const res = await putPrivateJson(
      key,
      state,
      version === "initial" ? null : version,
    );
    if ([409, 412].includes(res.status)) return stale();
    return res.ok ? privateJson({ ok: true }) : unavailable();
  } catch {
    return unavailable();
  }
}
