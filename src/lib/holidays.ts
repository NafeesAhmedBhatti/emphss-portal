import { holidayNotices, offset, start, todayIST } from "./academic-calendar";
import { beforeSession } from "./calendar-defaults";
import { readCalendar } from "./calendar-store";

// The homepage already uses ISR. Read the revision directly on regeneration
// so a second cache cannot outlive the admin's revalidatePath("/").
export async function getUpcomingAutoHolidays() {
  const today = todayIST();
  if (offset(today, 2) < start) return holidayNotices(beforeSession, today);
  const year=Number(today.slice(0,4))-(Number(today.slice(5,7))<3?1:0);
  const saved = await readCalendar(Math.max(2027,year)).catch(() => null);
  return holidayNotices([...beforeSession, ...(saved?.data.holidays ?? [])], today);
}

const MOTIVATIONAL_QUOTES = [
  {
    quote:
      "Education is the most powerful weapon which you can use to change the world.",
    author: "Nelson Mandela",
  },
  {
    quote:
      "Dream, dream, dream. Dreams transform into thoughts and thoughts result in action.",
    author: "Dr. A.P.J. Abdul Kalam",
  },
  {
    quote:
      "Success is the sum of small efforts, repeated day in and day out.",
    author: "Robert Collier",
  },
  {
    quote: "Discipline is the bridge between goals and accomplishment.",
    author: "Jim Rohn",
  },
  {
    quote:
      "Believe in yourself, work hard every day, and never stop learning.",
    author: "EMPHSS Bawli",
  },
];

export function getDailyMotivationalQuote() {
  const dayOfYear = Math.floor(Date.now() / 86400_000);
  return MOTIVATIONAL_QUOTES[dayOfYear % MOTIVATIONAL_QUOTES.length];
}
