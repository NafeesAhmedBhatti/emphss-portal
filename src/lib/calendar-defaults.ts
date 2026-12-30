import type { Holiday, Schedule } from "./academic-calendar";

function holiday(title: string, day: string, confirmed = true, until = day): Holiday {
  const date = (value: string) => (value.length === 5 ? "2027-" : "") + value;
  return { title, from: date(day), to: date(until), confirmed };
}

// EMPHSS Bawli — Session 2027-28 Official Academic Calendar
// • CCE Pattern: F1–F6 (5 marks each = 30m FA Total) + Summative Assessment SA (70m) = 100 marks/subject
// • Zero confirmed holidays inside ANY exam window
// • Alternating Pre-Board (10th, 11th & 12th): 10 working days (6–16 Dec, Result 18 Dec before Winter Break)
//     – Group A (Classes 10th & 12th): 6, 8, 10, 13, 15 Dec (guaranteed 1+ day prep holiday between every paper!)
//     – Group B (Class 11th):          7, 9, 11, 14, 16 Dec (guaranteed 1+ day prep holiday between every paper!)
// • Board Practicals (10th–12th): 20–24 Dec (right after Pre-Board Result 18 Dec — zero wasted gap, finishes before Christmas & Winter Break!)
// • Winter Vacation: 26 Dec – 9 Jan (15 days) • Reopens Mon 10 Jan 2028
// • Complete Annual Milestones: Summer/Winter Reopening, Annual Picnic (Sep), Annual & Parents' Day (Oct),
//   Annual Sports & Athletics Day (Nov), Children's Day & Science/Art Exhibition (Nov), Staggered PTMs,
//   SA Admit Cards (Jan), Annual Report Card & Prize Day (Feb)
export const initialCalendar: Schedule = {
  exams: [
    {
      name: "F1",
      marks: 5,
      subtitle: "Formative Assessment 1 • Nursery to Class 10th",
      days: ["2027-04-19", "2027-04-20", "2027-04-21", "2027-04-22", "2027-04-23", "2027-04-24"],
      result: "2027-04-28",
    },
    {
      name: "F2",
      marks: 5,
      subtitle: "Formative Assessment 2 • Nursery to Class 10th",
      days: ["2027-05-21", "2027-05-22", "2027-05-24", "2027-05-25", "2027-05-26", "2027-05-27"],
      result: "2027-05-31",
    },
    {
      name: "F3",
      marks: 5,
      subtitle: "Formative Assessment 3 • Nursery to Class 10th",
      days: ["2027-08-02", "2027-08-03", "2027-08-04", "2027-08-05", "2027-08-06", "2027-08-07"],
      result: "2027-08-11",
    },
    {
      name: "F4",
      marks: 5,
      subtitle: "Formative Assessment 4 • Nursery to Class 10th",
      days: ["2027-09-06", "2027-09-07", "2027-09-08", "2027-09-09", "2027-09-10", "2027-09-11"],
      result: "2027-09-15",
    },
    {
      name: "F5",
      marks: 5,
      subtitle: "Formative Assessment 5 • Nursery to Class 10th",
      days: ["2027-10-11", "2027-10-12", "2027-10-13", "2027-10-14", "2027-10-15", "2027-10-16"],
      result: "2027-10-20",
    },
    {
      name: "F6",
      marks: 5,
      subtitle: "Formative Assessment 6 • Nursery to Class 10th",
      days: ["2027-11-24", "2027-11-25", "2027-11-26", "2027-11-27", "2027-11-29", "2027-11-30"],
      result: "2027-12-04",
    },
    {
      name: "Pre-Board",
      marks: 0,
      boardOnly: true,
      subtitle: "Alternating 10-Day Schedule (10th & 12th ↔ 11th) • 1-Day Prep Gap Every Paper",
      days: [
        "2027-12-06", // Mon — Group A: 10th & 12th (Paper 1) | 11th Prep Day
        "2027-12-07", // Tue — Group B: 11th (Paper 1)        | 10th & 12th Prep Holiday
        "2027-12-08", // Wed — Group A: 10th & 12th (Paper 2) | 11th Prep Holiday
        "2027-12-09", // Thu — Group B: 11th (Paper 2)        | 10th & 12th Prep Holiday
        "2027-12-10", // Fri — Group A: 10th & 12th (Paper 3) | 11th Prep Holiday
        "2027-12-11", // Sat — Group B: 11th (Paper 3)        | 10th & 12th Sat+Sun Prep
        "2027-12-13", // Mon — Group A: 10th & 12th (Paper 4) | 11th Sun+Mon Prep
        "2027-12-14", // Tue — Group B: 11th (Paper 4)        | 10th & 12th Prep Holiday
        "2027-12-15", // Wed — Group A: 10th & 12th (Paper 5) | 11th Prep Holiday
        "2027-12-16", // Thu — Group B: 11th (Paper 5)        | Pre-Board Papers Complete
      ],
      result: "2027-12-18",
    },
    {
      name: "SA",
      marks: 70,
      subtitle: "Summative Assessment (Final) • Nursery to Class 9th",
      days: [
        "2028-02-01",
        "2028-02-02",
        "2028-02-03",
        "2028-02-04",
        "2028-02-05",
        "2028-02-07",
        "2028-02-08",
        "2028-02-09",
        "2028-02-11",
        "2028-02-12",
      ],
      result: "2028-02-18",
    },
  ],
  activities: [
    {
      title: "School Reopens After Summer Vacation",
      from: "2027-07-23",
      to: "2027-07-23",
      kind: "Event",
      audience: "All Classes & Faculty",
      note: "Regular classes resume • Summer holiday homework submission & review",
    },
    {
      title: "Parent–Teacher Meet (PTM 1) — Pre-Primary & Primary Wing",
      from: "2027-08-27",
      to: "2027-08-27",
      kind: "PTM",
      audience: "Nursery – Class 5th",
      note: "Mid-year progress review • Staggered Day 1 (avoids campus rush; internal schedule)",
    },
    {
      title: "Parent–Teacher Meet (PTM 1) — Middle, High & Senior Wing",
      from: "2027-08-28",
      to: "2027-08-28",
      kind: "PTM",
      audience: "Class 6th – 12th",
      note: "Mid-year progress review • Staggered Day 2 (avoids campus rush; internal schedule)",
    },
    {
      title: "Teachers' Day Celebration",
      from: "2027-09-04",
      to: "2027-09-04",
      kind: "Event",
      audience: "All Students & Faculty",
      note: "Observed on Sat 4 Sep (5 Sep falls on Sunday)",
    },
    {
      title: "Annual School Picnic Day",
      from: "2027-09-18",
      to: "2027-09-18",
      kind: "Event",
      audience: "All Classes",
      note: "Pleasant J&K September weather (summer fading, long comfortable daylight) after August/F4 exams",
    },
    {
      title: "Annual Day & Parents' Day Celebration",
      from: "2027-10-23",
      to: "2027-10-23",
      kind: "Event",
      audience: "Students, Parents & Faculty",
      note: "Cultural celebration, prize distribution & Parents' Day",
    },
    {
      title: "Annual Sports & Athletics Day",
      from: "2027-11-06",
      to: "2027-11-06",
      kind: "Event",
      audience: "All Classes (Inter-House)",
      note: "Track & field races, team sports & medal ceremony in pleasant crisp autumn weather",
    },
    {
      title: "Children's Day (Bal Diwas) & Science / Art Exhibition",
      from: "2027-11-13",
      to: "2027-11-13",
      kind: "Event",
      audience: "All Classes",
      note: "Observed on Sat 13 Nov (14 Nov falls on Sunday & Guru Nanak Jayanti) • Science models & art showcase",
    },
    {
      title: "Parent–Teacher Meet (PTM 2) — Pre-Primary & Primary Wing",
      from: "2027-11-19",
      to: "2027-11-19",
      kind: "PTM",
      audience: "Nursery – Class 5th",
      note: "Pre-final review before F6 & SA • Staggered Day 1 (internal schedule)",
    },
    {
      title: "Parent–Teacher Meet (PTM 2) — Middle, High & Senior Wing",
      from: "2027-11-20",
      to: "2027-11-20",
      kind: "PTM",
      audience: "Class 6th – 12th",
      note: "Pre-final review before F6 & Alternating Board Pre-Board • Staggered Day 2 (internal schedule)",
    },
    {
      title: "Board Practical Examinations (10th, 11th & 12th)",
      from: "2027-12-20",
      to: "2027-12-24",
      kind: "Practical",
      audience: "Classes 10th, 11th & 12th",
      note: "Starts immediately after 18 Dec Pre-Board Result (Mon–Fri, 5 days) · Finishes cleanly before Christmas & Winter Break",
    },
    {
      title: "School Reopens After Winter Vacation",
      from: "2028-01-10",
      to: "2028-01-10",
      kind: "Event",
      audience: "All Classes & Faculty",
      note: "Regular classes resume for Final SA revision & JKBOSE Board preparation",
    },
    {
      title: "SA Admit Card & Roll No. Slip Distribution",
      from: "2028-01-29",
      to: "2028-01-29",
      kind: "Event",
      audience: "Nursery – Class 9th",
      note: "Final exam seating plan & admit card distribution ahead of 1 Feb Summative Assessment",
    },
    {
      title: "Annual Report Card, Prize Day & New Admissions",
      from: "2028-02-19",
      to: "2028-02-19",
      kind: "Event",
      audience: "Students & Parents",
      note: "Class topper felicitation, official marks cards & next-session admission / promotion desk",
    },
  ],
  holidays: [
    holiday("Jumat-ul-Vida", "03-05", false),
    holiday("Maha Shivratri", "03-06"),
    holiday("Shab-i-Qadr", "03-06", false),
    holiday("Eid-ul-Fitr", "03-10", false),
    holiday("Nauroz", "03-21", false),
    holiday("Holi", "03-23"),
    holiday("First Navratra", "04-07"),
    holiday("Baisakhi & Dr B. R. Ambedkar Jayanti", "04-14"),
    holiday("Ram Navami", "04-15"),
    holiday("Eid-ul-Azha", "05-17", false, "05-18"),
    holiday("Buddha Purnima", "05-20"),
    holiday("Summer vacation", "06-01", false, "07-22"),
    holiday("Ashoora", "06-16", false),
    holiday("Guru Hargobind Jayanti", "07-05"),
    holiday("Independence Day (Flag Hoisting & Celebration)", "08-15"),
    holiday("Eid-i-Milad", "08-15", false),
    holiday("Friday following Eid-i-Milad", "08-20", false),
    holiday("Janmashtami", "08-25"),
    holiday("Maharaja Hari Singh Jayanti", "09-23"),
    holiday("Gandhi Jayanti", "10-02"),
    holiday("Mahanavami", "10-08"),
    holiday("Dussehra", "10-09"),
    holiday("Accession Day", "10-26"),
    holiday("Diwali", "10-29"),
    holiday("Guru Nanak Jayanti", "11-14"),
    holiday("Christmas Day", "12-25"),
    holiday("Winter vacation", "12-26", false, "2028-01-09"),
    holiday("Lohri", "2028-01-13", false),
    holiday("Republic Day (Flag Hoisting & Celebration)", "2028-01-26"),
    holiday("Guru Ravidas Jayanti", "2028-02-10", false),
    holiday("Maha Shivratri", "2028-02-23", false),
    holiday("Jumat-ul-Vida", "2028-02-25", false),
    holiday("Eid-ul-Fitr", "2028-02-27", false),
  ],
};

export const beforeSession = [
  holiday("Christmas Day", "2026-12-25"),
  holiday("Lohri", "01-13"),
  holiday("Guru Gobind Singh Jayanti", "01-15"),
  holiday("Republic Day", "01-26"),
  holiday("Guru Ravidas Jayanti", "02-20"),
];
