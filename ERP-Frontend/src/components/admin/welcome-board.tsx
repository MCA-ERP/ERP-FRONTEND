import { Building2 } from "lucide-react";
import { DigitalClock } from "./digital-clock";

/** At the start of a portal's main dashboard, under the top bar and above the page title: one slim strip with the greeting and the date and time. */
export function WelcomeBoard({ name, school }: { name: string; school: string }) {
  return (
    <div className="px-6 pt-6 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-2xl bg-gradient-to-r from-[#e0f2fe] via-[#f0f9ff] to-[#e0f2fe] px-4 py-2.5 shadow-sm ring-1 ring-[#bae6fd]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#0294ce] shadow-sm ring-1 ring-[#bae6fd]"><Building2 className="size-5" aria-hidden="true" /></div>
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">Welcome back, {name}!</h2>
            <p className="text-[12.5px] text-slate-500">Here&apos;s what&apos;s happening at {school} today.</p>
          </div>
        </div>
        <DigitalClock />
      </div>
    </div>
  );
}
