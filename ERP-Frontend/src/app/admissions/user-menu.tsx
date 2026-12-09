"use client";

import { CircleHelp, KeyRound } from "lucide-react";
import { AccountMenu } from "@/components/admin/account-menu";
import { sectionHref } from "./m/menu-config";

/** The account menu in the top bar. */
export function UserMenu(who: { name: string; email: string; role: string }) {
  return <AccountMenu {...who} items={[
    { label: "Change password", icon: KeyRound, href: "/change-password" },
    { label: "Help & support", icon: CircleHelp, href: sectionHref("help", "help-centre") },
  ]} />;
}
