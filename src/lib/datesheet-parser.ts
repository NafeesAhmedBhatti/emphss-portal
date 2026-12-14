export interface ExamDateColumn {
  day: string;
  date: string;
}

export interface ClassScheduleRow {
  className: string;
  papers: Record<string, string>;
}

export interface ParsedDateSheet {
  timing: string;
  dates: ExamDateColumn[];
  classes: ClassScheduleRow[];
}

/**
 * Parses a simple, human-written Date Sheet notice into structured colorful table data.
 * Supports formats like:
 *   Timing: 09:00 AM
 *   CLASS LKG
 *   10-12-2026 (Thursday) – Math
 *   11-12-2026 (Friday) - Science
 */
export function parseDateSheetContent(content: string): ParsedDateSheet | null {
  if (!content || typeof content !== "string") return null;

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let timing = "09:00 AM";
  const dateMap = new Map<string, string>(); // date -> day
  const classes: ClassScheduleRow[] = [];
  let currentClass: ClassScheduleRow | null = null;

  for (const line of lines) {
    const timingMatch = /^timing\s*[:\-–—]\s*(.+)$/i.exec(line);
    if (timingMatch) {
      timing = timingMatch[1].trim();
      continue;
    }

    const classMatch = /^class\s+(.+)$/i.exec(line);
    if (classMatch) {
      const className = classMatch[1].replace(/[:\-–—]+$/, "").trim();
      if (className) {
        currentClass = { className, papers: {} };
        classes.push(currentClass);
      }
      continue;
    }

    // Match: "10-12-2026 (Thursday) – Math" or "10/12/2026 (Thu) - Math" or "10-12-2026 - Math"
    const paperMatch =
      /^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})(?:\s*\(([^)]+)\))?\s*[:\-–—]\s*(.+)$/.exec(
        line
      );
    if (paperMatch && currentClass) {
      const rawDate = paperMatch[1].replace(/\//g, "-").trim();
      const day = (paperMatch[2] || "").trim();
      const subject = paperMatch[3].trim();
      if (!dateMap.has(rawDate)) {
        dateMap.set(rawDate, day);
      } else if (day && !dateMap.get(rawDate)) {
        dateMap.set(rawDate, day);
      }
      currentClass.papers[rawDate] = subject;
    }
  }

  if (classes.length === 0 || dateMap.size === 0) {
    return null;
  }

  const dates: ExamDateColumn[] = Array.from(dateMap.entries()).map(
    ([date, day]) => ({ date, day })
  );

  // Fill missing dates with "—"
  for (const cls of classes) {
    for (const d of dates) {
      if (!cls.papers[d.date]) {
        cls.papers[d.date] = "—";
      }
    }
  }

  return { timing, dates, classes };
}
