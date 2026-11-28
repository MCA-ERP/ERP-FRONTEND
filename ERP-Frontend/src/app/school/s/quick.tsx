"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";
import { QuickActions, iconForRoute, useQuickActions, type QuickAction } from "@/components/admin/quick-actions";
import { Modal } from "@/components/admin/ui";
import { useSchool } from "../context";

export const SCHOOL_QUICK_ACTIONS: (QuickAction & { needs?: string[] })[] = [
  { label: "Add student", mark: "+", href: "/school/students/student-registration?tab=add-student", needs: ["student_information"] },
  { label: "Collect fee", mark: "₹", href: "/school/fees/fee-collection", needs: ["fees"] },
  { label: "Mark attendance", mark: "✓", href: "/school/attendance/student-attendance", needs: ["attendance"] },
  { label: "Manage staff", mark: "+", href: "/school/hr/employee-directory", needs: ["hr_payroll"] },
  { label: "View reports", mark: "R", href: "/school/reports/student-reports" },
  { label: "Academic year", mark: "A", href: "/school/academics/academic-year", needs: ["academics", "student_information"] },
  { label: "Library", mark: "L", href: "/school/library/book-management", needs: ["library"] },
  { label: "Transport", mark: "T", href: "/school/transport/vehicle-management", needs: ["transport"] },
  { label: "Payroll", mark: "P", href: "/school/payroll/payroll-processing", needs: ["payroll", "hr_payroll"] },
  { label: "Add parent", mark: "+", href: "/school/parents/parent-registration", needs: ["parent_app"] },
  { label: "New enquiry", mark: "E", href: "/school/admission/admission-enquiry?tab=new-enquiry", needs: ["admissions", "online_admissions"] },
  { label: "Circulars", mark: "C", href: "/school/communication/circulars", needs: ["sms_whatsapp", "email", "notifications", "whatsapp", "school_diary"] },
  { label: "Exam schedule", mark: "X", href: "/school/examinations/exam-schedule", needs: ["exams"] },
];

export function useAvailableSchoolActions() {
  const s = useSchool();
  return SCHOOL_QUICK_ACTIONS.filter((a) => !a.needs || a.needs.some((m) => s.hasModule(m)));
}

/** The School Admin dashboard's quick actions: only the ones this school's plan includes. */
export function SchoolQuickActions() {
  const actions = useAvailableSchoolActions();
  return <QuickActions portal="school" actions={actions} />;
}

/** Topbar single-icon trigger that opens Quick Actions + Recent Pages popover. */
export function SchoolQuickActionsButton() {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const availableActions = useAvailableSchoolActions();
  const { topActions, recent, onActionClick } = useQuickActions("school", availableActions, 8);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <>
      <div ref={ref} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Quick Actions"
          aria-expanded={open}
          aria-haspopup="dialog"
          title="Quick Actions"
          className={`flex size-9 items-center justify-center rounded-full border transition ${open ? "border-[#0294ce] bg-[#e0f2fe] text-[#026f9b]" : "border-slate-200 bg-white text-slate-700 hover:border-[#41afda] hover:text-[#026f9b]"}`}
        >
          <Zap className="size-4" aria-hidden="true" />
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Quick Actions"
            className="absolute right-0 top-full z-50 mt-2 w-[340px] max-w-[92vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[370px]"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
              <button
                type="button"
                onClick={() => { setOpen(false); setShowAll(true); }}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#41afda] hover:text-[#026f9b]"
              >
                View All →
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 p-3">
              {topActions.map((qa) => {
                const { Icon, bg, color } = iconForRoute(qa.href, qa.label);
                return (
                  <Link
                    key={qa.href}
                    href={qa.href}
                    onClick={() => { onActionClick(qa); setOpen(false); }}
                    className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-center transition hover:bg-slate-50"
                  >
                    <span className="grid size-10 place-items-center rounded-xl" style={{ background: bg }}>
                      <Icon className="size-5" style={{ color }} aria-hidden="true" />
                    </span>
                    <span className="text-[10.5px] font-medium leading-tight text-slate-700">{qa.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="border-t border-slate-100 px-4 py-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Recent pages</p>
              {recent.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {recent.map((r) => {
                    const { Icon, bg, color } = iconForRoute(r.href, r.label);
                    return (
                      <Link
                        key={r.href}
                        href={r.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:border-[#41afda] hover:bg-[#f3f9fd]"
                      >
                        <span className="grid size-4 place-items-center rounded-full" style={{ background: bg }}>
                          <Icon className="size-2.5" style={{ color }} aria-hidden="true" />
                        </span>
                        {r.label}
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Pages you open will show here.</p>
              )}
            </div>
          </div>
        )}
      </div>

      <Modal open={showAll} title="All Quick Actions" onClose={() => setShowAll(false)}>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {availableActions.map((qa) => {
            const { Icon, bg, color } = iconForRoute(qa.href, qa.label);
            return (
              <Link
                key={qa.href}
                href={qa.href}
                onClick={() => { onActionClick(qa); setShowAll(false); }}
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-100 p-3 text-center transition hover:border-[#41afda] hover:bg-[#f3f9fd]"
              >
                <span className="grid size-10 place-items-center rounded-xl" style={{ background: bg }}>
                  <Icon className="size-5" style={{ color }} aria-hidden="true" />
                </span>
                <span className="text-xs font-medium text-slate-800">{qa.label}</span>
              </Link>
            );
          })}
        </div>
      </Modal>
    </>
  );
}

