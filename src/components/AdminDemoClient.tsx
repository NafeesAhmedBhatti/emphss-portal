"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Award,
  Bell,
  Bus,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Command,
  CreditCard,
  Download,
  FileCheck2,
  Filter,
  LayoutDashboard,
  type LucideIcon,
  Menu,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";

type DemoSection =
  | "overview"
  | "students"
  | "admissions"
  | "teachers"
  | "leaves"
  | "awards"
  | "notices"
  | "promotion";

const INITIAL_STUDENTS = [
  {
    id: "1",
    refId: "EMPHSS-014",
    name: "Aarav Sharma",
    father: "Rajesh Sharma",
    cls: "Class 8th",
    roll: 1,
    transport: "Saj A",
    mode: "School Transport",
    feeStatus: "Paid upto Dec",
    due: 0,
    attendance: "96%",
  },
  {
    id: "2",
    refId: "EMPHSS-079",
    name: "Mohd Fezan",
    father: "Zamurd Hussain",
    cls: "Class 10th",
    roll: 1,
    transport: "Local",
    mode: "Local",
    feeStatus: "₹3,000 Due (2 mo)",
    due: 3000,
    attendance: "91%",
  },
  {
    id: "3",
    refId: "EMPHSS-211",
    name: "Rashida Kouser",
    father: "Mohd Arif",
    cls: "Class 10th",
    roll: 2,
    transport: "Bhatian",
    mode: "School Transport",
    feeStatus: "Paid upto Dec",
    due: 0,
    attendance: "98%",
  },
  {
    id: "4",
    refId: "EMPHSS-305",
    name: "Zoya Mirza",
    father: "Tariq Mirza",
    cls: "Class 4th",
    roll: 4,
    transport: "Lah",
    mode: "School Transport",
    feeStatus: "Paid upto Dec",
    due: 0,
    attendance: "94%",
  },
  {
    id: "5",
    refId: "EMPHSS-318",
    name: "Hamza Tariq",
    father: "Tariq Mahmood",
    cls: "Class 5th",
    roll: 7,
    transport: "Dodasan",
    mode: "School Transport",
    feeStatus: "₹1,500 Due (1 mo)",
    due: 1500,
    attendance: "89%",
  },
];

const INITIAL_LEAVES = [
  {
    id: "l1",
    name: "Rozeena Akhter",
    role: "Teaching Faculty",
    code: "EMPHSS-T12",
    date: "17-12-2026",
    type: "Emergency Leave (1 Day)",
    reason: "Urgent family medical appointment in Rajouri.",
    status: "Pending" as "Pending" | "Approved" | "Rejected",
  },
  {
    id: "l2",
    name: "Ashfaq Hussain",
    role: "Teaching Faculty",
    code: "EMPHSS-T04",
    date: "18-12-2026",
    type: "Casual Leave (1 Day)",
    reason: "Personal work at Tehsil office.",
    status: "Pending" as "Pending" | "Approved" | "Rejected",
  },
];

const NAV_GROUPS: {
  title: string;
  items: { id: DemoSection; label: string; icon: LucideIcon }[];
}[] = [
  {
    title: "Command Center",
    items: [
      { id: "overview" as const, label: "Overview", icon: LayoutDashboard },
      { id: "students" as const, label: "Students", icon: Users },
      { id: "admissions" as const, label: "Admissions", icon: UserPlus },
    ],
  },
  {
    title: "Faculty & Academics",
    items: [
      { id: "teachers" as const, label: "Teachers", icon: UserCheck },
      { id: "leaves" as const, label: "Leaves", icon: CalendarCheck2 },
      { id: "awards" as const, label: "Award Rolls", icon: ClipboardList },
      { id: "promotion" as const, label: "Promotion", icon: TrendingUp },
    ],
  },
  {
    title: "Communications",
    items: [{ id: "notices" as const, label: "Notices & Alerts", icon: Bell }],
  },
];

export default function AdminDemoClient() {
  const [section, setSection] = useState<DemoSection>("overview");
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [studentFilter, setStudentFilter] = useState<"all" | "due" | "transport" | "local">("all");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [drawerStudent, setDrawerStudent] = useState<(typeof INITIAL_STUDENTS)[0] | null>(null);
  const [drawerTab, setDrawerTab] = useState<"profile" | "fees" | "academics">("profile");
  const [leaves, setLeaves] = useState(INITIAL_LEAVES);
  const [admissionTab, setAdmissionTab] = useState<"pending" | "approved">("pending");
  const [noticeTitle, setNoticeTitle] = useState("Winter Timing Update (8:30 AM – 2:00 PM)");
  const [noticeBody, setNoticeBody] = useState(
    "All students and staff are informed that school timing from tomorrow will be 8:30 AM to 2:00 PM."
  );
  const [noticeAudience, setNoticeAudience] = useState("All Students & Parents");
  const [promoStep, setPromoStep] = useState<1 | 2 | 3>(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((p) => !p);
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
        setDrawerStudent(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filteredStudents = useMemo(() => {
    return INITIAL_STUDENTS.filter((s) => {
      if (studentFilter === "due" && s.due === 0) return false;
      if (studentFilter === "transport" && s.mode !== "School Transport") return false;
      if (studentFilter === "local" && s.mode !== "Local") return false;
      const q = studentSearch.trim().toLowerCase();
      if (q && !`${s.name} ${s.father} ${s.refId} ${s.cls} ${s.transport}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [studentFilter, studentSearch]);

  const pendingLeavesCount = leaves.filter((l) => l.status === "Pending").length;

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] pb-24 text-slate-900 md:pb-8">
      {/* Top Demo Strip */}
      <div className="flex items-center justify-center gap-2 bg-amber-400 px-4 py-1.5 text-[11px] font-extrabold text-[#0F2942]">
        <Sparkles className="h-3.5 w-3.5" />
        <span>NEXT-GEN BENTO + COMMAND PALETTE UI/UX DEMO • Press Ctrl+K or tap Search</span>
      </div>

      {toast && (
        <div className="fixed top-14 right-4 z-50 flex items-center gap-2 rounded-2xl bg-[#0F2942] px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-xl ring-1 ring-amber-400/30">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      <div className="mx-auto flex max-w-[1440px] items-start">
        {/* Desktop Full-Height Dark Navy Executive Sidebar */}
        <aside className="sticky top-0 hidden min-h-screen w-64 shrink-0 flex-col justify-between bg-[#0F2942] px-4 py-6 text-white md:flex">
          <div className="space-y-6">
            <div className="flex items-center gap-3 px-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 font-heading text-sm font-black text-[#0F2942]">
                EP
              </div>
              <div>
                <p className="font-heading text-base font-extrabold tracking-tight text-white">
                  EMPHSS BAWLI
                </p>
                <p className="text-[10.5px] font-bold text-amber-300">
                  Admin Command • 2026-27
                </p>
              </div>
            </div>

            <nav className="space-y-5">
              {NAV_GROUPS.map((grp) => (
                <div key={grp.title} className="space-y-1">
                  <p className="px-3 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">
                    {grp.title}
                  </p>
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSection(item.id)}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-bold transition-all ${
                          active
                            ? "bg-amber-400 text-[#0F2942] shadow-md"
                            : "text-slate-200 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className={`h-4 w-4 ${active ? "text-[#0F2942]" : "text-amber-300"}`} />
                          <span>{item.label}</span>
                        </span>
                        {item.id === "leaves" && pendingLeavesCount > 0 && (
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${active ? "bg-[#0F2942] text-amber-300" : "bg-rose-500 text-white"}`}>
                            {pendingLeavesCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/8 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-amber-300 font-extrabold">
              <Command className="h-3.5 w-3.5" />
              <span>Shortcut: Ctrl + K</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
              Jump to any student, teacher, or quick action instantly.
            </p>
          </div>
        </aside>

        {/* Main Content Canvas */}
        <main className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
          {/* Top Command Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-xs">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex min-w-[210px] flex-1 items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-semibold text-slate-500 transition-colors hover:border-[#0F2942]/40 hover:bg-white sm:max-w-md"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <span>Quick jump to student, teacher, or action...</span>
              </span>
              <kbd className="hidden rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-500 sm:inline">
                Ctrl K
              </kbd>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSection("students")}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100 sm:inline-flex"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Directory</span>
              </button>
              <button
                type="button"
                onClick={() => setSection("notices")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 shadow-xs hover:bg-[#163B5E]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Dispatch Alert</span>
              </button>
            </div>
          </div>

          {/* Mobile Drawer Menu */}
          {mobileMenuOpen && (
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#0F2942] p-3 text-white shadow-lg md:hidden">
              {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold ${
                      active ? "bg-amber-400 text-[#0F2942]" : "bg-white/10 text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* ==================== OVERVIEW: BENTO GRID ==================== */}
          {section === "overview" && (
            <div className="space-y-5">
              {/* Top Bento Row: Executive Summary + Live Ring */}
              <div className="grid gap-4 lg:grid-cols-12">
                {/* Left 8 Cols: Navy Command Card + 4 Mini Stats */}
                <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133556] to-[#091C2E] p-5 text-white shadow-md lg:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        LIVE SCHOOL PULSE • SESSION 2026-27
                      </span>
                      <h1 className="font-heading mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">
                        EMPHSS Administration Command
                      </h1>
                      <p className="mt-0.5 text-xs text-slate-300">
                        Everything at a glance — approve leaves inline, inspect students in a drawer, or jump with Ctrl+K.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => showToast("Student CSV Export Ready!")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-[#0F2942] hover:bg-amber-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {[
                      { label: "Active Students", val: "423", sub: "12 Classes", go: "students" as const },
                      { label: "School Transport", val: "316", sub: "9 Bus Routes", go: "students" as const },
                      { label: "Active Faculty", val: "23", sub: "PIN Verified", go: "teachers" as const },
                      { label: "Pending Leaves", val: String(pendingLeavesCount), sub: "Needs Review", go: "leaves" as const },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setSection(s.go)}
                        className="rounded-2xl border border-white/12 bg-white/8 p-3 text-left transition-colors hover:bg-white/15"
                      >
                        <p className="text-[10.5px] font-semibold text-slate-300">{s.label}</p>
                        <p className="font-heading mt-1 text-xl font-extrabold text-white">{s.val}</p>
                        <p className="mt-0.5 text-[10px] font-bold text-amber-300">{s.sub} →</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right 4 Cols: Wing Distribution SVG Ring */}
                <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-heading text-sm font-extrabold text-[#0F2942]">
                        Academic Wing Mix
                      </h2>
                      <p className="text-[11px] text-slate-500">423 Active Enrollment</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                      100% Active
                    </span>
                  </div>

                  <div className="my-3 flex items-center gap-4">
                    <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0 -rotate-90">
                      <circle cx="50" cy="50" r="38" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                      <circle cx="50" cy="50" r="38" fill="none" stroke="#0F2942" strokeWidth="12" strokeDasharray="130 239" />
                      <circle cx="50" cy="50" r="38" fill="none" stroke="#F59E0B" strokeWidth="12" strokeDasharray="65 239" strokeDashoffset="-130" />
                      <circle cx="50" cy="50" r="38" fill="none" stroke="#10B981" strokeWidth="12" strokeDasharray="44 239" strokeDashoffset="-195" />
                    </svg>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#0F2942]" />
                        <span className="font-bold text-slate-700">Primary / Middle (54%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                        <span className="font-bold text-slate-700">High &amp; Hr Sec (27%)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                        <span className="font-bold text-slate-700">Pre-Primary (19%)</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection("awards")}
                    className="w-full rounded-xl bg-slate-100 py-2 text-xs font-extrabold text-[#0F2942] hover:bg-slate-200"
                  >
                    Open Award Rolls &amp; Results →
                  </button>
                </div>
              </div>

              {/* Second Bento Row: Inline Leave Approvals + Live Activity Feed */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                        Inline Leave Approvals
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Approve or reject directly from Overview — no extra page needed
                      </p>
                    </div>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-rose-700">
                      {pendingLeavesCount} Pending
                    </span>
                  </div>

                  {leaves.map((lv) => (
                    <div
                      key={lv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0F2942]">
                          {lv.name} <span className="font-semibold text-slate-500">• {lv.date}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">{lv.type}</p>
                      </div>
                      {lv.status === "Pending" ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setLeaves((prev) =>
                                prev.map((x) => (x.id === lv.id ? { ...x, status: "Approved" } : x))
                              );
                              showToast(`Approved ${lv.name}'s leave`);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLeaves((prev) =>
                                prev.map((x) => (x.id === lv.id ? { ...x, status: "Rejected" } : x))
                              );
                              showToast(`Rejected ${lv.name}'s leave`);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                            lv.status === "Approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {lv.status}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                  <h3 className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Live School Activity Timeline
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    {[
                      { time: "10:15 AM", text: "Aaqib Abass recorded ₹4,500 fee payment (Class 8th)", dot: "bg-emerald-500" },
                      { time: "09:42 AM", text: "Khalid Latief issued Bonafide Certificate (Ref #EMP-2026-19)", dot: "bg-amber-500" },
                      { time: "09:10 AM", text: "2 new admission applications received for Class 1st & 5th", dot: "bg-[#0F2942]" },
                    ].map((act, idx) => (
                      <div key={idx} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                        <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${act.dot}`} />
                        <div>
                          <p className="font-bold text-[#0F2942]">{act.text}</p>
                          <p className="text-[10.5px] text-slate-400">{act.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== STUDENTS: REAL TABLE + BULK BAR + SLIDE-OVER DRAWER ==================== */}
          {section === "students" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "all" as const, label: "All (5)" },
                    { id: "due" as const, label: "Fee Due (2)" },
                    { id: "transport" as const, label: "Transport (4)" },
                    { id: "local" as const, label: "Local (1)" },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setStudentFilter(pill.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        studentFilter === pill.id
                          ? "bg-[#0F2942] text-amber-300"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Filter table..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-[#0F2942] sm:w-52"
                />
              </div>

              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#0F2942] px-4 py-2.5 text-xs text-white shadow-md">
                  <span className="font-extrabold text-amber-300">
                    {selectedIds.length} student(s) selected
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        showToast(`Fee reminder sent to ${selectedIds.length} parent(s)`);
                        setSelectedIds([]);
                      }}
                      className="rounded-xl bg-amber-400 px-3 py-1.5 font-extrabold text-[#0F2942]"
                    >
                      Send Fee Reminder
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="rounded-xl bg-white/15 px-3 py-1.5 font-bold"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* Desktop Table */}
              <div className="hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-extrabold tracking-wider text-slate-500 uppercase">
                    <tr>
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.length === filteredStudents.length && filteredStudents.length > 0}
                          onChange={(e) =>
                            setSelectedIds(e.target.checked ? filteredStudents.map((x) => x.id) : [])
                          }
                        />
                      </th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Class &amp; Roll</th>
                      <th className="px-4 py-3">Transport</th>
                      <th className="px-4 py-3">Fee Status</th>
                      <th className="px-4 py-3 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((s) => (
                      <tr key={s.id} className="transition-colors hover:bg-slate-50/90">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(s.id)}
                            onChange={() => toggleSelect(s.id)}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-extrabold text-[#0F2942]">{s.name}</p>
                          <p className="text-[11px] text-slate-500">S/o {s.father} • {s.refId}</p>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-700">
                          {s.cls} <span className="text-slate-400">#{s.roll}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {s.mode === "Local" ? "Local" : `Van: ${s.transport}`}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                              s.due > 0 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${s.due > 0 ? "bg-rose-500" : "bg-emerald-500"}`} />
                            {s.feeStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerStudent(s);
                              setDrawerTab("profile");
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-3 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-[#163B5E]"
                          >
                            Inspect <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Compact Cards */}
              <div className="space-y-2.5 md:hidden">
                {filteredStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setDrawerStudent(s);
                      setDrawerTab("profile");
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#0F2942]">
                        {s.name} <span className="text-xs font-semibold text-slate-500">#{s.roll}</span>
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {s.cls} • S/o {s.father}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                        s.due > 0 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {s.due > 0 ? `Due ₹${s.due}` : "Cleared"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ==================== ADMISSIONS / TEACHERS / LEAVES / STEPPER / NOTICES ==================== */}
          {section === "admissions" && (
            <div className="space-y-4">
              <div className="inline-flex gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
                <button
                  type="button"
                  onClick={() => setAdmissionTab("pending")}
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
                    admissionTab === "pending" ? "bg-[#0F2942] text-amber-300" : "text-slate-600"
                  }`}
                >
                  Pending Review (2)
                </button>
                <button
                  type="button"
                  onClick={() => setAdmissionTab("approved")}
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
                    admissionTab === "approved" ? "bg-[#0F2942] text-amber-300" : "text-slate-600"
                  }`}
                >
                  Approved (18)
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {["Hamza Tariq (Class 5th)", "Sana Kouser (Class 1st)"].map((app) => (
                  <div
                    key={app}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#0F2942]">{app}</p>
                      <p className="text-[11px] text-slate-500">Submitted Today • School Transport</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => showToast(`${app} approved & enrolled!`)}
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white"
                    >
                      {admissionTab === "pending" ? "Approve ✓" : "Enrolled"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(section === "teachers" || section === "leaves") && (
            <div className="grid gap-3 sm:grid-cols-2">
              {leaves.map((lv) => (
                <div key={lv.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-extrabold text-[#0F2942]">{lv.name}</p>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F2942]">
                      {lv.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{lv.type} • {lv.date}</p>
                  <p className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700">&ldquo;{lv.reason}&rdquo;</p>
                </div>
              ))}
            </div>
          )}

          {(section === "awards" || section === "promotion") && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setPromoStep(step as 1 | 2 | 3)}
                    className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
                      promoStep === step ? "bg-[#0F2942] text-amber-300" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    Step {step}: {step === 1 ? "Select Class" : step === 2 ? "Verify Marks / List" : "Confirm"}
                  </button>
                ))}
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 text-xs font-semibold text-slate-700">
                Guided Stepper View — Step {promoStep} active. Keeps the screen clean with zero visual clutter!
              </div>
            </div>
          )}

          {section === "notices" && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <h3 className="font-heading text-base font-extrabold text-[#0F2942]">
                  Notice &amp; Push Alert Composer
                </h3>
                <input
                  type="text"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-[#0F2942]"
                />
                <textarea
                  rows={3}
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700"
                />
                <div className="flex flex-wrap gap-2">
                  {["All Students & Parents", "Teachers Only"].map((aud) => (
                    <button
                      key={aud}
                      type="button"
                      onClick={() => setNoticeAudience(aud)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-bold ${
                        noticeAudience === aud ? "bg-[#0F2942] text-amber-300" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {aud}
                    </button>
                  ))}
                </div>
              </div>

              {/* Realistic Mobile Phone Frame Preview */}
              <div className="mx-auto w-full max-w-xs rounded-[32px] border-4 border-[#0F2942] bg-slate-900 p-3 shadow-xl">
                <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-slate-700" />
                <div className="rounded-2xl bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#0F2942] px-2 py-0.5 text-[9.5px] font-extrabold text-amber-300">
                      EMPHSS ALERT
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Just now</span>
                  </div>
                  <p className="text-xs font-extrabold text-[#0F2942]">{noticeTitle}</p>
                  <p className="text-[11px] leading-relaxed text-slate-600">{noticeBody}</p>
                  <p className="text-[10px] font-bold text-emerald-700">Target: {noticeAudience}</p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Ctrl+K Command Palette Modal */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-20 backdrop-blur-xs"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type a student name, module, or action..."
                className="w-full text-sm font-semibold text-[#0F2942] outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto p-2">
              {INITIAL_STUDENTS.filter((s) =>
                !cmdQuery.trim() || `${s.name} ${s.cls} ${s.refId}`.toLowerCase().includes(cmdQuery.toLowerCase())
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    setSection("students");
                    setDrawerStudent(s);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs hover:bg-slate-50"
                >
                  <span className="font-extrabold text-[#0F2942]">
                    {s.name} <span className="font-normal text-slate-500">({s.cls})</span>
                  </span>
                  <span className="text-[10.5px] font-bold text-amber-700">Open Profile →</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Student Drawer with Tabs */}
      {drawerStudent && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-2xs"
          onClick={() => setDrawerStudent(null)}
        >
          <div
            className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-md bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                  {drawerStudent.refId}
                </span>
                <h3 className="font-heading mt-1 text-lg font-extrabold text-[#0F2942]">
                  {drawerStudent.name}
                </h3>
                <p className="text-xs text-slate-500">
                  S/o {drawerStudent.father} • {drawerStudent.cls}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerStudent(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-extrabold">
              {(["profile", "fees", "academics"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDrawerTab(t)}
                  className={`rounded-lg py-1.5 capitalize ${
                    drawerTab === t ? "bg-[#0F2942] text-amber-300" : "text-slate-600"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {drawerTab === "profile" && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Roll No.</p>
                  <p className="mt-1 font-extrabold text-[#0F2942]">#{drawerStudent.roll}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Attendance</p>
                  <p className="mt-1 font-extrabold text-emerald-700">{drawerStudent.attendance}</p>
                </div>
                <div className="col-span-2 rounded-2xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Transport Route</p>
                  <p className="mt-1 font-extrabold text-[#0F2942]">
                    {drawerStudent.mode} ({drawerStudent.transport})
                  </p>
                </div>
              </div>
            )}

            {drawerTab === "fees" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
                <p className="font-extrabold text-[#0F2942]">Status: {drawerStudent.feeStatus}</p>
                <p className="text-slate-600">Pending Due: ₹{drawerStudent.due}</p>
              </div>
            )}

            {drawerTab === "academics" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <p className="font-extrabold text-[#0F2942]">Term 2 Marks Card Ready</p>
                <p className="mt-1 text-slate-600">Overall Attendance: {drawerStudent.attendance}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Floating Bottom Dock */}
      <nav className="fixed right-3 bottom-3 left-3 z-40 grid grid-cols-5 gap-1 rounded-2xl bg-[#0F2942] p-1.5 text-white shadow-xl md:hidden">
        {[
          { id: "overview" as const, label: "Home", icon: LayoutDashboard },
          { id: "students" as const, label: "Students", icon: Users },
          { id: "admissions" as const, label: "Admit", icon: UserPlus },
          { id: "notices" as const, label: "Notices", icon: Bell },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSection(tab.id);
                setMobileMenuOpen(false);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold ${
                active ? "bg-amber-400 text-[#0F2942]" : "text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((p) => !p)}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold ${
            mobileMenuOpen ? "bg-amber-400 text-[#0F2942]" : "text-slate-200"
          }`}
        >
          <Menu className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
