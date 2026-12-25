"use client";

import { flushSync } from "react-dom";
import { useMemo, useState } from "react";
import { Download, Printer, ChevronLeft, MoveHorizontal } from "lucide-react";
import { CustomSelect } from "@/components/CustomSelect";
import { BASE_CLASS_ORDER } from "@/lib/constants";
import { days, time, repeatsDaily, swapDaily, type Week, type Lesson } from "@/lib/timetable";
import "./TimetableGrid.css";
import Image from "next/image";

type Props = {
  week: Week;
  names: Record<string, string>;
  session: string;
  monitor?: boolean;
  student?: boolean;
  edit?: (w: Week) => void;
};

export default function TimetableGrid({ week, names, monitor, student, session, edit }: Props) {
  const [printing, setPrinting] = useState(false);
  const [scope, setScope] = useState("");
  const [day, setDay] = useState(() => {
    const today = new Date(Date.now() + 19800000).getUTCDay();
    return today ? today - 1 : 0;
  });
  const [picked, setPicked] = useState<Lesson>();
  const { plan, lessons } = week;
  const { duties, count } = plan;
  const { groups, teachers, slots } = useMemo(() => {
    const actual = [...new Set(duties.map(d => d.group))];
    const groups = BASE_CLASS_ORDER.flatMap(base => {
      const sections = actual.filter(g => g.split(" ")[0] === base).sort();
      return sections.length ? sections : [base];
    });
    for (const g of actual) if (!groups.includes(g)) groups.push(g);
    const slots = new Map<string, Lesson>();
    for (const l of lessons) {
      const d = duties[l.duty];
      slots.set(d.group + "|" + l.slot, l);
      slots.set("t:" + d.teacher + "|" + l.slot, l);
    }
    return { groups, teachers: [...new Set(duties.map(d => d.teacher))], slots };
  }, [duties, lessons]);
  if (!duties.length) return <p className="p-3 text-sm">No assigned periods for this profile yet.</p>;
  const options = [
    { value: "all", label: "All classes", badge: "Master" },
    ...groups.map(value => ({ value, label: value, badge: "Class" })),
    ...teachers.map(t => ({ value: "t:" + t, label: names[t] || "Teacher", badge: "Staff" })),
  ];
  const current = monitor ? options.find(o => o.value === scope)?.value || "all"
    : student ? duties[0].group : "t:" + duties[0].teacher;
  const master = current === "all";
  const staff = current.startsWith("t:");
  const title = master ? "All classes" : staff ? names[current.slice(2)] || "Teacher" : current;
  const periods = Array.from({ length: count }, (_, i) => i);
  const columns = [...periods];
  if (plan.breakMinutes && plan.breakAfter < count) columns.splice(plan.breakAfter, 0, -1);
  const lunch = time(plan, plan.breakAfter - 1).slice(-5) + "–" + time(plan, plan.breakAfter).slice(0, 5);
  const fixed = repeatsDaily(week);
  const pages = fixed ? ["Monday–Saturday"] : master ? days : ["Weekly timetable"];
  const rows = master ? groups : fixed ? ["Mon–Sat"] : days;
  const status = edit ? "Private draft" : "Published";
  const selected = picked && lessons.includes(picked) ? picked : undefined;
  function switchTo(value: string) {
    setScope(value);
    setPicked(undefined);
  }
  function cell(row: number, date: number, period: number) {
    const group = master ? groups[row] : current;
    const l = slots.get(group + "|" + ((master ? date : row) * count + period));
    const d = l && duties[l.duty];
    const detail = d && [staff ? d.group : names[d.teacher], d.room && "Room " + d.room].filter(Boolean).join(" · ");
    const subject = d?.subject || (duties.some(x => x.group === group) || staff ? "Free" : "Unscheduled");
    return { l, detail, subject };
  }
  function download() {
    const data = [["Session", "Status", "Day", staff ? "Teacher" : "Class",
      ...columns.map(i => i < 0 ? "Lunch " + lunch : "P" + (i+1) + " " + time(plan, i))]];
    pages.forEach((date, index) => rows.forEach((row, r) => {
      data.push([session, status, fixed ? pages[0] : master ? date : row, master ? row : title, ...columns.map(i => {
        if (i < 0) return "Lunch";
        const { subject, detail } = cell(r, index, i);
        return [subject, detail].filter(Boolean).join(" · ");
      })]);
    }));
    const csv = data.map(row => row.map(text => {
      const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"','""') + '"';
    }).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], {type:"text/csv;charset=utf-8"}));
    const a = document.createElement("a");
    a.href = url;
    a.download = ["EMPHSS",session,title,status].join("-").replace(/[^a-z0-9-]+/gi,"_")+".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function swap(dest: number) {
    if (!selected || !edit) return;
    if(fixed){edit(swapDaily(week,selected,dest)); setPicked(undefined);return;}
    const other = slots.get(duties[selected.duty].group + "|" + dest);
    edit({ plan, lessons: lessons.map(l => l === selected ? {...l, slot:dest}
      : l === other ? {...l, slot:selected.slot} : l) });
    setPicked(undefined);
  }

  function table(date: number, printing = false) {
    return <table className="emphss-tt-grid" aria-label={title+" · "+pages[date]}>
      <thead><tr>
        <th scope="col">{master ? "Class" : "Day"}</th>
        {columns.map(i => <th scope="col" key={i}>
          {i < 0 ? "Lunch" : "P" + (i+1)}
          <small>{i < 0 ? lunch : time(plan,i)}</small>
        </th>)}
      </tr></thead>
      <tbody>{rows.map((row,r) => <tr key={row}>
        <th scope="row">{master && !printing ?
          <button type="button" onClick={()=>switchTo(row)}>{row.replace(" (Section ", " (")}</button>
          : !printing && !master && !fixed ? <><span className="sm:hidden">{row.slice(0,3)}</span><span className="hidden sm:inline">{row}</span></> : row.replace(" (Section ", " (")}</th>
        {columns.map(i => {
          if (i < 0) return r ? null : <td key={i} rowSpan={rows.length} className="emphss-tt-lunch"><span>Lunch · {plan.breakMinutes} min</span></td>;
          const {l,subject,detail} = cell(r,date,i);
          const content = l ? <><b title={subject}>{subject==="IP (Information Practice)"?"IP":subject}</b><small>{detail}</small></> : <span className="emphss-tt-empty">{subject}</span>;
          return <td key={i}>{edit && l && !printing ?
            <button type="button" aria-pressed={selected===l} onClick={()=>setPicked(selected===l?undefined:l)}>{content}</button> : content}</td>;
        })}
      </tr>)}</tbody>
    </table>;
  }
  function printWeek() {
    flushSync(() => setPrinting(true));
    const area = document.createElement("div");
    area.className = "emphss-tt-paper";
    const source = document.getElementById(edit ? "draft-week-print" : "published-week-print");
    setPrinting(false);
    if (!source) return;
    const oldTitle = document.title;
    area.append(...Array.from(source.children, child => child.cloneNode(true)));
    document.body.append(area);
    document.title = "EMPHSS - " + title + " - " + session + " - " + status;
    const cleanup = () => { area.remove(); document.title = oldTitle; };
    window.addEventListener("afterprint",cleanup,{once:true});
    window.print();
  }
  return <div className="emphss-tt-root">
    <div className="emphss-tt-actions">
      {monitor ? <div className="flex min-w-0 items-center gap-1">
        {!master && <button type="button" className="emphss-tt-back" onClick={()=>switchTo("all")} aria-label="All classes"><ChevronLeft size={16}/></button>}
        <CustomSelect ariaLabel="Class or teacher" size="sm" value={current} options={options} onChange={switchTo}/>
      </div> : <strong>{title} · {fixed?"Mon–Sat":"Weekly timetable"}</strong>}
      <div className="emphss-tt-tools">
        <button type="button" onClick={download}><Download size={14}/>Download CSV</button>
        <button type="button" onClick={printWeek}><Printer size={14}/>Print / Save PDF</button>
      </div>
    </div>
    {master && !fixed && <div className="emphss-tt-days">{days.map((d,i) =>
      <button key={d} type="button" aria-pressed={day===i} onClick={()=>{setDay(i);setPicked(undefined)}}>
        {d.slice(0,3)}<span className="hidden sm:inline">{d.slice(3)}</span>
      </button>)}</div>}
    {master && <p className="emphss-tt-tip">{fixed?"Monday–Saturday · Same periods every day":"Select a class to see its full week."}</p>}
    {selected && edit && <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-2 text-xs font-bold">
      Move {duties[selected.duty].group} · {duties[selected.duty].subject} to
      <div className="w-36"><CustomSelect ariaLabel="Move period" value={String(selected.slot)} size="sm"
        options={fixed?periods.map(i=>({value:String(i),label:"P"+(i+1)+" · "+time(plan,i)})):days.flatMap((d,j)=>periods.map(i=>({value:String(j*count+i),label:d.slice(0,3)+" · P"+(i+1)})))}
        onChange={val=>swap(Number(val))}/></div>
      <button type="button" onClick={()=>setPicked(undefined)}>Cancel</button>
    </div>}
    <div className="emphss-tt-scroll" tabIndex={0} role="region" aria-label="Schedule">
      {table(master&&!fixed?day:0)}
    </div>
    <p className="emphss-tt-swipe"><MoveHorizontal size={15}/> Swipe to see more periods</p>
    {printing && <div hidden id={edit ? "draft-week-print" : "published-week-print"}>
      {pages.map((date,i)=><section key={date} className={master ? "emphss-tt-daily" : "emphss-tt-weekly"}>
        <header><Image src="/emphss-logo.png" width={60} height={60} loading="eager" unoptimized alt=""/>
          <div><strong>English Medium Public Higher Secondary School</strong>
          <div>Bawli · {session} · {status} · {title}</div></div><b>{date}</b>
        </header>
        {table(i,true)}
      </section>)}
    </div>}
  </div>;
}
