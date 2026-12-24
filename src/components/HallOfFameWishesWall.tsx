"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Heart,
  Loader2,
  MessageSquareHeart,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";

interface WishItem {
  id: string;
  session: string;
  authorName: string;
  authorRole: string;
  message: string;
  applause: number;
  createdAt: string;
}

const ROLE_OPTIONS = ["Parent", "Student", "Alumni", "Teacher", "Well-Wisher"] as const;

const QUICK_WISH_CHIPS = [
  "Mubarakbaad to all toppers!",
  "Proud of EMPHSS Bawli!",
  "Well done students & teachers!",
  "Best wishes for a bright future!",
];

function formatWishDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function getRolePillClass(role: string): string {
  switch (role) {
    case "Parent":
      return "bg-amber-100 text-amber-900";
    case "Teacher":
      return "bg-[#0F2942] text-amber-300";
    case "Student":
      return "bg-sky-100 text-sky-900";
    case "Alumni":
      return "bg-emerald-100 text-emerald-900";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export function HallOfFameWishesWall({
  session,
  onCelebrate,
}: {
  session: string;
  onCelebrate?: () => void;
}) {
  const [wishes, setWishes] = useState<WishItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const [authorName, setAuthorName] = useState("");
  const [authorRole, setAuthorRole] = useState<string>("Parent");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [applaudedIds, setApplaudedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("emphss_hof_applauded");
      if (saved) setApplaudedIds(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    const isDemo =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("demo") === "1";
    const qs = new URLSearchParams();
    if (session) qs.set("session", session);
    if (isDemo) qs.set("demo", "1");

    fetch(`/api/hall-of-fame/wishes?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setWishes(Array.isArray(data.wishes) ? data.wishes : []);
        setTotalCount(Number(data.totalCount) || 0);
        setIsAdmin(Boolean(data.isAdmin));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    const trimmedName = authorName.trim();
    const trimmedMsg = message.trim();
    if (trimmedName.length < 2) {
      setFeedback({ type: "err", text: "Please enter your name." });
      return;
    }
    if (trimmedMsg.length < 4) {
      setFeedback({
        type: "err",
        text: "Please write a short wish or feedback.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const isDemo =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("demo") === "1";
      const res = await fetch(
        `/api/hall-of-fame/wishes${isDemo ? "?demo=1" : ""}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session,
            authorName: trimmedName,
            authorRole,
            message: trimmedMsg,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.error || "Unable to post your wish.",
        });
        return;
      }
      if (data.wish) {
        setWishes((prev) => [data.wish, ...prev]);
        setTotalCount((c) => c + 1);
      }
      setAuthorName("");
      setMessage("");
      setFeedback({
        type: "ok",
        text: "Thank you! Your congratulation & feedback is now live.",
      });
      onCelebrate?.();
    } catch {
      setFeedback({
        type: "err",
        text: "Network error. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApplaud(id: string) {
    if (applaudedIds[id]) return;
    const nextMap = { ...applaudedIds, [id]: true };
    setApplaudedIds(nextMap);
    try {
      window.localStorage.setItem(
        "emphss_hof_applauded",
        JSON.stringify(nextMap)
      );
    } catch {
      // ignore
    }
    setWishes((prev) =>
      prev.map((w) => (w.id === id ? { ...w, applause: w.applause + 1 } : w))
    );
    const isDemo =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("demo") === "1";
    fetch(`/api/hall-of-fame/wishes${isDemo ? "?demo=1" : ""}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  }

  async function handleDelete(id: string) {
    if (!isAdmin) return;
    const res = await fetch(
      `/api/hall-of-fame/wishes?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setWishes((prev) => prev.filter((w) => w.id !== id));
      setTotalCount((c) => Math.max(0, c - 1));
    }
  }

  const visibleWishes = showAll ? wishes : wishes.slice(0, 6);

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
      {/* Compact Single-Line Header */}
      <div className="flex items-center justify-between gap-2 border-b-2 border-amber-400 bg-gradient-to-r from-[#071829] via-[#0F2942] to-[#163B5E] px-4 py-3 text-white sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-[#0F2942] shadow-2xs">
            <MessageSquareHeart className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading truncate text-sm font-extrabold text-white sm:text-base">
              Result Wishes &amp; Feedback
            </h2>
            <p className="truncate text-[10.5px] text-amber-200">
              Congratulate our toppers &amp; share your blessings
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-300">
          {totalCount} {totalCount === 1 ? "Wish" : "Wishes"}
        </span>
      </div>

      <div className="space-y-4 p-3.5 sm:p-5">
        {/* Compact Composer */}
        <form
          onSubmit={handleSubmit}
          className="space-y-2.5 rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/55 via-white to-slate-50/70 p-3 sm:p-4"
        >
          {/* 1-Tap Quick Congratulation Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-800 uppercase">
              <Sparkles className="h-3 w-3 text-amber-600" />
              Quick Wish:
            </span>
            {QUICK_WISH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setMessage(chip)}
                className="rounded-full border border-amber-300/80 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#0F2942] transition hover:border-amber-400 hover:bg-amber-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your Name (e.g. Tariq Ahmed)"
              maxLength={45}
              className="h-9.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2942] outline-none focus:border-[#0F2942] sm:col-span-2"
            />
            <select
              aria-label="Your Role"
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value)}
              className="h-9.5 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F2942] outline-none focus:border-[#0F2942]"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={2}
              maxLength={240}
              placeholder="Write your congratulations for the toppers or feedback for EMPHSS Bawli..."
              className="w-full flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0F2942] outline-none focus:border-[#0F2942]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E] disabled:opacity-60 sm:h-auto sm:px-5"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Post Wish</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold ${
                feedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}
        </form>

        {/* Wishes Feed */}
        {loading ? (
          <div className="flex items-center justify-center py-6 text-xs font-semibold text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading wishes...
          </div>
        ) : wishes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-6 text-center text-xs font-semibold text-slate-500">
            Be the first to congratulate our EMPHSS toppers!
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {visibleWishes.map((w) => {
                const liked = Boolean(applaudedIds[w.id]);
                return (
                  <div
                    key={w.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/45 p-3 transition hover:border-amber-300/80 hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-[#0F2942]">
                            {w.authorName}
                          </span>
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${getRolePillClass(
                              w.authorRole
                            )}`}
                          >
                            {w.authorRole}
                          </span>
                        </div>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                          {formatWishDate(w.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                        {w.message}
                      </p>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/70 pt-2">
                      <button
                        type="button"
                        onClick={() => void handleApplaud(w.id)}
                        disabled={liked}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-extrabold transition ${
                          liked
                            ? "bg-amber-100 text-amber-900"
                            : "bg-white text-slate-600 hover:bg-amber-50 hover:text-[#0F2942]"
                        }`}
                      >
                        <Heart
                          className={`h-3 w-3 ${
                            liked ? "fill-rose-500 text-rose-500" : "text-rose-500"
                          }`}
                        />
                        <span>{w.applause > 0 ? w.applause : "Applaud"}</span>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(w.id)}
                          title="Remove wish (Admin)"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-rose-600 transition hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {wishes.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAll((p) => !p)}
                className="flex h-9 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-[#0F2942] transition hover:bg-slate-100"
              >
                {showAll
                  ? "Show Fewer Wishes"
                  : `View All ${wishes.length} Wishes`}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
