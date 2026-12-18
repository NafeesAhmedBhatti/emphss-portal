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

// Safe, educational school categories for OpenTDB:
// 9 = General Knowledge, 17 = Science & Nature, 18 = Computers, 19 = Mathematics, 22 = Geography, 23 = History
const SCHOOL_CATEGORIES = [9, 17, 18, 19, 22, 23];

function formatDifficulty(raw?: string): "Easy" | "Medium" | "Hard" {
  const d = (raw || "").toLowerCase();
  if (d === "hard") return "Hard";
  if (d === "medium") return "Medium";
  return "Easy";
}

interface QuizQuestionPayload {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  difficulty: "Easy" | "Medium" | "Hard";
  explanation: string;
}

function makeShuffledQuestion(
  question: string,
  correct: string,
  incorrect: string[],
  difficulty: "Easy" | "Medium" | "Hard",
  explanation: string
): QuizQuestionPayload {
  const allOptions = shuffle([correct, ...incorrect.slice(0, 3)]) as [
    string,
    string,
    string,
    string,
  ];
  return {
    question,
    options: allOptions,
    correctIndex: allOptions.indexOf(correct),
    difficulty,
    explanation,
  };
}

/**
 * Generates fresh, non-repeating Urdu school math & logic questions dynamically
 * with shuffled options so Urdu students always get new practice questions.
 */
function generateDynamicUrduQuestions(
  level: string,
  count = 12
): QuizQuestionPayload[] {
  const out: QuizQuestionPayload[] = [];
  const rand = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min + 1)) + min;

  for (let i = 0; i < count; i++) {
    const mode = i % 4;
    if (mode === 0) {
      // Multiplication / Arithmetic
      const a = level === "junior" ? rand(4, 12) : rand(12, 28);
      const b = level === "junior" ? rand(3, 9) : rand(6, 15);
      const ans = a * b;
      const d1 = ans + rand(2, 9);
      const d2 = Math.max(1, ans - rand(2, 8));
      const d3 = ans + 10;
      out.push(
        makeShuffledQuestion(
          `حساب لگائیں: ${a} × ${b} کس کے برابر ہوتا ہے؟`,
          `${ans}`,
          [`${d1}`, `${d2}`, `${d3}`],
          level === "junior" ? "Easy" : "Medium",
          `${a} کو ${b} سے ضرب دینے پر ${ans} حاصل ہوتا ہے۔`
        )
      );
    } else if (mode === 1) {
      // Percentage / Division
      const pct = [10, 20, 25, 50][rand(0, 3)];
      const base = [80, 100, 120, 160, 200, 240, 300, 400][rand(0, 7)];
      const ans = (base * pct) / 100;
      out.push(
        makeShuffledQuestion(
          `${base} کا ${pct}% کتنا ہوگا؟`,
          `${ans}`,
          [`${ans + 5}`, `${Math.max(1, ans - 5)}`, `${ans + 15}`],
          level === "junior" ? "Easy" : "Medium",
          `${base} کا ${pct} فیصد ${ans} ہوتا ہے۔`
        )
      );
    } else if (mode === 2) {
      // Time / Unit conversion
      const hours = rand(2, 9);
      const mins = hours * 60;
      out.push(
        makeShuffledQuestion(
          `${hours} گھنٹے میں کل کتنے منٹ ہوتے ہیں؟`,
          `${mins} منٹ`,
          [`${mins + 30} منٹ`, `${mins - 30} منٹ`, `${hours * 100} منٹ`],
          "Easy",
          `ایک گھنٹے میں 60 منٹ ہوتے ہیں، اس لیے ${hours} گھنٹے = ${mins} منٹ۔`
        )
      );
    } else {
      // Square / Perimeter (start at 5 so 4*side != side*side)
      const side = rand(5, 18);
      const perim = side * 4;
      out.push(
        makeShuffledQuestion(
          `اگر ایک مربع (Square) کے ہر ضلع کی لمبائی ${side} سم ہو تو اس کا احاطہ (Perimeter) کتنا ہوگا؟`,
          `${perim} سم`,
          [`${side * 2} سم`, `${side * side} سم`, `${perim + 4} سم`],
          level === "senior" ? "Hard" : "Medium",
          `مربع کا احاطہ = 4 × ضلع = 4 × ${side} = ${perim} سم۔`
        )
      );
    }
  }
  return out;
}

/**
 * Generates fresh English math questions (arithmetic, percentage, perimeter, time)
 * so the GK quiz includes Mathematics alongside Science, Geography, History & GK.
 */
function generateDynamicEnglishMath(
  level: string,
  count = 4
): QuizQuestionPayload[] {
  const out: QuizQuestionPayload[] = [];
  const rand = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min + 1)) + min;

  for (let i = 0; i < count; i++) {
    const mode = i % 3;
    if (mode === 0) {
      const a = level === "junior" ? rand(6, 14) : rand(12, 27);
      const b = level === "junior" ? rand(4, 9) : rand(6, 14);
      const ans = a * b;
      out.push(
        makeShuffledQuestion(
          `Mathematics: What is ${a} × ${b}?`,
          `${ans}`,
          [`${ans + rand(2, 8)}`, `${Math.max(1, ans - rand(2, 7))}`, `${ans + 10}`],
          level === "junior" ? "Easy" : "Medium",
          `${a} multiplied by ${b} equals ${ans}.`
        )
      );
    } else if (mode === 1) {
      const pct = [10, 20, 25, 50][rand(0, 3)];
      const base = [80, 120, 160, 200, 240, 300, 400][rand(0, 6)];
      const ans = (base * pct) / 100;
      out.push(
        makeShuffledQuestion(
          `Mathematics: What is ${pct}% of ${base}?`,
          `${ans}`,
          [`${ans + 5}`, `${Math.max(1, ans - 5)}`, `${ans + 15}`],
          level === "junior" ? "Easy" : "Medium",
          `${pct}% of ${base} = (${pct}/100) × ${base} = ${ans}.`
        )
      );
    } else {
      const side = rand(5, 19);
      const perim = side * 4;
      out.push(
        makeShuffledQuestion(
          `Mathematics: If one side of a square is ${side} cm, what is its perimeter?`,
          `${perim} cm`,
          [`${side * 2} cm`, `${side * side} cm`, `${perim + 4} cm`],
          level === "senior" ? "Hard" : "Medium",
          `Perimeter of a square = 4 × side = 4 × ${side} = ${perim} cm.`
        )
      );
    }
  }
  return out;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const level = (searchParams.get("level") || "").toLowerCase();
    const lang = (searchParams.get("lang") || "en").toLowerCase();

    if (lang === "ur") {
      return NextResponse.json({
        questions: shuffle(generateDynamicUrduQuestions(level, 4)),
      });
    }

    const diffParam =
      level === "junior"
        ? "&difficulty=easy"
        : level === "middle"
          ? "&difficulty=medium"
          : level === "senior"
            ? "&difficulty=hard"
            : "";

    const triviaDiffParam =
      level === "junior"
        ? "&difficulties=easy"
        : level === "middle"
          ? "&difficulties=medium"
          : level === "senior"
            ? "&difficulties=hard"
            : "";

    // Pick 2 distinct academic categories for OpenTDB + also query The Trivia API v2 in parallel
    // so students always receive diverse, non-rate-limited questions across subjects.
    const shuffledCats = shuffle(SCHOOL_CATEGORIES);
    const catA = shuffledCats[0];
    const catB = shuffledCats[1];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);

    const [triviaRes, otdbResA, otdbResB] = await Promise.allSettled([
      fetch(
        `https://the-trivia-api.com/v2/questions?limit=20&categories=science,geography,history,general_knowledge,society_and_culture${triviaDiffParam}`,
        {
          cache: "no-store",
          signal: controller.signal,
        }
      ),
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

    const collected: QuizQuestionPayload[] = [];
    const seenInBatch = new Set<string>();

    // 1. Parse The Trivia API v2 results
    if (triviaRes.status === "fulfilled" && triviaRes.value.ok) {
      const triviaJson = await triviaRes.value.json().catch(() => null);
      if (Array.isArray(triviaJson)) {
        for (const item of triviaJson) {
          const qText = String(item?.question?.text || "").trim();
          const correct = String(item?.correctAnswer || "").trim();
          const incorrect = Array.isArray(item?.incorrectAnswers)
            ? item.incorrectAnswers.map((x: unknown) => String(x || "").trim()).filter(Boolean)
            : [];
          if (!qText || !correct || incorrect.length < 3 || seenInBatch.has(qText)) {
            continue;
          }
          seenInBatch.add(qText);
          const categoryLabel = String(item?.category || "General Knowledge")
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());
          collected.push(
            makeShuffledQuestion(
              qText,
              correct,
              incorrect,
              formatDifficulty(item?.difficulty),
              `Correct Answer: ${correct} (${categoryLabel}).`
            )
          );
        }
      }
    }

    // 2. Parse OpenTDB results
    for (const r of [otdbResA, otdbResB]) {
      if (r.status === "fulfilled" && r.value.ok) {
        const json = await r.value.json().catch(() => null);
        if (Array.isArray(json?.results)) {
          for (const raw of json.results) {
            if (
              !raw?.question ||
              !raw?.correct_answer ||
              !Array.isArray(raw?.incorrect_answers) ||
              raw.incorrect_answers.length !== 3
            ) {
              continue;
            }
            const qText = decodeHtml(raw.question).trim();
            if (!qText || seenInBatch.has(qText)) continue;
            seenInBatch.add(qText);
            const correct = decodeHtml(raw.correct_answer);
            collected.push(
              makeShuffledQuestion(
                qText,
                correct,
                raw.incorrect_answers.map(decodeHtml),
                formatDifficulty(raw.difficulty),
                `Correct Answer: ${correct} (${decodeHtml(
                  raw.category || "General Knowledge"
                )}).`
              )
            );
          }
        }
      }
    }

    // Add fresh Mathematics questions into the English GK mix
    for (const mq of generateDynamicEnglishMath(level, 4)) {
      if (!seenInBatch.has(mq.question)) {
        seenInBatch.add(mq.question);
        collected.push(mq);
      }
    }

    return NextResponse.json({ questions: shuffle(collected) });
  } catch {
    return NextResponse.json({ questions: [] });
  }
}
