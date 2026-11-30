"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { useManagement } from "../context";

const ACTIONS: { label: string; mark: string; href: string }[] = [
  { label: "Group overview", mark: "G", href: "/management/education-group/group-overview" },
  { label: "Finance", mark: "₹", href: "/management/finance/finance" },
  { label: "Admissions", mark: "A", href: "/management/admissions/admissions" },
  { label: "Academics", mark: "B", href: "/management/academics/academics" },
  { label: "Staff and payroll", mark: "S", href: "/management/staff/staff-payroll" },
  { label: "Drill-down", mark: "D", href: "/management/education-group/drill-down" },
  { label: "Reports", mark: "≡", href: "/management/reports/reports" },
];
/** The top bar quick actions, for the pages this role may open. */
export function ManagementQuickActionsButton() {
  const { me } = useManagement();
  return <QuickActionsButton portal="management" actions={ACTIONS.filter((a) => me.pages.includes(a.href.split("/").slice(2, 4).join("/")))} />;
}
