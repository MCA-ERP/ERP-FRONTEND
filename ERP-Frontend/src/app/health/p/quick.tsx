"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { goTo } from "./menu-config";

const ACTIONS: { label: string; mark: string; href: string }[] = [
  { label: "Health visit", mark: "+", href: goTo("infirmary", "check-in") },
  { label: "Infirmary", mark: "I", href: goTo("infirmary") },
  { label: "Medical records", mark: "R", href: goTo("records") },
  { label: "Incidents", mark: "!", href: goTo("incidents") },
  { label: "Counselling", mark: "C", href: goTo("counselling") },
  { label: "Health reports", mark: "≡", href: goTo("reports") },
];
/** The top bar quick actions. */
export const HealthQuickActionsButton = () => <QuickActionsButton portal="health" actions={ACTIONS} />;
