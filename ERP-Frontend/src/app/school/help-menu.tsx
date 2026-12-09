"use client";

import { ChevronDown, CircleHelp } from "lucide-react";
import { SideLink } from "@/components/admin/side-link";
import { MenuIcon } from "@/components/admin/menu-icon";

/** Help & Support, always at the foot of the sidebar. Tickets are for people who run the school's settings. */
export function HelpMenu({ pathname, slim, open, onToggle, tickets }: { pathname: string; slim: boolean; open: boolean; onToggle: () => void; tickets: boolean }) {
  const inside = pathname.startsWith("/school/help") || pathname.startsWith("/school/support");
  const links: [string, string][] = [
    ["Help Centre", "/school/help"],
    ...(tickets ? ([["Contact My Class Assist", "/school/support/new"], ["My Tickets", "/school/support"]] as [string, string][]) : []),
    ["Ideas & Feedback", "/school/help/ideas"],
  ];
  const row = `flex w-full items-center gap-3 rounded-full px-3 py-2 text-left text-[13.5px] ${slim ? "lg:justify-center lg:px-0" : ""} ${inside ? "font-bold text-slate-900" : "font-medium text-slate-800 hover:bg-white/50"}`;
  return (
    <div className="mt-1">
      {/* the narrow sidebar has no room for a submenu: the icon opens the Help Centre */}
      {slim && <SideLink href="/school/help" title="Help & Support" className={`hidden lg:flex ${row}`}><CircleHelp className="size-[18px] shrink-0" aria-hidden="true" /></SideLink>}
      <button type="button" aria-expanded={open} onClick={onToggle} className={`${row} ${slim ? "lg:hidden" : ""}`}>
        <CircleHelp className="size-[18px] shrink-0" aria-hidden="true" />
        <span className="flex-1">Help &amp; Support</span>
        <ChevronDown className={`size-3.5 opacity-70 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div className={`ml-[19px] mt-0.5 flex flex-col gap-px border-l-2 border-[#026f9b]/25 pl-2.5 ${slim ? "lg:hidden" : ""}`}>
          {links.map(([label, href]) => {
            const on = pathname === href;
            return <SideLink key={href} href={href} aria-current={on ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-[13px] ${on ? "bg-white font-bold text-slate-900 shadow-sm" : "text-slate-800 hover:bg-white/50"}`}><MenuIcon label={label} />{label}</SideLink>;
          })}
        </div>
      )}
    </div>
  );
}
