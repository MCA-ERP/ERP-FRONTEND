"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { goTo } from "./menu-config";

const ACTIONS: { label: string; mark: string; href: string }[] = [
  { label: "Rooms and beds", mark: "R", href: goTo("rooms") },
  { label: "Student allocation", mark: "S", href: goTo("allocation") },
  { label: "Mess", mark: "M", href: goTo("mess") },
  { label: "Canteen counter", mark: "₹", href: goTo("mess", "sell") },
  { label: "Complaints", mark: "!", href: goTo("complaints") },
  { label: "Hostels", mark: "H", href: goTo("hostels") },
  { label: "Hostel reports", mark: "≡", href: goTo("reports") },
];
/** The top bar quick actions. */
export const HostelQuickActionsButton = () => <QuickActionsButton portal="hostel" actions={ACTIONS} />;
