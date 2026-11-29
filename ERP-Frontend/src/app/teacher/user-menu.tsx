"use client";

import { CircleHelp, KeyRound, UserRound } from "lucide-react";
import { AccountMenu } from "@/components/admin/account-menu";
import { sectionHref } from "./t/menu-config";

/** The account menu in the top bar. */
export function UserMenu(who: { name: string; email: string; role: string }) {
  return <AccountMenu {...who} items={[
    { label: "My profile", icon: UserRound, href: sectionHref("profile", "personal-details") },
    { label: "Change password", icon: KeyRound, href: "/change-password" },
    { label: "Help desk", icon: CircleHelp, href: sectionHref("dashboard", "help-desk") },
  ]} />;
}
