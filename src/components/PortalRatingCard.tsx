"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Sparkles, Star, UserCheck } from "lucide-react";
import { CLASS_ORDER } from "@/lib/constants";
import { CustomSelect } from "@/components/CustomSelect";

const STAR_LABELS: Record<number, string> = {
  1: "1 Star • Needs Improvement",
  2: "2 Stars • Fair",
  3: "3 Stars • Good Experience",
  4: "4 Stars • Very Good & Helpful",
  5: "5 Stars • Excellent — Loved This Portal!",
};

interface ViewerProfile {
  role: "student" | "teacher";
  name: string;
  className: string;
  referenceId: string;
}

export function PortalRatingCard({
  initialAverage = 0,
  initialTotal = 0,
}: {
  initialAverage?: number;
  initialTotal?: number;
}) {
  const [averageStars, setAverageStars] = useState(initialAverage);
  const [totalRatings, setTotalRatings] = useState(initialTotal);
  const [selectedStars, setSelectedStars] = useState<number>(0);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [studentName, setStudentName] = useState("");
  const [className, setClassName] = useState("");
  const [comment, setComment] = useState("");
  const [viewerProfile, setViewerProfile] = useState<ViewerProfile | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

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
        if (data.viewerProfile) {
          setViewerProfile(data.viewerProfile);
        }
        if (data.myRating && typeof data.myRating.stars === "number") {
          setSelectedStars(data.myRating.stars);
          setStudentName(data.myRating.studentName || "");
          setClassName(data.myRating.className || "");
          setComment(data.myRating.comment || "");
          setHasSubmitted(true);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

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
          className,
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
    <div className="overflow-hidden rounded-3xl border border-amber-200/90 bg-gradient-to-br from-white via-amber-50/40 to-white p-5 shadow-xs sm:p-8">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
        {/* Left Summary Column */}
        <div className="lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            Students &amp; Faculty Rating
          </span>
          <h2 className="font-heading mt-2 text-xl font-extrabold text-[#0F2942] sm:text-2xl">
            Rate This Portal
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
            Designed &amp; engineered by{" "}
            <strong className="text-[#0F2942]">Nafees Ahmed Bhatti</strong> for
            EMPHSS students, teachers, and parents. Share your 5-star rating!
          </p>

          <div className="mt-4 inline-flex flex-wrap items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs">
            <div className="flex items-baseline gap-1">
              <span className="font-heading text-2xl font-extrabold text-[#0F2942] sm:text-3xl">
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
                      className={`h-4 w-4 ${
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
                  ? `Rated by ${totalRatings} student${
                      totalRatings === 1 ? "" : "s"
                    } & faculty`
                  : "Be the first to rate this portal!"}
              </p>
            </div>
          </div>
        </div>

        {/* Right Interactive Star Selector Column */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
            {viewerProfile && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="truncate">
                  Rating as{" "}
                  <strong>
                    {viewerProfile.name} ({viewerProfile.referenceId})
                  </strong>{" "}
                  • {viewerProfile.className}
                </span>
              </div>
            )}

            {hasSubmitted && !isEditing ? (
              <div className="flex flex-col items-center justify-between gap-4 py-2 text-center sm:flex-row sm:text-left">
                <div className="flex flex-col items-center gap-3 sm:flex-row">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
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
                      Your rating &amp; feedback have been saved.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#0F2942] hover:bg-slate-100"
                >
                  Update Rating
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
                  <span className="text-xs font-bold text-[#0F2942] sm:text-sm">
                    Tap a Star to Rate:
                  </span>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
                    {activeStarCount > 0
                      ? STAR_LABELS[activeStarCount]
                      : "Select 1 to 5 Stars"}
                  </span>
                </div>

                {/* 5 Interactive Stars */}
                <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50/90 py-3 sm:gap-3">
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
                        className={`group flex h-11 w-11 items-center justify-center rounded-xl border transition-all duration-150 sm:h-12 sm:w-12 ${
                          active
                            ? "scale-105 border-amber-300 bg-amber-50 shadow-xs"
                            : "border-slate-200 bg-white hover:border-amber-200 hover:bg-amber-50/40"
                        }`}
                      >
                        <Star
                          className={`h-6 w-6 transition-transform duration-150 group-hover:scale-110 sm:h-7 sm:w-7 ${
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
                    {!viewerProfile && (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <input
                          type="text"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="Your Name (optional)"
                          maxLength={60}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#0F2942]"
                        />
                        <CustomSelect
                          ariaLabel="Your Role or Class (optional)"
                          value={className}
                          onChange={setClassName}
                          size="sm"
                          placeholder="Role / Class (optional)"
                          options={[
                            { value: "", label: "Role / Class (optional)" },
                            {
                              value: "Faculty (Teacher)",
                              label: "Faculty / School Teacher",
                              badge: "Staff",
                            },
                            {
                              value: "Parent / Guardian",
                              label: "Parent / Guardian",
                            },
                            ...CLASS_ORDER.map((c) => ({
                              value: c,
                              label:
                                c === "Nursery" || c === "LKG" || c === "UKG"
                                  ? `Student • ${c}`
                                  : `Student • Class ${c}`,
                            })),
                          ]}
                        />
                      </div>
                    )}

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
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#163B5E] disabled:opacity-60"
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
      </div>
    </div>
  );
}
