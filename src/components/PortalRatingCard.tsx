"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Sparkles, Star } from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";

const STAR_LABELS: Record<number, string> = {
  1: "1 Star • Needs Improvement",
  2: "2 Stars • Fair",
  3: "3 Stars • Good Experience",
  4: "4 Stars • Very Good & Helpful",
  5: "5 Stars • Excellent — Loved This Portal!",
};

const TEACHER_ROLE_OPTIONS = [
  {
    value: "Faculty / School Teacher",
    label: "Faculty / School Teacher",
    badge: "Teacher",
  },
  {
    value: "Principal",
    label: "Principal",
    badge: "Principal",
  },
  {
    value: "School Staff",
    label: "School Staff",
    badge: "Staff",
  },
];

const STUDENT_CLASS_OPTIONS = [
  { value: "", label: "Select Your Class (optional)" },
  ...CLASS_ORDER.map((c) => ({
    value: c,
    label:
      c === "Nursery" || c === "LKG" || c === "UKG"
        ? `Student • ${c}`
        : `Student • Class ${c}`,
  })),
  {
    value: "Parent / Guardian",
    label: "Parent / Guardian",
  },
];

export function PortalRatingCard({
  initialAverage = 0,
  initialTotal = 0,
  portalMode = "student",
  defaultName = "",
}: {
  initialAverage?: number;
  initialTotal?: number;
  portalMode?: "student" | "teacher" | "admin";
  defaultName?: string;
}) {
  const isStaffMode = portalMode === "teacher" || portalMode === "admin";
  const [averageStars, setAverageStars] = useState(initialAverage);
  const [totalRatings, setTotalRatings] = useState(initialTotal);
  const [selectedStars, setSelectedStars] = useState<number>(0);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [studentName, setStudentName] = useState(defaultName);
  const [className, setClassName] = useState(
    isStaffMode ? "Faculty / School Teacher" : ""
  );
  const [comment, setComment] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (defaultName && !studentName) {
      setStudentName(defaultName);
    }
  }, [defaultName, studentName]);

  useEffect(() => {
    let mounted = true;
    fetch("/api/ratings", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return;
        if (typeof data.averageStars === "number") {
          setAverageStars(data.averageStars);
        }
        if (typeof data.totalRatings === "number") {
          setTotalRatings(data.totalRatings);
        }
        if (data.myRating && typeof data.myRating.stars === "number") {
          setSelectedStars(data.myRating.stars);
          setStudentName(data.myRating.studentName || defaultName || "");
          if (isStaffMode) {
            const validStaffRole = TEACHER_ROLE_OPTIONS.some(
              (r) => r.value === data.myRating.className
            );
            setClassName(
              validStaffRole
                ? data.myRating.className
                : "Faculty / School Teacher"
            );
          } else {
            setClassName(data.myRating.className || "");
          }
          setComment(data.myRating.comment || "");
          setHasSubmitted(true);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [defaultName, isStaffMode]);

  const activeStarCount = hoverStars || selectedStars;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedStars < 1 || selectedStars > 5) {
      setError("Please tap a star (1 to 5) to rate the portal.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stars: selectedStars,
          studentName,
          className: isStaffMode
            ? className || "Faculty / School Teacher"
            : className,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit rating.");
        setSubmitting(false);
        return;
      }
      if (typeof data.averageStars === "number") {
        setAverageStars(data.averageStars);
      }
      if (typeof data.totalRatings === "number") {
        setTotalRatings(data.totalRatings);
      }
      setHasSubmitted(true);
      setIsEditing(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-full rounded-3xl border border-amber-200/90 bg-gradient-to-br from-white via-amber-50/40 to-white p-4 shadow-xs sm:p-7">
      {/* Top Header & Live Rating Badge */}
      <div className="flex flex-col justify-between gap-4 border-b border-amber-200/60 pb-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              {isStaffMode
                ? "Faculty & Staff Portal Rating"
                : "Student & Parent Portal Rating"}
            </span>
          </span>
          <h2 className="font-heading mt-2 text-lg font-extrabold text-[#0F2942] sm:text-xl">
            Rate the EMPHSS Digital Portal
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Share your 5-star experience with the official school portal.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 self-start rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-2xs sm:self-center">
          <div className="flex items-baseline gap-1">
            <span className="font-heading text-2xl font-extrabold text-[#0F2942]">
              {totalRatings > 0 ? averageStars.toFixed(1) : "5.0"}
            </span>
            <span className="text-xs font-bold text-slate-400">/ 5.0</span>
          </div>
          <div className="h-7 w-px bg-slate-200" />
          <div>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled =
                  totalRatings > 0 ? star <= Math.round(averageStars) : true;
                return (
                  <Star
                    key={star}
                    className={`h-3.5 w-3.5 ${
                      filled
                        ? "fill-amber-400 text-amber-400"
                        : "fill-slate-200 text-slate-200"
                    }`}
                  />
                );
              })}
            </div>
            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
              {totalRatings > 0
                ? `${totalRatings} Rating${totalRatings === 1 ? "" : "s"}`
                : "Rate Below"}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Star Selector Area */}
      <div className="mt-4 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-5">
        {hasSubmitted && !isEditing ? (
          <div className="flex flex-col items-center justify-between gap-3 py-1 text-center sm:flex-row sm:text-left">
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center justify-center gap-1 sm:justify-start">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 ${
                        s <= selectedStars
                          ? "fill-amber-400 text-amber-400"
                          : "fill-slate-200 text-slate-200"
                      }`}
                    />
                  ))}
                  <span className="ml-1 text-xs font-extrabold text-[#0F2942]">
                    ({selectedStars}/5)
                  </span>
                </div>
                <p className="font-heading mt-1 text-sm font-extrabold text-[#0F2942] sm:text-base">
                  Thank You for Rating the EMPHSS Portal!
                </p>
                <p className="text-xs text-slate-500">
                  Your rating has been recorded on the official portal.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="w-full shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100 sm:w-auto"
            >
              Update Rating
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex flex-col items-center justify-between gap-1.5 text-center sm:flex-row sm:text-left">
              <span className="text-xs font-bold text-[#0F2942] sm:text-sm">
                Tap a Star to Rate (1 to 5):
              </span>
              <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
                {activeStarCount > 0
                  ? STAR_LABELS[activeStarCount]
                  : "Select 1 to 5 Stars"}
              </span>
            </div>

            {/* 5 Interactive Stars — Sized to Fit Every Mobile Screen Cleanly */}
            <div className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-50/90 px-2 py-3 sm:gap-3">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= activeStarCount;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} out of 5 stars`}
                    onMouseEnter={() => setHoverStars(star)}
                    onMouseLeave={() => setHoverStars(0)}
                    onClick={() => {
                      setSelectedStars(star);
                      if (error) setError("");
                    }}
                    className={`group flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-150 sm:h-12 sm:w-12 ${
                      active
                        ? "scale-105 border-amber-300 bg-amber-50 shadow-xs"
                        : "border-slate-200 bg-white hover:border-amber-200 hover:bg-amber-50/40"
                    }`}
                  >
                    <Star
                      className={`h-5 w-5 transition-transform duration-150 group-hover:scale-110 sm:h-7 sm:w-7 ${
                        active
                          ? "fill-amber-400 text-amber-400"
                          : "fill-slate-200 text-slate-300"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {selectedStars > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder={
                      isStaffMode
                        ? "Faculty / Staff Name (optional)"
                        : "Your Name (optional)"
                    }
                    maxLength={60}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942]"
                  />
                  <CustomSelect
                    ariaLabel={
                      isStaffMode ? "Select Staff Role" : "Select Your Class"
                    }
                    value={className}
                    onChange={setClassName}
                    size="sm"
                    placeholder={
                      isStaffMode
                        ? "Select Staff Role"
                        : "Select Your Class (optional)"
                    }
                    options={
                      isStaffMode ? TEACHER_ROLE_OPTIONS : STUDENT_CLASS_OPTIONS
                    }
                  />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Short feedback or appreciation message (optional)..."
                    maxLength={160}
                    className="w-full flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#163B5E] disabled:opacity-60 sm:w-auto"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        Submit Rating
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p className="text-center text-xs font-semibold text-rose-600">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
