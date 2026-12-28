import type { Holiday, Schedule } from "./academic-calendar";

function holiday(title: string, day: string, confirmed = true, until = day): Holiday {
  const date = (value: string) => (value.length === 5 ? "2027-" : "") + value;
  return { title, from: date(day), to: date(until), confirmed };
}

// J&K SCERT / JKBOSE CCE Assessment Model (Session 2027-28):
// F1–F6 (5 marks each = 30 marks FA Total) + Summative Assessment SA (70 marks) = 100 marks per subject.
// Plus Pre-Board Examination for Classes 10th, 11th & 12th right before JKBOSE Annual Board Exams,
// and Annual School Picnic Day during pleasant autumn weather (early November).
// Holidays follow J&K GAD 2215-JK(GAD) of 2026, Annexure A and Jammu division.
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
      days: ["2027-12-06", "2027-12-07", "2027-12-08", "2027-12-09", "2027-12-10", "2027-12-11"],
      result: "2027-12-15",
    },
    {
      name: "Pre-Board",
      marks: 0,
      boardOnly: true,
      subtitle: "Classes 10th, 11th & 12th • Before JKBOSE Annual Board Exams",
      days: [
        "2028-01-17",
        "2028-01-18",
        "2028-01-19",
        "2028-01-20",
        "2028-01-21",
        "2028-01-22",
        "2028-01-24",
        "2028-01-25",
      ],
      result: "2028-01-29",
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
      title: "Annual School Picnic Day",
      date: "2027-11-04",
      note: "Pleasant autumn transition weather • Full-day educational & recreational school picnic",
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
    holiday("Independence Day", "08-15"),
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
    holiday("Winter vacation", "12-21", false, "2028-01-09"),
    holiday("Lohri", "2028-01-13", false),
    holiday("Republic Day", "2028-01-26"),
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
