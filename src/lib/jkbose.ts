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
  if (t.includes("date sheet") || t.includes("datesheet")) return "JKBOSE Date Sheet";
  if (t.includes("result")) return "JKBOSE Result";
  if (t.includes("10th") || t.includes("11th") || t.includes("12th"))
    return "JKBOSE Board Exam";
  if (t.includes("admission") || t.includes("registration"))
    return "JKBOSE Registration";
  return "JKBOSE Jammu Division";
}

function isRelevantForJammuSchool(title: string): boolean {
  const t = title.toLowerCase();
  if (t.length < 18 || t.length > 220) return false;
  // Exclude Kashmir-only, Leh, Kargil, tenders, and internal office transfers
  if (
    /\b(kashmir\s+division|srinagar|leh|kargil|ladakh|tender|quotation|niq|transfer|posting|pension)\b/i.test(
      t
    )
  ) {
    return false;
  }
  // Keep notices relevant to Jammu Division or J&K-wide Class 10th/11th/12th students
  return /\b(jammu|summer\s*zone|10th|11th|12th|class\s*x|date\s*sheet|datesheet|result|exam|annual|bi-annual|private|regular|syllabus|re-evaluation|rechecking)\b/i.test(
    t
  );
}

export async function getJkboseJammuNotices(): Promise<JkboseNoticeItem[]> {
  const now = Date.now();
  if (cachedNotices && now - cachedNotices.timestamp < CACHE_TTL_MS) {
    return cachedNotices.items;
  }

  try {
    const res = await fetch(JKBOSE_HOME_URL, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; EMPHSS-Bawli-Portal/1.0; +https://emphss.vercel.app)",
      },
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return cachedNotices?.items || [];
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

    cachedNotices = { timestamp: now, items };
    return items;
  } catch {
    return cachedNotices?.items || [];
  }
}
