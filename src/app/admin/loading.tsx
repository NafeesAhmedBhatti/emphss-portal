export default function AdminLoading() {
  return (
    <div className="animate-pulse space-y-5 sm:space-y-6">
      {/* Header Skeleton */}
      <div className="h-28 rounded-3xl bg-[#0F2942]/15 sm:h-32" />

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="h-3 w-20 rounded-full bg-slate-200" />
            <div className="mt-4 h-7 w-14 rounded-lg bg-slate-200" />
            <div className="mt-3 h-2.5 w-24 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>

      {/* Main Content Card Skeleton */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="h-5 w-44 rounded-lg bg-slate-200" />
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-18 rounded-2xl bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
