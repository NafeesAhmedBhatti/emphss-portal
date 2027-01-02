import { planningCalendar, storedCalendarError, type Schedule } from "./academic-calendar";
import { initialCalendar } from "./calendar-defaults";
import { fetchR2Object, putPrivateJson } from "./r2-storage";

// Versioned CCE schema key ("cce7-") for April–March session with clean Mon–Sat F1–F6 (May, Aug, Sep, Oct, Nov, Jan),
// locked Board Pre-Board (6–16 Dec) & Practicals (20–24 Dec), full Feb revision, & March Final SA (1-click movable to Feb).
const keyFor = (year: number) => "private/academic-calendar-cce7-" + year + ".json";

export async function readCalendar(year = 2027) {
  const key = keyFor(year);
  const res = await fetchR2Object(key);
  if (!res) throw new Error("Calendar storage unavailable.");
  if (res.status === 404) {
    return {
      data: year === 2027 ? initialCalendar : planningCalendar(year),
      version: "initial",
    };
  }
  const version = res.headers.get("etag");
  if (!res.ok || !version) throw new Error("Cannot read calendar revision.");
  const data: Schedule = await res.json();
  if (storedCalendarError(data, year)) throw new Error("Invalid calendar revision.");
  return { data, version };
}

export async function saveCalendar(data: Schedule, version: string, year = 2027) {
  const key = keyFor(year);
  const current = await readCalendar(year);
  if (version !== current.version) return null;
  const res = await putPrivateJson(key, data, version === "initial" ? null : version);
  if (res.status === 412 || res.status === 409) return null;
  if (!res.ok) throw new Error("Calendar write failed.");
  return res.headers.get("etag") || (await readCalendar(year)).version;
}
