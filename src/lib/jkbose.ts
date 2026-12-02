export interface JkboseNoticeItem {
  id: string;
  title: string;
  url: string;
  tag: string;
}

const JKBOSE_HOME_URL = "https://jkbose.nic.in/";

let cachedNotices: {
  timestamp: number;
  items: JkboseNoticeItem[];
} | null = null;

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour cache so Home Page stays ultra-fast

function classifyJkboseNotice(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("holiday") || t.includes("vacation") || t.includes("closed"))
    return "JKBOSE Holiday / Vacation";
  if (t.includes("timing") || t.includes("schedule") || t.includes("calendar"))
    return "JKBOSE School Order";
  if (t.includes("date sheet") || t.includes("datesheet"))
    return "JKBOSE Date Sheet";
  if (t.includes("result")) return "JKBOSE Result";
  if (t.includes("10th") || t.includes("11th") || t.includes("12th"))
    return "JKBOSE Board Exam";
  if (t.includes("admission") || t.includes("registration"))
    return "JKBOSE Registration";
  if (t.includes("scholarship") || t.includes("award"))
    return "JKBOSE Scholarship";
  return "JKBOSE Jammu Division";
}

function isRelevantForJammuSchool(title: string): boolean {
  const t = title.toLowerCase();
  if (t.length < 16 || t.length > 240) return false;
  // Exclude Kashmir-only, Leh, Kargil, tenders, and internal office transfers
  if (
    /\b(kashmir\s+division|srinagar|leh|kargil|ladakh|tender|quotation|niq|transfer|posting|pension|seniority|promotion\s+of\s+staff)\b/i.test(
      t
    )
  ) {
    return false;
  }
  // Include ALL important Jammu Division / J&K school notices: holidays, vacations, timings, exams, results, scholarships, admissions, circulars
  return /\b(jammu|summer\s*zone|holiday|vacation|winter\s*break|summer\s*break|closed|timing|calendar|scholarship|circular|notification|8th|9th|10th|11th|12th|class\s*x|date\s*sheet|datesheet|result|exam|annual|bi-annual|private|regular|syllabus|re-evaluation|rechecking|admission|registration|school)\b/i.test(
    t
  );
}

const FALLBACK_JKBOSE_NOTICE: JkboseNoticeItem[] = [
  {
    id: "jkbose-official-portal",
    title:
      "JKBOSE Jammu Division — Official Board Notifications, Date Sheets, Holidays & Results (10th, 11th & 12th)",
    url: "https://jkbose.nic.in/",
    tag: "JKBOSE Jammu Division",
  },
];

export async function getJkboseJammuNotices(): Promise<JkboseNoticeItem[]> {
  const now = Date.now();
  if (cachedNotices && now - cachedNotices.timestamp < CACHE_TTL_MS) {
    return cachedNotices.items.length > 0
      ? cachedNotices.items
      : FALLBACK_JKBOSE_NOTICE;
  }

  try {
    const res = await fetch(JKBOSE_HOME_URL, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; EMPHSS-Bawli-Portal/1.0; +https://emphss.vercel.app)",
      },
      signal: AbortSignal.timeout(2500),
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return cachedNotices?.items?.length
        ? cachedNotices.items
        : FALLBACK_JKBOSE_NOTICE;
    }

    const html = await res.text();
    const anchorRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const seen = new Set<string>();
    const items: JkboseNoticeItem[] = [];

    let match: RegExpExecArray | null;
    while ((match = anchorRegex.exec(html)) !== null && items.length < 3) {
      const rawHref = match[1].trim();
      const rawText = match[2]
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/\s+/g, " ")
        .trim();

      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) {
        continue;
      }
      if (!isRelevantForJammuSchool(rawText)) continue;

      const key = rawText.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      let fullUrl = JKBOSE_HOME_URL;
      try {
        fullUrl = new URL(rawHref, JKBOSE_HOME_URL).toString();
      } catch {
        fullUrl = JKBOSE_HOME_URL;
      }

      items.push({
        id: `jkbose-${items.length + 1}`,
        title: rawText,
        url: fullUrl,
        tag: classifyJkboseNotice(rawText),
      });
    }

    const finalItems = items.length > 0 ? items : FALLBACK_JKBOSE_NOTICE;
    cachedNotices = { timestamp: now, items: finalItems };
    return finalItems;
  } catch {
    return cachedNotices?.items?.length
      ? cachedNotices.items
      : FALLBACK_JKBOSE_NOTICE;
  }
}
