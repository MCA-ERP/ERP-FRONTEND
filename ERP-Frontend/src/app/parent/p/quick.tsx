"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { useParent } from "../context";
import { sectionHref } from "./menu-config";

/** The top bar quick actions: only the ones this school's plan includes. */
export function ParentQuickActionsButton() {
  const { hasModule } = useParent();
  const all: [string, string, string, string[]][] = [
    ["Pay fees", "₹", sectionHref("fees", "fee-status", "pay"), ["fees"]], ["Attendance", "✓", sectionHref("attendance", "attendance-record"), ["attendance"]], ["Homework", "H", sectionHref("homework", "homework"), ["homework"]],
    ["Report cards", "R", sectionHref("academics", "academic-records", "report-cards"), ["exams"]], ["Subjects this year", "B", sectionHref("academics", "syllabus-progress", "subjects"), ["academics"]], ["Message a teacher", "✉", sectionHref("communication", "messages", "write"), ["notifications", "school_diary", "chat", "sms_whatsapp", "whatsapp", "email"]],
    ["School bus", "🚌", sectionHref("transport", "school-bus"), ["transport"]], ["Make a request", "+", sectionHref("requests", "my-requests", "counselling"), []], ["Help desk", "?", sectionHref("dashboard", "help-desk"), []],
  ];
  const actions = all.filter(([, , , needs]) => !needs.length || needs.some(hasModule)).map(([label, mark, href]) => ({ label, mark, href }));
  return <QuickActionsButton portal="parent" actions={actions} />;
}
