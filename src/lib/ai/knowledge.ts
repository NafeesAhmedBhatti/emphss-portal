export type AiRole =
  | "public"
  | "student"
  | "teacher"
  | "principal"
  | "accountant"
  | "office"
  | "admin";

export type AiLanguage = "en" | "ur" | "roman";

export interface AiNavLink {
  label: string;
  href: string;
}

export const SCHOOL_KNOWLEDGE = {
  schoolName: "English Medium Public Higher Secondary School (EMPHSS), Bawli",
  shortName: "EMPHSS Bawli",
  classes: "Nursery, LKG, UKG (Section A & B), and Classes 1st to 12th (Medical, Non-Medical, Arts)",
  session: "2026-27",
  timings: "Monday to Saturday, 9:00 AM to 2:00 PM",
  contacts: [
    { role: "Office Helpline 1 (Principal)", name: "Office Helpline 1", phone: "+91 91032 14843" },
    { role: "Office Helpline 2 (Fee Section)", name: "Office Helpline 2", phone: "+91 91496 36385" },
    { role: "Office Helpline 3 (Record Section)", name: "Office Helpline 3", phone: "+91 70062 78350" },
  ],
  address: "Bawli, Saaj, Tehsil Thana Mandi, District Rajouri, Jammu & Kashmir",
  registrationSteps: [
    "Open the Student Registration Form (/register).",
    "Enter Student Name, Father's Name, Mother's Name, Date of Birth (DD-MM-YYYY), Mobile Number, and Address.",
    "Select Class (Nursery to 12th) and Transport Mode (Local or School Bus route).",
    "Upload a clear passport-size student photo, review the preview, and submit. Once approved by your Form Teacher or Admin, your Digital ID Card is ready!",
  ],
  idCardSteps: [
    "Open Student Corner (/student).",
    "Enter your Class & Roll Number (or Student ID), Date of Birth, and Mother's Name (3-Factor Privacy Login — no mobile number needed).",
    "View and download your official Digital ID Card, Exam Results / Marks Card, and 12-Month Digital Fee Card (including Admission Confirmed/Pending status), or submit a Correction Request.",
  ],
  admissionSteps: [
    "Visit New Admissions (/admissions) or Record Section (/record-office).",
    "Download the printable A4 Official Admission Form directly to your phone gallery, print & fill it, attach 2 passport photos and documents, and submit at the EMPHSS Bawli School Office (Mon–Sat, 9:00 AM to 2:00 PM).",
    "When online admissions are open, you can also submit an enquiry online and track your status on /admissions.",
  ],
  feePolicy:
    "School fees for the new session start from Session 2027–28 (March 2027). Parents can view their 12-month fee card, previous balance, admission fee status, and receipts inside Student Corner (/student).",
};

// Server-validated navigation allowlist — never invent routes!
export function getAllowedNavLinks(role: AiRole, keys: string[]): AiNavLink[] {
  const isStaff = role !== "public" && role !== "student";
  const canFinance =
    role === "principal" ||
    role === "accountant" ||
    role === "office" ||
    role === "admin";

  const catalog: Record<string, { link: AiNavLink; allowed: boolean }> = {
    register: {
      link: { label: "Student Registration Form", href: "/register" },
      allowed: true,
    },
    student_id: {
      link: { label: "My Digital ID Card", href: "/student" },
      allowed: true,
    },
    results: {
      link: { label: "Exam Results & Marks Cards", href: "/results" },
      allowed: true,
    },
    hall_of_fame: {
      link: { label: "School Hall of Fame", href: "/hall-of-fame" },
      allowed: true,
    },
    notices: {
      link: { label: "Digital Notice Board", href: "/#notices" },
      allowed: true,
    },
    principal_desk: {
      link: { label: "Principal's Desk", href: "/principal" },
      allowed: true,
    },
    admissions: {
      link: { label: "New Admissions & Form", href: "/admissions" },
      allowed: true,
    },
    record_office: {
      link: { label: "Record Section & Admission Form", href: "/record-office" },
      allowed: true,
    },
    contact: {
      link: { label: "Contact Us & Map", href: "/contact" },
      allowed: true,
    },
    school_life: {
      link: { label: "Explore School Life", href: "/school-life" },
      allowed: true,
    },
    quiz_leaderboard: {
      link: { label: "Quiz Leaderboard", href: "/quiz-leaderboard" },
      allowed: true,
    },
    privacy_policy: {
      link: { label: "Privacy Policy", href: "/privacy-policy" },
      allowed: true,
    },
    teacher_dashboard: {
      link: { label: "Teacher Dashboard", href: "/teacher/dashboard" },
      allowed: isStaff && role !== "admin",
    },
    admin_overview: {
      link: { label: "Admin Overview", href: "/admin" },
      allowed: role === "admin",
    },
    admin_students: {
      link: { label: "Manage Students", href: "/admin/students" },
      allowed: role === "admin",
    },
    admin_teachers: {
      link: { label: "Manage Teachers & Leaves", href: "/admin/teachers" },
      allowed: role === "admin",
    },
    admin_award_rolls: {
      link: { label: "Award Rolls & Results", href: "/admin/award-rolls" },
      allowed: role === "admin",
    },
    admin_finance: {
      link: { label: "Accounts & Budget", href: "/admin/finance" },
      allowed: role === "admin",
    },
    staff_finance: {
      link: {
        label: role === "accountant" ? "Accounts & Budget" : "Finance Monitor",
        href: "/teacher/dashboard",
      },
      allowed: canFinance && role !== "admin",
    },
    admin_settings: {
      link: { label: "Notices & Corrections", href: "/admin/settings" },
      allowed: role === "admin",
    },
  };

  const out: AiNavLink[] = [];
  for (const key of keys) {
    const entry = catalog[key];
    if (entry && entry.allowed) {
      out.push(entry.link);
    }
  }
  return out;
}
