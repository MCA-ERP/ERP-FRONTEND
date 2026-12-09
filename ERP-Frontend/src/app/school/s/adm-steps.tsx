import Link from "next/link";

/** The steps of an admission, each with the page that does the work. Approval is done by the Principal in their portal. */
const STEPS: { label: string; section?: string; tab?: string }[] = [
  { label: "Enquiry", section: "admission-enquiry", tab: "enquiry-list" },
  { label: "Application", section: "admission-application", tab: "application-list" },
  { label: "Verification", section: "application-processing" },
  { label: "Test / Interview", section: "entrance-examination" },
  { label: "Principal approval", section: "application-processing", tab: "application-status" },
  { label: "Registration", section: "student-registration" },
  { label: "Admission fee", section: "admission-fee", tab: "fee-collection" },
  { label: "Class allocation", section: "class-allocation" },
];

export function AdmissionSteps({ section, tab }: { section: string; tab: string }) {
  const exact = STEPS.findIndex((s) => s.section === section && s.tab === tab);
  const active = exact >= 0 ? exact : STEPS.findIndex((s) => s.section === section);
  return (
    <ol className="mb-5 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Admission steps">
      {STEPS.map((s, i) => {
        const on = i === active;
        return (
          <li key={s.label} className="shrink-0">
            <Link href={`/school/admission/${s.section}${s.tab ? `?tab=${s.tab}` : ""}`} aria-current={on ? "step" : undefined} className={`flex items-center gap-2 rounded-full border bg-white px-3 py-1.5 text-[12px] hover:border-slate-400 ${on ? "border-[#0294CE] font-semibold text-slate-900 ring-1 ring-[#0294CE]/40" : "border-slate-200 text-slate-600"}`}>
              <span className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${on ? "bg-[#026f9b] text-white" : "bg-slate-100 text-slate-600"}`}>{i + 1}</span>
              {s.label}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
