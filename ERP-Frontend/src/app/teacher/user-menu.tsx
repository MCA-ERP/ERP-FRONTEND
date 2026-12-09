"use client";

import { CircleHelp, KeyRound, UserRound } from "lucide-react";
import { AccountMenu } from "@/components/admin/account-menu";
import { MENU_ICONS } from "@/components/admin/menu-icon";
import { sectionHref } from "./t/menu-config";

/** The account menu in the top bar. `pages` are the person's own pages that their plan and role show. */
export function UserMenu({ pages, ...who }: { name: string; email: string; role: string; pages: { key: string; label: string }[] }) {
  return <AccountMenu {...who} items={[
    ...pages.map((p) => ({ label: p.key === "personal-details" ? "My profile" : p.label, icon: p.key === "personal-details" ? UserRound : MENU_ICONS[p.label] ?? UserRound, href: sectionHref("profile", p.key) })),
    { label: "Change password", icon: KeyRound, href: "/change-password" },
    { label: "Help & support", icon: CircleHelp, href: sectionHref("help", "help-centre") },
  ]} />;
}
