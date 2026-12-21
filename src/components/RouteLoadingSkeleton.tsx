import { Navbar } from "@/components/Navbar";

export function RouteLoadingSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Navbar />
      <main className="flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-3xl animate-pulse space-y-5">
          <div className="h-28 rounded-3xl bg-[#0F2942]/12" />
          <div className="h-14 rounded-2xl border border-slate-200 bg-white" />
          <div className="h-72 rounded-3xl border border-slate-200 bg-white p-5">
            <div className="h-5 w-40 rounded-lg bg-slate-200" />
            <div className="mt-4 space-y-3">
              <div className="h-10 rounded-xl bg-slate-100" />
              <div className="h-10 rounded-xl bg-slate-100" />
              <div className="h-10 rounded-xl bg-slate-100" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
