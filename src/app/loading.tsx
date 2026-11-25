export default function RootLoading() {
  return (
    <div className="flex min-h-[70vh] w-full flex-col items-center justify-center px-4 py-16">
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-6 py-5 shadow-xs">
        <div className="h-7 w-7 animate-spin rounded-full border-3 border-slate-200 border-t-[#0F2942]" />
        <p className="font-heading text-xs font-bold tracking-wide text-[#0F2942]">
          Loading EMPHSS Portal...
        </p>
      </div>
    </div>
  );
}
