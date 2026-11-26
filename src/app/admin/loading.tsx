export default function AdminLoading() {
  return (
    <div className="flex min-h-[45vh] w-full flex-col items-center justify-center py-12">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-[#0F2942]" />
        <span className="font-heading text-xs font-bold tracking-wide text-[#0F2942]">
          Loading Admin Data...
        </span>
      </div>
    </div>
  );
}
