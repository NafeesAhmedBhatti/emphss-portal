"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";

type AiLang = "auto" | "en" | "ur";

interface NavLink {
  label: string;
  href: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  language?: "en" | "ur" | "roman";
  navLinks?: NavLink[];
}

interface AiBootstrap {
  enabled: boolean;
  role: string;
  displayName: string;
  proactiveAlert?: string | null;
  suggestedPrompts: string[];
}

export function EmphssAiWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [boot, setBoot] = useState<AiBootstrap | null>(null);
  const messageSequence = useRef(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState<AiLang>("auto");
  const [sending, setSending] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const prevRoleRef = useRef<string | null>(null);

  const hasBottomNav =
    pathname?.startsWith("/admin") || pathname?.startsWith("/teacher");

  useEffect(() => {
    if (!open) return;
    let active = true;
    const pathParam = encodeURIComponent(pathname || "/");
    fetch(`/api/ai/chat?path=${pathParam}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        // CRITICAL SECURITY: Clear conversation history immediately on logout or role switch!
        if (prevRoleRef.current && prevRoleRef.current !== data.role) {
          setMessages([]);
          setInput("");
        }
        prevRoleRef.current = data.role;
        setBoot(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname, open]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    });
  }, [messages, sending, open]);

  function renderInlineTokens(text: string) {
    // Split on **bold** and +91 phone numbers so phone numbers become clickable Call pills!
    const tokenRegex = /(\*\*[^*]+\*\*|\+91[\s-]?\d{10}|\b\d{10}\b)/g;
    const parts = text.split(tokenRegex);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={i} className="font-extrabold text-[#0F2942]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (/^(\+91[\s-]?)?\d{10}$/.test(part.trim())) {
        const cleanTel = part.replace(/[\s-]+/g, "");
        return (
          <a
            key={i}
            dir="ltr"
            href={`tel:${cleanTel}`}
            className="mx-0.5 inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11.5px] font-extrabold text-emerald-800 transition-colors hover:bg-emerald-100"
          >
            {part}
          </a>
        );
      }
      return <span key={i}>{part.replace(/\*/g, "")}</span>;
    });
  }

  function renderFormattedContent(text: string) {
    const lines = text.split("\n").filter((l) => l.trim().length > 0);
    return (
      <div className="space-y-2">
        {lines.map((line, lineIdx) => {
          const trimmed = line.trim().replace(/^#{1,4}\s+/, "");
          const isBullet = /^[•*-]\s+/.test(trimmed);
          const isNumbered = /^\d+\.\s+/.test(trimmed);

          if (isBullet) {
            const body = trimmed.replace(/^[•*-]\s+/, "");
            return (
              <div
                key={lineIdx}
                className="flex items-start gap-2 rounded-xl bg-slate-50/90 px-2.5 py-1.5 text-[12.5px] leading-snug text-slate-700"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <div className="min-w-0 flex-1">{renderInlineTokens(body)}</div>
              </div>
            );
          }

          if (isNumbered) {
            const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
            const num = match?.[1] || "";
            const body = match?.[2] || trimmed;
            return (
              <div
                key={lineIdx}
                className="flex items-start gap-2 rounded-xl bg-slate-50/90 px-2.5 py-1.5 text-[12.5px] leading-snug text-slate-700"
              >
                <span className="shrink-0 font-extrabold text-amber-700">
                  {num}
                </span>
                <div className="min-w-0 flex-1">{renderInlineTokens(body)}</div>
              </div>
            );
          }

          return (
            <p
              key={lineIdx}
              className={
                lineIdx === 0 && lines.length > 1
                  ? "border-b border-slate-100 pb-1.5 text-[13px] font-extrabold text-[#0F2942]"
                  : "text-[12.5px] leading-relaxed text-slate-700"
              }
            >
              {renderInlineTokens(trimmed)}
            </p>
          );
        })}
      </div>
    );
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const sequence = ++messageSequence.current;
    const userMsg: ChatMessage = {
      id: `u-${sequence}`,
      role: "user",
      content: text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          language,
          currentPath: pathname || "/",
          history: nextHistory.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const data = await res.json();
      const botMsg: ChatMessage = {
        id: `a-${sequence}`,
        role: "assistant",
        content: res.ok
          ? data.reply
          : data.error || "Sorry, something went wrong. Please try again.",
        language: data.language || "en",
        navLinks: Array.isArray(data.navLinks) ? data.navLinks : [],
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${sequence}`,
          role: "assistant",
          content:
            "Network error. Please check your internet connection and try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  if (boot && !boot.enabled) return null;

  const roleLabel =
    boot?.role === "principal"
      ? "Principal Mode"
      : boot?.role === "accountant"
        ? "Accounts Mode"
        : boot?.role === "admin"
          ? "Admin Mode"
          : boot?.role === "teacher"
            ? "Teacher Mode"
            : boot?.role === "office"
              ? "Office Mode"
              : boot?.role === "student"
                ? "Student Helpdesk"
                : "School Helpdesk";

  return (
    <>
      {/* Premium Floating AI Launcher (Official EMPHSS Royal Crest + AI Sparkle) */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open EMPHSS AI Assistant"
          className={`no-print group fixed right-3.5 z-40 inline-flex items-center gap-2 rounded-full border-2 border-amber-400 bg-gradient-to-br from-[#0F2942] via-[#15385A] to-[#0B2034] p-1.5 text-white shadow-[0_10px_28px_rgba(15,41,66,0.45)] ring-4 ring-amber-400/20 transition-all hover:scale-105 hover:ring-amber-400/40 active:scale-95 sm:right-5 sm:py-1.5 sm:pr-4 sm:pl-1.5 ${
            hasBottomNav ? "bottom-20 md:bottom-6" : "bottom-4 sm:bottom-6"
          }`}
        >
          <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white p-1 shadow-inner ring-2 ring-amber-400">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/emphss-crest-192-v3.png"
              alt="EMPHSS AI"
              className="h-full w-full object-contain"
            />
            <span className="absolute -right-1 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#0F2942] shadow-xs">
              <Sparkles className="h-2.5 w-2.5" />
            </span>
          </span>
          <span className="hidden text-xs font-extrabold tracking-wide text-white sm:inline">
            EMPHSS AI
          </span>
        </button>
      )}

      {/* Tap-Outside Backdrop to Close AI Window */}
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="no-print fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[1px]"
        />
      )}

      {/* Compact Half-Screen Mobile Sheet & Clean Desktop Drawer */}
      {open && (
        <div className="no-print fixed right-3 bottom-3 left-3 z-50 flex h-[62dvh] max-h-[540px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl sm:right-5 sm:bottom-5 sm:left-auto sm:h-[550px] sm:max-h-[calc(100dvh-2.5rem)] sm:w-[400px]">
          {/* Header with Official EMPHSS Royal Crest Badge */}
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#0F2942] via-[#15385A] to-[#0B2034] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white p-1 shadow-sm ring-2 ring-amber-400">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/emphss-crest-192-v3.png"
                  alt="EMPHSS AI Crest"
                  className="h-full w-full object-contain"
                />
                <span className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[#0F2942]">
                  <Sparkles className="h-2.5 w-2.5" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-heading truncate text-sm font-extrabold tracking-tight">
                  EMPHSS AI Assistant
                </p>
                <p className="truncate text-[11px] font-semibold text-amber-300">
                  {roleLabel}
                  {boot?.displayName && boot.role !== "public"
                    ? ` • ${boot.displayName}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setMessages([])}
                title="New Conversation"
                className="rounded-lg bg-white/10 p-1.5 text-slate-200 transition-colors hover:bg-white/20"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Assistant"
                className="rounded-lg bg-white/10 p-1.5 text-slate-200 transition-colors hover:bg-rose-600 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Clean Language Selector Bar (Auto | English | اردو) */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2">
            <span className="text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
              Language
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "auto", label: "Auto" },
                  { id: "en", label: "English" },
                  { id: "ur", label: "اردو" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    language === opt.id
                      ? "bg-[#0F2942] text-amber-300 shadow-2xs"
                      : "text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Messages Area (Buttery-Smooth Isolated Scrolling) */}
          <div
            ref={scrollContainerRef}
            style={{ WebkitOverflowScrolling: "touch" }}
            className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain scroll-smooth bg-[#F8FAFC] p-4"
          >
            {messages.length === 0 ? (
              <div className="space-y-3.5">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <p className="font-heading text-sm font-extrabold text-[#0F2942]">
                    Welcome to EMPHSS AI
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Your official school assistant for EMPHSS Bawli. Ask any
                    school-related question in <strong>English</strong> or{" "}
                    <strong>اردو</strong>.
                  </p>
                  {boot?.proactiveAlert && (
                    <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] font-bold text-amber-900">
                      {boot.proactiveAlert}
                    </div>
                  )}
                </div>

                {boot?.suggestedPrompts && boot.suggestedPrompts.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                      Quick Questions
                    </p>
                    <div className="flex flex-col gap-2">
                      {boot.suggestedPrompts.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendMessage(q)}
                          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-semibold text-[#0F2942] shadow-2xs transition-all hover:border-amber-400 hover:bg-amber-50/40 active:scale-[0.98]"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${
                    m.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    dir={m.language === "ur" ? "rtl" : "ltr"}
                    className={`max-w-[90%] rounded-2xl px-4 py-3 shadow-2xs ${
                      m.language === "ur"
                        ? "text-[14px] leading-loose"
                        : "text-[13px] leading-relaxed"
                    } ${
                      m.role === "user"
                        ? "bg-[#0F2942] font-medium text-white"
                        : "border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    {m.role === "assistant"
                      ? renderFormattedContent(m.content)
                      : m.content}
                  </div>

                  {m.navLinks && m.navLinks.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.navLinks.map((link) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-extrabold text-amber-300 shadow-sm transition-all hover:bg-[#163B5E] active:scale-95"
                        >
                          {link.label}
                          <ArrowUpRight className="h-3.5 w-3.5 text-amber-400" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#0F2942]" />
                Thinking...
              </div>
            )}
          </div>

          {/* Clean Text Input Bar (Zero Voice Clutter) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a school question..."
              className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-[#0F2942] focus:border-[#0F2942] focus:bg-white focus:outline-none"
            />

            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send Message"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-amber-300 shadow-xs transition-colors hover:bg-[#163B5E] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
