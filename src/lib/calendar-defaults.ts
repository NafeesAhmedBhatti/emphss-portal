import type { Holiday, Schedule } from "./academic-calendar";

function holiday(title: string, day: string, confirmed = true, until = day): Holiday {
  const date = (value: string) => (value.length === 5 ? "2027-" : "") + value;
  return { title, from: date(day), to: date(until), confirmed };
}

// J&K GAD 2215-JK(GAD) of 2026, Annexure A and Jammu division.
// Moon sightings, vacation periods and provisional 2028 dates require school confirmation.
export const initialCalendar: Schedule = {
  exams: [
    { name: "U1", marks: 10, days: ["04-26","04-27","04-28","04-29","04-30","05-03","05-04","05-05","05-06","05-07"], result: "2027-05-12" },
    { name: "U2", marks: 10, days: ["08-03","08-04","08-05","08-06","08-07","08-09","08-10","08-11","08-12","08-13"], result: "2027-08-18" },
    { name: "T1", marks: 30, days: ["10-04","10-05","10-06","10-07","10-11","10-12","10-13","10-14","10-15","10-16"], result: "2027-10-21" },
    { name: "U3", marks: 10, days: ["12-02","12-03","12-04","12-06","12-07","12-08","12-09","12-10","12-11","12-13"], result: "2027-12-18" },
    { name: "T2", marks: 40, days: ["02-01","02-02","02-03","02-04","02-07","02-08","02-09","02-11","02-14","02-15"], result: "2028-02-22" },
  ].map(e => ({ ...e, days: e.days.map(day => e.result.slice(0, 5) + day) })),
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
