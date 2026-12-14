export default function QuizLeaderboardLoading() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="h-4 w-40 animate-pulse rounded-lg bg-slate-200" />
      <div className="mt-4 h-44 w-full animate-pulse rounded-3xl bg-[#0F2942]/15" />
      <div className="mt-4 space-y-2.5 rounded-3xl border border-slate-200 bg-white p-4">
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="h-12 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
