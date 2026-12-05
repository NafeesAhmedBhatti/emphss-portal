"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Crown,
  Lightbulb,
  Medal,
  RefreshCw,
  Sparkles,
  Trophy,
  UserCheck,
  XCircle,
} from "lucide-react";

interface GkQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

interface WordItem {
  word: string;
  type: string;
  meaning: string;
  example: string;
}

interface FactItem {
  topic: string;
  fact: string;
}

const GK_QUESTIONS: GkQuestion[] = [
  {
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Saturn"],
    correctIndex: 1,
    explanation: "Mars looks red because its surface is rich in iron oxide (rust).",
  },
  {
    question: "Which is the largest freshwater lake in Jammu & Kashmir?",
    options: ["Dal Lake", "Wular Lake", "Mansar Lake", "Pangong Lake"],
    correctIndex: 1,
    explanation: "Wular Lake in Bandipora is one of the largest freshwater lakes in Asia.",
  },
  {
    question: "What gas do plants absorb from the atmosphere for photosynthesis?",
    options: ["Oxygen", "Nitrogen", "Carbon Dioxide", "Hydrogen"],
    correctIndex: 2,
    explanation: "Plants use Carbon Dioxide, sunlight, and water to make food and release Oxygen.",
  },
  {
    question: "Who is known as the Missile Man of India?",
    options: [
      "Dr. C.V. Raman",
      "Dr. A.P.J. Abdul Kalam",
      "Homi J. Bhabha",
      "Vikram Sarabhai",
    ],
    correctIndex: 1,
    explanation: "Dr. A.P.J. Abdul Kalam led India's missile and space programs and served as President.",
  },
  {
    question: "How many bones are there in an adult human body?",
    options: ["196", "206", "216", "256"],
    correctIndex: 1,
    explanation: "Babies are born with around 270 bones, which fuse into 206 bones by adulthood.",
  },
  {
    question: "Which is the highest mountain peak in India?",
    options: ["Nanda Devi", "Kangchenjunga", "Mount Abu", "Anamudi"],
    correctIndex: 1,
    explanation: "Kangchenjunga (8,586 m) is the highest peak in India and the third highest in the world.",
  },
  {
    question: "What is the chemical symbol for Water?",
    options: ["CO2", "O2", "H2O", "NaCl"],
    correctIndex: 2,
    explanation: "Each water molecule is made of two Hydrogen (H) atoms and one Oxygen (O) atom.",
  },
  {
    question: "Which organ pumps blood throughout the human body?",
    options: ["Lungs", "Brain", "Heart", "Liver"],
    correctIndex: 2,
    explanation: "The human heart beats around 100,000 times every single day.",
  },
  {
    question: "Which city is known as the Summer Capital of Jammu & Kashmir?",
    options: ["Jammu", "Srinagar", "Udhampur", "Anantnag"],
    correctIndex: 1,
    explanation: "Srinagar is the summer capital and Jammu is the winter capital of Jammu & Kashmir.",
  },
  {
    question: "Which is the fastest land animal in the world?",
    options: ["Lion", "Cheetah", "Leopard", "Horse"],
    correctIndex: 1,
    explanation: "A cheetah can reach speeds of up to 110–120 km/h in short bursts!",
  },
  {
    question: "Who wrote the Indian National Anthem 'Jana Gana Mana'?",
    options: [
      "Bankim Chandra Chatterjee",
      "Rabindranath Tagore",
      "Sarojini Naidu",
      "Allama Iqbal",
    ],
    correctIndex: 1,
    explanation: "Nobel Laureate Rabindranath Tagore composed Jana Gana Mana in 1911.",
  },
  {
    question: "Which vitamin do we get from morning sunlight?",
    options: ["Vitamin A", "Vitamin B12", "Vitamin C", "Vitamin D"],
    correctIndex: 3,
    explanation: "Sunlight helps our skin naturally produce Vitamin D, keeping bones strong.",
  },
  {
    question: "Which river flows through Srinagar in Jammu & Kashmir?",
    options: ["Chenab", "Jhelum", "Ravi", "Beas"],
    correctIndex: 1,
    explanation: "The Jhelum River flows through Srinagar and feeds Wular Lake.",
  },
  {
    question: "What is the powerhouse of a biological cell?",
    options: ["Nucleus", "Ribosome", "Mitochondria", "Chloroplast"],
    correctIndex: 2,
    explanation: "Mitochondria generate most of the cell's energy in the form of ATP.",
  },
  {
    question: "Which is the smallest continent in the world by land area?",
    options: ["Europe", "Australia", "Antarctica", "South America"],
    correctIndex: 1,
    explanation: "Australia is the smallest continent and is also an island country.",
  },
  {
    question: "Which instrument is used to measure atmospheric pressure?",
    options: ["Thermometer", "Barometer", "Hygrometer", "Anemometer"],
    correctIndex: 1,
    explanation: "A barometer measures air pressure and helps predict weather changes.",
  },
  {
    question: "Who was the first Indian citizen to travel into space?",
    options: ["Kalpana Chawla", "Rakesh Sharma", "Sunita Williams", "Vikram Sarabhai"],
    correctIndex: 1,
    explanation: "Wing Commander Rakesh Sharma flew aboard Soyuz T-11 in 1984.",
  },
  {
    question: "Which metal is liquid at room temperature?",
    options: ["Iron", "Copper", "Mercury", "Aluminium"],
    correctIndex: 2,
    explanation: "Mercury is the only metal that remains liquid at normal room temperature.",
  },
  {
    question: "How many states are there in India?",
    options: ["26", "28", "29", "30"],
    correctIndex: 1,
    explanation: "India has 28 States and 8 Union Territories.",
  },
  {
    question: "Which planet in our solar system has the most prominent rings?",
    options: ["Mars", "Saturn", "Mercury", "Venus"],
    correctIndex: 1,
    explanation: "Saturn's bright rings are made of billions of ice and rock particles.",
  },
];

const DAILY_WORDS: WordItem[] = [
  {
    word: "Perseverance",
    type: "Noun",
    meaning: "Continuing to try hard even when something is difficult.",
    example: "With daily practice and perseverance, she topped her board exams.",
  },
  {
    word: "Eloquent",
    type: "Adjective",
    meaning: "Fluent, clear, and persuasive in speaking or writing.",
    example: "He gave an eloquent speech during the morning assembly.",
  },
  {
    word: "Curiosity",
    type: "Noun",
    meaning: "A strong desire to learn and know new things.",
    example: "Scientific discovery always begins with curiosity.",
  },
  {
    word: "Diligent",
    type: "Adjective",
    meaning: "Careful, hardworking, and sincere in your studies or duties.",
    example: "A diligent student revises their notes every evening.",
  },
  {
    word: "Resilient",
    type: "Adjective",
    meaning: "Able to recover quickly from difficulties or setbacks.",
    example: "Resilient learners treat every mistake as a stepping stone.",
  },
  {
    word: "Gratitude",
    type: "Noun",
    meaning: "The quality of being thankful and appreciating kindness.",
    example: "We should always show gratitude to our parents and teachers.",
  },
  {
    word: "Innovative",
    type: "Adjective",
    meaning: "Introducing new, creative ideas or better ways of doing things.",
    example: "The students built an innovative solar-powered water filter.",
  },
  {
    word: "Integrity",
    type: "Noun",
    meaning: "Being honest and having strong moral principles.",
    example: "True leaders are respected for their honesty and integrity.",
  },
];

const DAILY_FACTS: FactItem[] = [
  {
    topic: "Space Science",
    fact: "One day on Venus is longer than one full year on Venus — it spins slower than it orbits the Sun!",
  },
  {
    topic: "Human Body",
    fact: "Your brain uses about 20% of your body's total oxygen and energy, even though it's only 2% of your weight.",
  },
  {
    topic: "Nature",
    fact: "Honey never spoils! Archaeologists have found 3,000-year-old jars of honey in ancient tombs that are still edible.",
  },
  {
    topic: "Indian Science",
    fact: "India's Chandrayaan-3 made India the first country in the world to land softly near the Moon's South Pole.",
  },
  {
    topic: "Mathematics",
    fact: "Zero (0) was invented and formally defined as a number in ancient India by mathematician Brahmagupta.",
  },
  {
    topic: "Ocean Life",
    fact: "An octopus has three hearts, nine brains, and blue blood!",
  },
  {
    topic: "Physics",
    fact: "Light travels so fast that it can go around the entire Earth 7.5 times in just one single second.",
  },
  {
    topic: "Environment",
    fact: "A single mature tree can absorb around 21 kg of carbon dioxide per year and produce enough oxygen for two people.",
  },
];

const URDU_QUIZ_QUESTIONS: GkQuestion[] = [
  {
    question: "اردو زبان کے مشہور شاعر 'شاعرِ مشرق' کسے کہا جاتا ہے؟",
    options: ["مرزا غالب", "علامہ محمد اقبال", "میر تقی میر", "فیض احمد فیض"],
    correctIndex: 1,
    explanation: "علامہ محمد اقبال کو شاعرِ مشرق کہا جاتا ہے، جنہوں نے 'لب پہ آتی ہے دعا' لکھی۔",
  },
  {
    question: "لفظ 'روشنی' کا متضاد (الٹ) کیا ہے؟",
    options: ["اجالا", "اندھیرا", "چمک", "سورج"],
    correctIndex: 1,
    explanation: "'روشنی' کا متضاد لفظ 'اندھیرا' ہے۔",
  },
  {
    question: "جموں و کشمیر کی گرمیوں کی راجدھانی کون سی ہے؟",
    options: ["جموں", "سری نگر", "اننت ناگ", "ادھم پور"],
    correctIndex: 1,
    explanation: "سری نگر جموں و کشمیر کی گرمیوں کی اور جموں سردیوں کی راجدھانی ہے۔",
  },
  {
    question: "لفظ 'کتاب' کی جمع کیا ہے؟",
    options: ["کتابیں", "کتب", "دونوں (کتابیں اور کتب)", "کتابوں"],
    correctIndex: 2,
    explanation: "اردو میں 'کتاب' کی جمع 'کتابیں' اور عربی جمع 'کتب' دونوں درست ہیں۔",
  },
  {
    question: "ہمارے نظامِ شمسی کا سب سے بڑا سیارہ کون سا ہے؟",
    options: ["زمین", "مریخ", "مشتری (Jupiter)", "زحل"],
    correctIndex: 2,
    explanation: "مشتری (Jupiter) نظامِ شمسی کا سب سے بڑا سیارہ ہے۔",
  },
  {
    question: "بچوں کی مشہور نظم 'لب پہ آتی ہے دعا بن کے تمنا میری' کس نے لکھی؟",
    options: ["الطاف حسین حالی", "علامہ اقبال", "اسماعیل میرٹھی", "اکبر الہ آبادی"],
    correctIndex: 1,
    explanation: "یہ خوبصورت دعا علامہ اقبال نے بچوں کے لیے لکھی تھی۔",
  },
  {
    question: "دریائے جہلم کس شہر سے ہو کر گزرتا ہے؟",
    options: ["جموں", "سری نگر", "دہلی", "چنڈی گڑھ"],
    correctIndex: 1,
    explanation: "دریائے جہلم وادی کشمیر اور سری نگر سے ہو کر گزرتا ہے۔",
  },
  {
    question: "لفظ 'علم' کے کیا معنی ہیں؟",
    options: ["دولت", "جاننا / آگاہی", "طاقت", "سفر"],
    correctIndex: 1,
    explanation: "علم کے معنی جاننا اور آگاہی حاصل کرنا ہے۔",
  },
];

function getDaySeed(): number {
  const now = new Date();
  return (
    now.getFullYear() * 366 + (now.getMonth() + 1) * 31 + now.getDate()
  );
}

interface LeaderboardEntry {
  studentId: string;
  referenceId: string;
  studentName: string;
  currentClass: string;
  correctCount: number;
  attemptedCount: number;
  points: number;
}

export function DailyLearningCorner() {
  const seed = useMemo(() => getDaySeed(), []);
  const [activeTab, setActiveTab] = useState<"quiz" | "urdu" | "word" | "fact">(
    "quiz"
  );
  const [liveQuestions, setLiveQuestions] = useState<GkQuestion[]>(GK_QUESTIONS);
  const [questionOffset, setQuestionOffset] = useState(0);
  const [urduOffset, setUrduOffset] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [feedbackStage, setFeedbackStage] = useState<"idle" | "reveal" | "action">("idle");
  const stageTimerRef = useRef<number | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  function clearStageTimer() {
    if (stageTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => clearStageTimer();
  }, []);
  const [myScore, setMyScore] = useState<LeaderboardEntry | null>(null);
  const [isLoggedInStudent, setIsLoggedInStudent] = useState(false);

  async function refreshLeaderboard() {
    try {
      const savedToken =
        typeof window !== "undefined"
          ? window.localStorage.getItem("emphss_student_token")
          : null;
      const res = await fetch("/api/quiz-leaderboard", {
        cache: "no-store",
        headers: savedToken ? { "x-emphss-student-token": savedToken } : {},
      });
      if (!res.ok) return;
      const data = await res.json();
      setLeaderboard(data.leaderboard || []);
      setMyScore(data.myScore || null);
      setIsLoggedInStudent(Boolean(data.isLoggedInStudent));
    } catch {
      // ignore
    }
  }

  // Fetch unlimited fresh student-friendly GK questions + live leaderboard
  useEffect(() => {
    refreshLeaderboard();
    fetch("/api/daily-quiz", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.questions && data.questions.length > 0) {
          setLiveQuestions((prev) => [...data.questions, ...prev]);
        }
      })
      .catch(() => {});
  }, []);

  const currentQuestion =
    activeTab === "urdu"
      ? URDU_QUIZ_QUESTIONS[(seed + urduOffset) % URDU_QUIZ_QUESTIONS.length]
      : liveQuestions[(seed + questionOffset) % liveQuestions.length];
  const todayWord = DAILY_WORDS[seed % DAILY_WORDS.length];
  const todayFact = DAILY_FACTS[seed % DAILY_FACTS.length];

  async function handleSelectOption(idx: number) {
    // 1-Attempt Lock: Once answered (right or wrong), cannot click again on this question!
    if (selectedOption !== null) return;
    clearStageTimer();
    setSelectedOption(idx);
    const right = idx === currentQuestion.correctIndex;
    setIsCorrect(right);
    // Stage 1 (first 1.5s): clearly show right/wrong highlight right on the option itself
    setFeedbackStage("reveal");
    if (typeof window !== "undefined") {
      stageTimerRef.current = window.setTimeout(() => {
        setFeedbackStage("action");
      }, 1500);
    }

    try {
      const savedToken =
        typeof window !== "undefined"
          ? window.localStorage.getItem("emphss_student_token")
          : null;
      const res = await fetch("/api/quiz-leaderboard", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(savedToken ? { "x-emphss-student-token": savedToken } : {}),
        },
        body: JSON.stringify({ isCorrect: right }),
      });
      if (res.ok) {
        await refreshLeaderboard();
      }
    } catch {
      // ignore
    }
  }

  function handleNextQuestion() {
    clearStageTimer();
    if (activeTab === "urdu") {
      setUrduOffset((prev) => prev + 1);
    } else {
      setQuestionOffset((prev) => prev + 1);
      // Load another fresh batch when nearing the end
      if ((questionOffset + 2) % 8 === 0) {
        fetch("/api/daily-quiz", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.questions && data.questions.length > 0) {
              setLiveQuestions((prev) => [...prev, ...data.questions]);
            }
          })
          .catch(() => {});
      }
    }
    setSelectedOption(null);
    setIsCorrect(false);
    setFeedbackStage("idle");
  }

  return (
    <section id="daily-learning" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-5 pb-2 sm:px-6 sm:pt-6">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {/* Header + 4-Tab Segmented Bar */}
        <div className="border-b border-slate-100 bg-gradient-to-r from-[#0F2942] via-[#133454] to-[#0F2942] p-4 text-white sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-xs">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-heading text-base font-extrabold text-white sm:text-lg">
                  Student Daily Learning Corner
                </h2>
                <p className="text-[11px] text-amber-200/90 sm:text-xs">
                  Answer GK &amp; Urdu quizzes (+10 pts each) • New Word &amp; Fact daily
                </p>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white/10 p-1 backdrop-blur-xs">
              <button
                type="button"
                onClick={() => {
                  clearStageTimer();
                  setActiveTab("quiz");
                  setSelectedOption(null);
                  setIsCorrect(false);
                  setFeedbackStage("idle");
                }}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "quiz"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <Brain className="h-3.5 w-3.5 shrink-0" />
                <span>GK</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearStageTimer();
                  setActiveTab("urdu");
                  setSelectedOption(null);
                  setIsCorrect(false);
                  setFeedbackStage("idle");
                }}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "urdu"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <span>اردو</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("word")}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "word"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Word</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("fact")}
                className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-extrabold transition-all sm:px-3 sm:text-xs ${
                  activeTab === "fact"
                    ? "bg-amber-400 text-[#0F2942] shadow-xs"
                    : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                <span>Fact</span>
              </button>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-6">
          {/* TAB 1 & 2: GK QUIZ & URDU QUIZ */}
          {(activeTab === "quiz" || activeTab === "urdu") && (
            <div dir={activeTab === "urdu" ? "rtl" : "ltr"}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-900 uppercase">
                    Today&apos;s Challenge
                  </span>
                  {selectedOption !== null && (
                    <span
                      dir="ltr"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold transition-all ${
                        isCorrect
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {isCorrect ? "✓ Correct (+10 pts)" : "✗ Check Green Answer"}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  dir="ltr"
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-extrabold transition-all ${
                    selectedOption !== null
                      ? "bg-[#0F2942] text-amber-300 shadow-xs hover:bg-[#163B5E]"
                      : "bg-slate-100 text-[#0F2942] hover:bg-slate-200"
                  }`}
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{selectedOption !== null ? "Next Quiz →" : "Next Quiz"}</span>
                </button>
              </div>

              <h3 className="font-heading mt-2.5 text-base font-extrabold text-[#0F2942] sm:text-lg">
                {currentQuestion.question}
              </h3>

              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {currentQuestion.options.map((opt, idx) => {
                  const answered = selectedOption !== null;
                  const isSelected = selectedOption === idx;
                  const isRight = idx === currentQuestion.correctIndex;
                  let btnStyle =
                    "border-slate-200 bg-slate-50/70 text-[#0F2942] hover:border-[#0F2942]/40 hover:bg-white";
                  if (answered && isRight) {
                    btnStyle =
                      "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200";
                  } else if (answered && isSelected && !isRight) {
                    btnStyle =
                      "border-rose-400 bg-rose-50 text-rose-800 ring-2 ring-rose-200";
                  } else if (answered) {
                    btnStyle =
                      "border-slate-200 bg-slate-50/50 text-slate-400 opacity-75";
                  }

                  if (answered) {
                    return (
                      <div
                        key={opt}
                        role="status"
                        className={`flex min-h-[46px] flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all sm:text-sm ${btnStyle}`}
                      >
                        <span className="min-w-0">
                          <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md bg-white text-[11px] font-extrabold text-[#0F2942] shadow-2xs">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          {opt}
                        </span>

                        {/* Stage 1 (first 1.5s): Clear Right / Wrong visual confirmation */}
                        {isRight && (feedbackStage === "reveal" || !isCorrect) && (
                          <span
                            dir="ltr"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2 py-0.5 text-[10.5px] font-extrabold text-white shadow-2xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isCorrect ? "Correct!" : "Right Answer"}</span>
                          </span>
                        )}

                        {/* Stage 2 (after 1.5s on right answer): Animated in-place Leaderboard prompt without growing card height! */}
                        {isRight && isCorrect && feedbackStage === "action" && (
                          <Link
                            href="/quiz-leaderboard"
                            dir="ltr"
                            className="emphss-rise inline-flex shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-amber-400 to-amber-300 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0F2942] shadow-xs transition-transform hover:scale-[1.02]"
                          >
                            <Trophy className="h-3.5 w-3.5 animate-bounce text-[#0F2942]" />
                            <span>Check Rank →</span>
                          </Link>
                        )}

                        {isSelected && !isRight && (
                          <span
                            dir="ltr"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-[10.5px] font-extrabold text-white shadow-2xs"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>
                              {feedbackStage === "action" ? "Wrong • Try Next" : "Wrong"}
                            </span>
                          </span>
                        )}
                      </div>
                    );
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${btnStyle}`}
                    >
                      <span>
                        <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-md bg-white text-[11px] font-extrabold text-[#0F2942] shadow-2xs">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        {opt}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

              {/* TAB 3: FACT OF THE DAY */}
          {activeTab === "word" && (
            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/60 to-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#0F2942] px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 uppercase">
                  Word of the Day
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                  {todayWord.type}
                </span>
              </div>
              <h3 className="font-heading mt-2 text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
                {todayWord.word}
              </h3>
              <p className="mt-2 text-sm font-semibold text-slate-700">
                <strong className="text-[#0F2942]">Meaning:</strong>{" "}
                {todayWord.meaning}
              </p>
              <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-2xs sm:text-sm">
                <strong className="text-amber-700">Example:</strong> &ldquo;
                {todayWord.example}&rdquo;
              </p>
            </div>
          )}

          {/* TAB 4: FACT OF THE DAY */}
          {activeTab === "fact" && (
            <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 to-white p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white uppercase">
                  Fact of the Day
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-sky-900 shadow-2xs">
                  {todayFact.topic}
                </span>
              </div>
              <p className="font-heading mt-3 text-base leading-relaxed font-extrabold text-[#0F2942] sm:text-lg">
                {todayFact.fact}
              </p>
            </div>
          )}

          {/* GAMIFIED LIVE QUIZ CHAMPIONS SHOWCASE (Mobile-First, High Student Engagement) */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-[#0F2942] via-[#15385A] to-[#0B2034] p-4 text-white shadow-md sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold tracking-wide text-amber-300 uppercase">
                <Crown className="h-3.5 w-3.5 text-amber-300" />
                <span>EMPHSS Quiz Champions</span>
              </div>

              {isLoggedInStudent ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-[11px] font-extrabold text-emerald-200">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-300" />
                  <span>
                    Your Score: {myScore ? `${myScore.points} pts` : "0 pts"}
                  </span>
                </span>
              ) : (
                <Link
                  href="/student"
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition-colors hover:bg-white/20"
                >
                  <span>Open ID Card to Compete →</span>
                </Link>
              )}
            </div>

            {leaderboard.length > 0 ? (
              <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {leaderboard.slice(0, 3).map((leader, idx) => {
                  const isFirst = idx === 0;
                  const isSecond = idx === 1;
                  return (
                    <div
                      key={leader.studentId}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                        isFirst
                          ? "border-amber-300/70 bg-gradient-to-r from-amber-400/25 via-amber-300/15 to-white/5 shadow-xs"
                          : isSecond
                          ? "border-slate-300/30 bg-white/10"
                          : "border-amber-600/40 bg-white/8"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold shadow-xs ${
                            isFirst
                              ? "bg-amber-400 text-[#0F2942]"
                              : isSecond
                              ? "bg-slate-200 text-[#0F2942]"
                              : "bg-amber-700 text-amber-100"
                          }`}
                        >
                          {isFirst ? (
                            <Crown className="h-4 w-4" />
                          ) : (
                            <Medal className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-extrabold tracking-wider uppercase ${
                                isFirst ? "text-amber-300" : "text-slate-300"
                              }`}
                            >
                              Rank #{idx + 1}
                            </span>
                          </div>
                          <p className="truncate text-xs font-extrabold text-white sm:text-sm">
                            {leader.studentName}
                          </p>
                          <p className="truncate text-[11px] font-medium text-slate-300">
                            Class {leader.currentClass}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-right text-xs font-extrabold text-[#0F2942] shadow-2xs">
                        {leader.points} pts
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-3 flex flex-col items-start justify-between gap-3 rounded-xl border border-white/15 bg-white/8 p-3.5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3 sm:items-center">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-xs">
                    <Crown className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-heading text-xs font-extrabold text-amber-300 sm:text-sm">
                      Rank #1 Crown Is Waiting for the First Champion!
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-200 sm:text-xs">
                      Sign in once via <strong>My ID Card</strong> and answer GK or Urdu quizzes correctly (+10 pts each) to feature your Name &amp; Class right here!
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] font-medium text-slate-300">
                Only verified EMPHSS students appear on the official school leaderboard.
              </p>
              <Link
                href="/quiz-leaderboard"
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 px-5 text-xs font-extrabold text-[#0F2942] shadow-md transition-all hover:from-amber-300 hover:to-amber-200 active:scale-[0.99] sm:h-10 sm:w-auto sm:text-xs"
              >
                <Trophy className="h-4 w-4 shrink-0" />
                <span>View Full Quiz Leaderboard</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
