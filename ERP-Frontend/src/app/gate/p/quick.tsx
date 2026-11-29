"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { goTo } from "./menu-config";

const ACTIONS: { label: string; mark: string; href: string }[] = [
  { label: "Visitors", mark: "+", href: goTo("visitors") },
  { label: "Gate passes", mark: "P", href: goTo("passes") },
  { label: "Movement", mark: "M", href: goTo("movement") },
  { label: "Emergency", mark: "!", href: goTo("emergency") },
  { label: "Gate reports", mark: "≡", href: goTo("reports") },
];
/** The top bar quick actions. */
export const GateQuickActionsButton = () => <QuickActionsButton portal="gate" actions={ACTIONS} />;
