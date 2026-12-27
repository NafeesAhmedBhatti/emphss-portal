"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Heart,
  Loader2,
  MessageSquareHeart,
  PenLine,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { CustomSelect, type CustomSelectOption } from "@/components/CustomSelect";

export interface WishItem {
  id: string;
  session: string;
  authorName: string;
  authorRole: string;
  message: string;
  applause: number;
  createdAt: string;
}

const ROLE_OPTIONS: CustomSelectOption[] = [
  { value: "Parent", label: "Parent" },
  { value: "Student", label: "Student" },
  { value: "Alumni", label: "Alumni" },
  { value: "Teacher", label: "Teacher" },
  { value: "Well-Wisher", label: "Well-Wisher" },
];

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

function getRoleStyle(role: string): { pill: string; avatar: string } {
  switch (role) {
    case "Parent":
      return {
        pill: "bg-amber-100 text-amber-900",
        avatar: "bg-amber-100 text-amber-900 border-amber-300",
      };
    case "Teacher":
      return {
        pill: "bg-[#0F2942] text-amber-300",
        avatar: "bg-[#0F2942] text-amber-300 border-[#0F2942]",
      };
    case "Student":
      return {
        pill: "bg-sky-100 text-sky-900",
        avatar: "bg-sky-100 text-sky-900 border-sky-300",
      };
    case "Alumni":
      return {
        pill: "bg-emerald-100 text-emerald-900",
        avatar: "bg-emerald-100 text-emerald-900 border-emerald-300",
      };
    default:
      return {
        pill: "bg-slate-100 text-slate-700",
        avatar: "bg-slate-100 text-slate-700 border-slate-300",
      };
  }
}

function getInitials(name: string): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "E";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * 1-Tap Bottom-Sheet / Modal Wish Composer — opens from ANYWHERE on Hall of Fame
 * without forcing visitors to scroll all the way down!
 */
export function SendWishModal({
  open,
  session,
  onClose,
  onWishPosted,
}: {
  open: boolean;
  session: string;
  onClose: () => void;
  onWishPosted: (wish: WishItem) => void;
}) {
  const [authorName, setAuthorName] = useState("");
  const [authorRole, setAuthorRole] = useState<string>("Parent");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErrorText(null);

    const trimmedName = authorName.trim();
    const trimmedMsg = message.trim();
    if (trimmedName.length < 2) {
      setErrorText("Please enter your name.");
      return;
    }
    if (trimmedMsg.length < 4) {
      setErrorText("Please tap a quick wish or write a short message.");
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
        setErrorText(data.error || "Unable to post your wish.");
        return;
      }
      if (data.wish) {
        onWishPosted(data.wish);
      }
      setAuthorName("");
      setMessage("");
      onClose();
    } catch {
      setErrorText("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-amber-300/80 bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 bg-gradient-to-r from-[#FFFDF7] via-white to-[#FFF8E7] px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-[#0F2942] shadow-xs">
              <MessageSquareHeart className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-heading truncate text-sm font-black text-[#0F2942] sm:text-base">
                Send Wishes &amp; Feedback
              </h3>
              <p className="truncate text-[11px] font-medium text-slate-500">
                Congratulate our EMPHSS Bawli toppers
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close Send Wish dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-3.5 p-4 sm:p-5">
          <div>
            <p className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
              <Sparkles className="h-3 w-3 text-amber-500" />
              Tap a Quick Wish
            </p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {QUICK_WISH_CHIPS.map((chip) => {
                const isActive = message.trim() === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setMessage(chip)}
                    className={`rounded-xl border px-3 py-2 text-left text-[11.5px] font-bold transition ${
                      isActive
                        ? "border-[#0F2942] bg-[#0F2942] text-amber-300 shadow-2xs"
                        : "border-amber-200/90 bg-amber-50/40 text-[#0F2942] hover:border-amber-400 hover:bg-amber-50"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your Name (e.g. Tariq Ahmed)"
              maxLength={45}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2942] outline-none transition focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/10 sm:col-span-3"
            />
            <div className="sm:col-span-2">
              <CustomSelect
                value={authorRole}
                onChange={setAuthorRole}
                options={ROLE_OPTIONS}
                size="sm"
                align="right"
                ariaLabel="Select your role"
                placeholder="Select Role"
              />
            </div>
          </div>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            maxLength={240}
            placeholder="Write your congratulations for our toppers or feedback for EMPHSS Bawli..."
            className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-[#0F2942] outline-none transition focus:border-[#0F2942] focus:ring-2 focus:ring-[#0F2942]/10"
          />

          {errorText && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800">
              {errorText}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-5 text-xs font-extrabold text-amber-300 shadow-sm transition hover:bg-[#163B5E] disabled:opacity-60 sm:flex-none"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Post Wish</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Clean Community Greeting Wall at the bottom of Hall of Fame.
 * Uses the same 1-Tap SendWishModal so the wall stays light, airy, and readable!
 */
export function HallOfFameWishesWall({
  wishes,
  totalCount,
  isAdmin,
  loading,
  justPostedNotice,
  onOpenCompose,
  onApplaud,
  onDelete,
}: {
  wishes: WishItem[];
  totalCount: number;
  isAdmin: boolean;
  loading: boolean;
  justPostedNotice: boolean;
  onOpenCompose: () => void;
  onApplaud: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const [applaudedIds, setApplaudedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("emphss_hof_applauded");
      if (saved) {
        const restored = JSON.parse(saved);
        const frame = requestAnimationFrame(() => setApplaudedIds(restored));
        return () => cancelAnimationFrame(frame);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function handleLocalApplaud(id: string) {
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
    onApplaud(id);
  }

  const visibleWishes = showAll ? wishes : wishes.slice(0, 6);

  return (
    <section
      id="wishes"
      className="scroll-mt-24 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm"
    >
      {/* Airy Warm-Ivory Header with 1-Tap Write Wish CTA */}
      <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 bg-gradient-to-r from-[#FFFDF7] via-white to-[#FFF8E7] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-[#0F2942] shadow-xs">
            <MessageSquareHeart className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading truncate text-sm font-black text-[#0F2942] sm:text-base">
              Wishes &amp; Feedback
            </h2>
            <p className="truncate text-[11px] font-medium text-slate-500">
              {totalCount} {totalCount === 1 ? "blessing" : "blessings"} shared
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenCompose}
          className="inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-xl bg-[#0F2942] px-3 text-[11px] font-extrabold whitespace-nowrap text-amber-300 shadow-2xs transition hover:bg-[#163B5E]"
        >
          <PenLine className="h-3.5 w-3.5" />
          <span>Send Wish</span>
        </button>
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        {justPostedNotice && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Thank you! Your congratulation is now live on the wall.</span>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-6 text-xs font-semibold text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading wishes...
          </div>
        ) : wishes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-amber-300/80 bg-amber-50/35 px-4 py-6 text-center">
            <p className="text-xs font-bold text-[#0F2942]">
              Be the first to congratulate our EMPHSS toppers!
            </p>
            <button
              type="button"
              onClick={onOpenCompose}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2 text-xs font-extrabold text-amber-300 shadow-xs transition hover:bg-[#163B5E]"
            >
              <PenLine className="h-3.5 w-3.5" />
              <span>Write First Wish</span>
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {visibleWishes.map((w) => {
                const liked = Boolean(applaudedIds[w.id]);
                const rs = getRoleStyle(w.authorRole);
                return (
                  <div
                    key={w.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/40 p-3.5 transition hover:border-amber-300 hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-black ${rs.avatar}`}
                          >
                            {getInitials(w.authorName)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#0F2942]">
                              {w.authorName}
                            </p>
                            <span
                              className={`inline-block rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${rs.pill}`}
                            >
                              {w.authorRole}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 text-[10px] font-semibold whitespace-nowrap text-slate-400">
                          {formatWishDate(w.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                        “{w.message}”
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-200/60 pt-2">
                      <button
                        type="button"
                        onClick={() => handleLocalApplaud(w.id)}
                        disabled={liked}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                          liked
                            ? "bg-rose-50 text-rose-700"
                            : "bg-white text-slate-600 hover:bg-amber-50 hover:text-[#0F2942]"
                        }`}
                      >
                        <Heart
                          className={`h-3 w-3 ${
                            liked
                              ? "fill-rose-500 text-rose-500"
                              : "text-rose-500"
                          }`}
                        />
                        <span>{w.applause > 0 ? w.applause : "Applaud"}</span>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onDelete(w.id)}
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
          </>
        )}
      </div>
    </section>
  );
}
