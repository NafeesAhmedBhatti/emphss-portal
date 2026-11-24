import { GraduationCap } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-2xl bg-[#0F2942] text-amber-400 shadow-md">
        <GraduationCap className="h-6 w-6" />
      </div>
      <p className="font-heading text-sm font-bold text-[#0F2942]">
        Loading EMPHSS Portal...
      </p>
    </div>
  );
}
