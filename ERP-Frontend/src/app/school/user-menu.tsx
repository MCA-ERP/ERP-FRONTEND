"use client";

import { CircleHelp, History, KeyRound, ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";
import { AccountMenu } from "@/components/admin/account-menu";
import { sectionHref } from "./s/menu-config";

/** The account menu in the top bar. */
export function UserMenu(who: { name: string; email: string; role: string }) {
  return <AccountMenu {...who} items={[
    { label: "My profile", icon: UserRound, href: sectionHref("profile", "personal-details") },
    { label: "Change password", icon: KeyRound, href: "/change-password" },
    { label: "Users & logins", icon: ShieldCheck, href: sectionHref("settings", "user-management") },
    { label: "Audit log", icon: History, href: sectionHref("settings", "audit-and-activity") },
    { label: "School settings", icon: SlidersHorizontal, href: sectionHref("settings", "school-profile") },
    { label: "Help & support", icon: CircleHelp, href: "/school/help" },
  ]} />;
}
