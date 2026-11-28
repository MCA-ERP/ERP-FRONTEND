"use client";

import { QuickActions, type QuickAction } from "@/components/admin/quick-actions";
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
