import { Building2 } from "lucide-react";

/** The greeting at the top of a portal's dashboard. */
export function WelcomeBoard({ name, school }: { name: string; school: string }) {
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#e0f2fe] via-[#f0f9ff] to-[#e0f2fe] px-6 py-5 shadow-sm ring-1 ring-[#bae6fd] print:hidden">
      <div className="flex items-center gap-4">
        <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-[#0294ce] shadow-sm ring-1 ring-[#bae6fd]"><Building2 className="size-7" aria-hidden="true" /></div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Welcome back, {name}!</h2>
          <p className="mt-0.5 text-sm text-slate-500">Here&apos;s what&apos;s happening at {school} today.</p>
        </div>
      </div>
      <p className="text-xs font-medium text-slate-400">{today}</p>
    </div>
  );
}
