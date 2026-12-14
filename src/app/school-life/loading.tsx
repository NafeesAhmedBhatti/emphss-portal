export default function SchoolLifeLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
      <div className="h-44 animate-pulse rounded-3xl bg-[#0F2942]/15" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-64 animate-pulse rounded-3xl bg-slate-200/80" />
        ))}
      </div>
    </div>
  );
}
