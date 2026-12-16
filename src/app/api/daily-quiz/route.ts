import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function decodeHtml(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&rsquo;/g, "'")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&deg;/g, "°")
    .replace(/&pi;/g, "π");
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Safe, educational school categories:
// 9 = General Knowledge, 17 = Science & Nature, 18 = Computers, 19 = Mathematics, 22 = Geography, 23 = History
const SCHOOL_CATEGORIES = [9, 17, 18, 19, 22, 23];

function formatDifficulty(raw?: string): "Easy" | "Medium" | "Hard" {
  const d = (raw || "").toLowerCase();
  if (d === "hard") return "Hard";
  if (d === "medium") return "Medium";
  return "Easy";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const level = (searchParams.get("level") || "").toLowerCase();
    const diffParam =
      level === "junior"
        ? "&difficulty=easy"
        : level === "middle"
          ? "&difficulty=medium"
          : level === "senior"
            ? "&difficulty=hard"
            : "";

    // Pick 2 distinct academic categories per fetch and pull class-appropriate (or mixed) difficulties
    const shuffledCats = shuffle(SCHOOL_CATEGORIES);
    const catA = shuffledCats[0];
    const catB = shuffledCats[1];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);

    const [resA, resB] = await Promise.allSettled([
      fetch(
        `https://opentdb.com/api.php?amount=10&category=${catA}&type=multiple${diffParam}`,
        {
          cache: "no-store",
          signal: controller.signal,
        }
      ),
      fetch(
        `https://opentdb.com/api.php?amount=10&category=${catB}&type=multiple${diffParam}`,
        {
          cache: "no-store",
          signal: controller.signal,
        }
      ),
    ]);
    clearTimeout(timer);

    const rawResults: Array<{
      question?: string;
      correct_answer?: string;
      incorrect_answers?: string[];
      category?: string;
      difficulty?: string;
    }> = [];

    for (const r of [resA, resB]) {
      if (r.status === "fulfilled" && r.value.ok) {
        const json = await r.value.json().catch(() => null);
        if (Array.isArray(json?.results)) {
          rawResults.push(...json.results);
        }
      }
    }

    const seenInBatch = new Set<string>();
    const questions = shuffle(rawResults)
      .filter((r) => {
        if (
          !r.question ||
          !r.correct_answer ||
          !Array.isArray(r.incorrect_answers) ||
          r.incorrect_answers.length !== 3
        ) {
          return false;
        }
        const qText = decodeHtml(r.question).trim();
        if (seenInBatch.has(qText)) return false;
        seenInBatch.add(qText);
        return true;
      })
      .map((r) => {
        const correct = decodeHtml(r.correct_answer!);
        const allOptions = shuffle([
          correct,
          ...r.incorrect_answers!.map(decodeHtml),
        ]) as [string, string, string, string];
        return {
          question: decodeHtml(r.question!),
          options: allOptions,
          correctIndex: allOptions.indexOf(correct),
          difficulty: formatDifficulty(r.difficulty),
          explanation: `Correct Answer: ${correct} (${decodeHtml(
            r.category || "General Knowledge"
          )}).`,
        };
      });

    return NextResponse.json({ questions });
  } catch {
    return NextResponse.json({ questions: [] });
  }
}
