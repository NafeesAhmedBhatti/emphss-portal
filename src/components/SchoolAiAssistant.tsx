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
  Volume2,
  VolumeX,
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
  speechText?: string;
  links?: ActionLink[];
}

const STUDENT_SUGGESTIONS = [
  "U3 ke paper kab se start ho rahe hain?",
  "School mein chhutti kis date ko hai?",
  "Kafayat Sir aur Khalid Sir ka number kya hai?",
  "Form kaise bharun aur ID Card kaise download karun?",
];

const FACULTY_SUGGESTIONS = [
  "Meri class mein kitne student enroll ho chuke hain?",
  "4th class mein kitne bache aa gaye hain?",
  "Kitne bache pending approval mein hain?",
  "Award Roll ka kya status hai?",
  "Gaadiyon (Transport routes) par kitne bache aate hain?",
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
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      text:
        variant === "faculty"
          ? `Assalamu Alaikum / Welcome to EMPHSS Faculty AI! Aap mujhse bol kar (Mic) ya likh kar apni class${
              teacherClassHint ? ` (Class ${teacherClassHint})` : ""
            } ki live enrollment, pending student approvals, Award Roll status, ya transport route counting Roman English mein puch sakte hain.`
          : "Assalamu Alaikum / Welcome to EMPHSS Smart AI Helpdesk! Aap mujhse Mic दबाकर bol kar ya likh kar exam papers, school chhutti (holidays), Principal Kafayat Sir / Khalid Sir ka phone number, Student Form, ya ID Card download ke baare mein puch sakte hain.",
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
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function speakText(textToRead: string) {
    if (
      !voiceEnabled ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const cleaned = textToRead
        .replace(/[•*#]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /hi-IN|en-IN/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang)) ||
        null;
      if (preferred) {
        utterance.voice = preferred;
        utterance.lang = preferred.lang;
      } else {
        utterance.lang = "en-IN";
      }
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis unsupported errors
    }
  }

  async function askQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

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
        "Maaf kijiye, abhi jawab load nahi ho paya. Kripya dobara puchhein.";
      const speech = data.speechText || replyText;

      msgSeqRef.current += 1;
      const aiMsg: ChatMessage = {
        id: `a-${msgSeqRef.current}`,
        role: "assistant",
        text: replyText,
        speechText: speech,
        links: Array.isArray(data.links) ? data.links : undefined,
      };
      setMessages((prev) => [...prev, aiMsg]);
      speakText(speech);
    } catch {
      msgSeqRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${msgSeqRef.current}`,
          role: "assistant",
          text: "Network connection slow hai. Kripya ek second baad dobara try karein.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function toggleVoiceMic() {
    if (typeof window === "undefined") return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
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
          text: "Aapke browser mein Voice Mic supported nahi hai (Chrome ya Edge browser use karein), ya neeche box mein type karke puchhein.",
        },
      ]);
      return;
    }

    try {
      const rec = new SpeechRec();
      // hi-IN recognizes Hindi, Urdu/Hinglish, and English words seamlessly on mobile
      rec.lang = "hi-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setListening(true);
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || "";
        if (transcript.trim()) {
          setInput(transcript.trim());
          askQuestion(transcript.trim());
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
                <div className="flex items-center gap-1.5">
                  <h3 className="font-heading truncate text-sm font-extrabold text-white">
                    {variant === "faculty"
                      ? "EMPHSS Faculty AI"
                      : "EMPHSS Smart AI"}
                  </h3>
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[9.5px] font-bold text-amber-300">
                    {variant === "faculty" ? "Staff Live Data" : "Voice + Text"}
                  </span>
                </div>
                <p className="truncate text-[10.5px] text-slate-300">
                  {variant === "faculty"
                    ? "Ask Class Counts, Approvals & Award Roll"
                    : "Ask in Roman English, Hindi Voice or English"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next && typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                title={voiceEnabled ? "Mute Voice Reply" : "Enable Voice Reply"}
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  voiceEnabled
                    ? "border-amber-400/50 bg-amber-400/20 text-amber-300"
                    : "border-white/15 bg-white/10 text-slate-300"
                }`}
              >
                {voiceEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                aria-label="Close AI Assistant"
                onClick={() => {
                  setOpen(false);
                  if (typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Role-Specific Question Chips */}
          <div className="border-b border-slate-100 bg-slate-50/90 px-3 py-2">
            <p className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              {variant === "faculty"
                ? "Quick Faculty Queries (Tap to Ask):"
                : "Quick Student Questions (Tap to Ask):"}
            </p>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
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
                    <div className="mb-1 flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0F2942] uppercase">
                        <Bot className="h-3 w-3 text-amber-600" />
                        {variant === "faculty"
                          ? "EMPHSS Faculty AI"
                          : "EMPHSS AI"}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakText(m.speechText || m.text)}
                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-amber-700 hover:bg-amber-50"
                        title="Listen to reply"
                      >
                        <Volume2 className="h-3 w-3" />
                        Listen
                      </button>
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
                <span>Checking live school records...</span>
              </div>
            )}
          </div>

          {/* Input & Voice Mic Bar */}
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
              title="Tap & Speak in Hindi, Roman English, or English"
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
                  ? "Bolिये... Listening (Hindi / English)..."
                  : variant === "faculty"
                  ? "Ask class count, pending, award roll..."
                  : "Ask exam, holiday, number, ID card..."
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
        /* Floating Launcher Pill */
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 rounded-full border-2 border-amber-400 bg-gradient-to-r from-[#0F2942] to-[#173E63] py-2.5 pr-4 pl-3 text-white shadow-xl transition-all hover:scale-103 hover:shadow-2xl"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-xs">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-left">
            <span className="block text-[10px] font-bold tracking-wider text-amber-300 uppercase">
              {variant === "faculty" ? "Live Faculty AI" : "Voice & Text AI"}
            </span>
            <span className="font-heading block text-xs font-extrabold text-white">
              {variant === "faculty" ? "Ask School AI" : "Ask EMPHSS AI"}
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
