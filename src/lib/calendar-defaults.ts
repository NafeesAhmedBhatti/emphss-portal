import type { Holiday, Schedule } from "./academic-calendar";

function holiday(title: string, day: string, confirmed = true, until = day): Holiday {
  const date = (value: string) => (value.length === 5 ? "2027-" : "") + value;
  return { title, from: date(day), to: date(until), confirmed };
}

// EMPHSS Bawli — Session 2027-28 Official Academic Calendar (1 April 2027 – 31 March 2028)
// • CCE Pattern: F1–F6 (5 marks each = 30m FA Total) + Summative Assessment SA in March (70m) = 100 marks/subject
// • Zero confirmed holidays inside ANY exam window
// • Board Classes (10th, 11th & 12th) LOCKED ON EXACT DATES:
//     – Alternating Pre-Board: 6–16 Dec 2027, Result 18 Dec (before Winter Break)
//       * Group A (Classes 10th & 12th): 6, 8, 10, 13, 15 Dec (1+ day prep holiday between every paper)
//       * Group B (Class 11th):          7, 9, 11, 14, 16 Dec (1+ day prep holiday between every paper)
//     – Board Practicals (10th–12th): 20–24 Dec 2027 (Mon–Fri, right after Pre-Board Result, before Christmas)
// • Winter Vacation: 26 Dec 2027 – 9 Jan 2028 (15 days) • Reopens Mon 10 Jan 2028
// • Final Annual Summative Assessment (SA, Nursery–9th): 1 Mar – 13 Mar 2028 (skips Sun 5 Mar, Holi 11 Mar, Sun 12 Mar)
//   Result: Tue 21 Mar 2028 • Annual Report Card & Prize Day: Sat 25 Mar 2028
export const initialCalendar: Schedule = {
  exams: [
    {
      name: "F1",
      marks: 5,
      subtitle: "Formative Assessment 1 • Nursery to Class 10th (Mon–Sat)",
      days: ["2027-05-10", "2027-05-11", "2027-05-12", "2027-05-13", "2027-05-14", "2027-05-15"],
      result: "2027-05-21",
    },
    {
      name: "F2",
      marks: 5,
      subtitle: "Formative Assessment 2 • Nursery to Class 10th (Mon–Sat)",
      days: ["2027-08-02", "2027-08-03", "2027-08-04", "2027-08-05", "2027-08-06", "2027-08-07"],
      result: "2027-08-12",
    },
    {
      name: "F3",
      marks: 5,
      subtitle: "Formative Assessment 3 • Nursery to Class 10th (Mon–Sat)",
      days: ["2027-09-06", "2027-09-07", "2027-09-08", "2027-09-09", "2027-09-10", "2027-09-11"],
      result: "2027-09-16",
    },
    {
      name: "F4",
      marks: 5,
      subtitle: "Formative Assessment 4 • Nursery to Class 10th (Mon–Sat)",
      days: ["2027-10-11", "2027-10-12", "2027-10-13", "2027-10-14", "2027-10-15", "2027-10-16"],
      result: "2027-10-21",
    },
    {
      name: "F5",
      marks: 5,
      subtitle: "Formative Assessment 5 • Nursery to Class 10th (Mon–Sat)",
      days: ["2027-11-22", "2027-11-23", "2027-11-24", "2027-11-25", "2027-11-26", "2027-11-27"],
      result: "2027-12-01",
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
      name: "F6",
      marks: 5,
      subtitle: "Formative Assessment 6 • Nursery to Class 9th (Mon–Sat)",
      days: ["2028-01-17", "2028-01-18", "2028-01-19", "2028-01-20", "2028-01-21", "2028-01-22"],
      result: "2028-01-27",
    },
    {
      name: "SA",
      marks: 70,
      subtitle: "Summative Assessment (Final) • Nursery to Class 9th",
      days: [
        "2028-03-01", // Wed — Paper 1
        "2028-03-02", // Thu — Paper 2
        "2028-03-03", // Fri — Paper 3
        "2028-03-04", // Sat — Paper 4 (Sun 5 Mar closed)
        "2028-03-06", // Mon — Paper 5
        "2028-03-07", // Tue — Paper 6
        "2028-03-08", // Wed — Paper 7
        "2028-03-09", // Thu — Paper 8
        "2028-03-10", // Fri — Paper 9 (Sat 11 Mar Holi + Sun 12 Mar closed)
        "2028-03-13", // Mon — Paper 10
      ],
      result: "2028-03-21", // Tue (skips Sun 19 Mar & Mon 20 Mar Nauroz)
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
      note: "Mid-year progress review • Staggered Day 1",
    },
    {
      title: "Parent–Teacher Meet (PTM 1) — Middle, High & Senior Wing",
      from: "2027-08-28",
      to: "2027-08-28",
      kind: "PTM",
      audience: "Class 6th – 12th",
      note: "Mid-year progress review • Staggered Day 2",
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
      note: "Pleasant J&K September weather right after F3 exams & result",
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
      note: "Track & field races, team sports & medal ceremony",
    },
    {
      title: "Children's Day (Bal Diwas) & Science / Art Exhibition",
      from: "2027-11-13",
      to: "2027-11-13",
      kind: "Event",
      audience: "All Classes",
      note: "Observed on Sat 13 Nov (14 Nov falls on Sunday & Guru Nanak Jayanti)",
    },
    {
      title: "Parent–Teacher Meet (PTM 2) — Pre-Primary & Primary Wing",
      from: "2027-11-19",
      to: "2027-11-19",
      kind: "PTM",
      audience: "Nursery – Class 5th",
      note: "Pre-final review before F6 & Final SA • Staggered Day 1",
    },
    {
      title: "Parent–Teacher Meet (PTM 2) — Middle, High & Senior Wing",
      from: "2027-11-20",
      to: "2027-11-20",
      kind: "PTM",
      audience: "Class 6th – 12th",
      note: "Pre-final review before F6 & Alternating Board Pre-Board • Staggered Day 2",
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
      note: "Regular classes resume for Final March SA revision & JKBOSE Board preparation",
    },
    {
      title: "SA Admit Card & Roll No. Slip Distribution",
      from: "2028-02-24",
      to: "2028-02-24",
      kind: "Event",
      audience: "Nursery – Class 9th",
      note: "Final exam seating plan & admit card distribution ahead of 1 March Summative Assessment",
    },
    {
      title: "Annual Report Card, Prize Day & New Admissions",
      from: "2028-03-25",
      to: "2028-03-25",
      kind: "Event",
      audience: "Students & Parents",
      note: "Class topper felicitation, official marks cards & next-session admission / promotion desk",
    },
  ],
  holidays: [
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
    holiday("Holi", "2028-03-11"),
    holiday("Nauroz", "2028-03-20", false),
  ],
};

export const beforeSession = [
  holiday("Christmas Day", "2026-12-25"),
  holiday("Lohri", "01-13"),
  holiday("Guru Gobind Singh Jayanti", "01-15"),
  holiday("Republic Day", "01-26"),
  holiday("Guru Ravidas Jayanti", "02-20"),
  holiday("Maha Shivratri", "03-06"),
  holiday("Holi", "03-23"),
];
