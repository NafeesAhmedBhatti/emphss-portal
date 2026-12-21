export default function TeacherLoading() {
  return (
    <div role="status" className="mx-auto w-full max-w-6xl space-y-4 p-4 motion-safe:animate-pulse">
      <span className="sr-only">Opening teacher dashboard…</span>
      <div className="h-24 rounded-2xl bg-[#0F2942]/10" />
      <div className="h-52 rounded-3xl border border-slate-200 bg-white" />
    </div>
  );
}
