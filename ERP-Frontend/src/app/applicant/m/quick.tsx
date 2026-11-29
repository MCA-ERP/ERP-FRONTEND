"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { sectionHref } from "./menu-config";

const ACTIONS = [
  { label: "My application", mark: "A", href: sectionHref("dashboard", "application-status") },
  { label: "Upload documents", mark: "↑", href: sectionHref("documents", "upload-documents") },
  { label: "Assessment", mark: "T", href: sectionHref("assessment", "assessment") },
  { label: "Fees and payment", mark: "₹", href: sectionHref("fees", "fees-and-payment") },
  { label: "Messages", mark: "✉", href: sectionHref("messages", "messages") },
  { label: "Subjects by class", mark: "B", href: `${sectionHref("school", "about-the-school")}?tab=subjects` },
];
/** The top bar quick actions. */
export const ApplicantQuickActionsButton = () => <QuickActionsButton portal="applicant" actions={ACTIONS} />;
