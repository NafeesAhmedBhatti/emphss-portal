"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  X,
} from "lucide-react";

interface ActionLink {
  label: string;
  href: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  links?: ActionLink[];
}

const STUDENT_SUGGESTIONS = [
  "When do exams start?",
  "Upcoming school holidays",
  "Principal & Office contact numbers",
  "How to fill form & download ID card?",
];

const FACULTY_SUGGESTIONS = [
  "How many students are enrolled in my class?",
  "How many students in Class 4th?",
  "How many students are pending approval?",
  "What is the Award Roll status?",
  "Transport route student counts",
];

export function SchoolAiAssistant({
  variant = "student",
  teacherClassHint,
}: {
  variant?: "student" | "faculty";
  teacherClassHint?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      text:
        variant === "faculty"
          ? `Welcome to EMPHSS AI! Ask about live class enrollment${
              teacherClassHint ? ` (Class ${teacherClassHint})` : ""
            }, pending student approvals, Award Roll status, or transport route counts.`
          : "Welcome to EMPHSS AI! Ask any question about exam schedules, school holidays, official contact numbers, student registration, or downloading your ID card.",
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const msgSeqRef = useRef(1);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  async function askQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
    }

    msgSeqRef.current += 1;
    const userMsg: ChatMessage = {
      id: `u-${msgSeqRef.current}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = await res.json();
      const replyText =
        data.reply ||
        data.error ||
        "Unable to load response right now. Please try again.";

      msgSeqRef.current += 1;
      const aiMsg: ChatMessage = {
        id: `a-${msgSeqRef.current}`,
        role: "assistant",
        text: replyText,
        links: Array.isArray(data.links) ? data.links : undefined,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      msgSeqRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${msgSeqRef.current}`,
          role: "assistant",
          text: "Network error. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function toggleVoiceMic() {
    if (typeof window === "undefined") return;

    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      msgSeqRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `mic-err-${msgSeqRef.current}`,
          role: "assistant",
          text: "Voice input is not supported in this browser. Please use Chrome/Edge or type your question below.",
        },
      ]);
      return;
    }

    try {
      const rec = new SpeechRec();
      // en-IN captures English & Roman English/Hindi phrases cleanly into the input box; user then clicks Send
      rec.lang = "en-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      const baseInput = input.trim() ? `${input.trim()} ` : "";

      rec.onstart = () => {
        setListening(true);
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setInput(`${baseInput}${transcript.trim()}`);
        }
      };
      rec.onerror = () => {
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
    }
  }

  const suggestions =
    variant === "faculty" ? FACULTY_SUGGESTIONS : STUDENT_SUGGESTIONS;

  return (
    <div className="no-print fixed right-3 bottom-3 z-50 sm:right-5 sm:bottom-5">
      {/* Open Assistant Panel */}
      {open ? (
        <div className="flex max-h-[84vh] w-[calc(100vw-1.5rem)] max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          {/* Top Gradient Header */}
          <div className="flex items-center justify-between gap-2 border-b-4 border-amber-500 bg-gradient-to-r from-[#0F2942] via-[#153A5C] to-[#0F2942] px-4 py-3.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-heading truncate text-sm font-extrabold text-white">
                  EMPHSS AI
                </h3>
                <p className="truncate text-[10.5px] text-slate-300">
                  {variant === "faculty"
                    ? "Faculty & Live School Data Assistant"
                    : "Official School Assistant"}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close EMPHSS AI"
              onClick={() => {
                setOpen(false);
                if (listening && recognitionRef.current) {
                  try {
                    recognitionRef.current.stop();
                  } catch {
                    // ignore
                  }
                  setListening(false);
                }
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Role-Specific Question Chips (English) */}
          <div className="border-b border-slate-100 bg-slate-50/90 px-3 py-2">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {suggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => askQuestion(q)}
                  className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#0F2942] shadow-2xs transition-colors hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Messages Scroll Container */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-3.5 text-xs sm:max-h-80"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-line shadow-2xs ${
                    m.role === "user"
                      ? "rounded-br-xs bg-[#0F2942] font-semibold text-white"
                      : "rounded-bl-xs border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {m.role === "assistant" && (
                    <div className="mb-1 flex items-center gap-1.5 border-b border-slate-100 pb-1">
                      <Bot className="h-3 w-3 text-amber-600" />
                      <span className="text-[10px] font-extrabold text-[#0F2942] uppercase">
                        EMPHSS AI
                      </span>
                    </div>
                  )}
                  <p>{m.text}</p>

                  {m.links && m.links.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                      {m.links.map((lnk) =>
                        lnk.href.startsWith("tel:") ? (
                          <a
                            key={lnk.href + lnk.label}
                            href={lnk.href}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            {lnk.label}
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
                        ) : (
                          <Link
                            key={lnk.href + lnk.label}
                            href={lnk.href}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0F2942] px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-[#163B5E]"
                          >
                            {lnk.label}
                            <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                <span>EMPHSS AI is typing...</span>
              </div>
            )}
          </div>

          {/* Input & Voice Mic Bar (Speak into input box, then click Send) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="flex items-center gap-1.5 border-t border-slate-200 bg-white p-2.5"
          >
            <button
              type="button"
              onClick={toggleVoiceMic}
              title={listening ? "Stop voice input" : "Speak your question"}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all ${
                listening
                  ? "animate-pulse border-rose-500 bg-rose-600 text-white shadow-md"
                  : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
            >
              {listening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                listening
                  ? "Listening... Speak now, then tap Send"
                  : "Type or use mic, then tap Send..."
              }
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 outline-none focus:border-[#0F2942] focus:bg-white"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400 shadow-xs hover:bg-[#163B5E] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        /* Floating Launcher Button — EMPHSS AI */
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2 rounded-full border-2 border-amber-400 bg-gradient-to-r from-[#0F2942] to-[#173E63] py-2.5 pr-4 pl-3 text-white shadow-xl transition-all hover:scale-103 hover:shadow-2xl"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-xs">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="font-heading text-xs font-extrabold tracking-wide text-white">
            EMPHSS AI
          </span>
        </button>
      )}
    </div>
  );
}
