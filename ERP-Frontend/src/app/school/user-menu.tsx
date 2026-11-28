"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, CircleHelp, History, KeyRound, LogOut, ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";
import { useSignOut } from "@/components/logout";
import { sectionHref } from "./s/menu-config";

const initials = (s: string) => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("") || "?";

/** The account menu (in the topbar or sidebar). */
export function UserMenu({ name, email, role, compact = false, placement = "sidebar" }: { name: string; email: string; role: string; compact?: boolean; placement?: "sidebar" | "topbar" }) {
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null); const { signOut, busy } = useSignOut();
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const items: [string, typeof UserRound, string][] = [["My profile", UserRound, sectionHref("profile", "personal-details")], ["Change password", KeyRound, "/change-password"], ["Users & logins", ShieldCheck, sectionHref("settings", "user-management")], ["Audit log", History, sectionHref("settings", "audit-and-activity")], ["School settings", SlidersHorizontal, sectionHref("settings", "school-profile")], ["Help & support", CircleHelp, "/school/help"]];
  const topbar = placement === "topbar";
  return (
    <div ref={box} className={topbar ? "relative" : "relative border-t border-sky-100 p-3"}>
      {open && (
        <div role="menu" className={topbar ? "absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white py-2 shadow-xl" : `absolute bottom-[calc(100%-4px)] left-3 z-30 rounded-2xl border border-slate-200 bg-white py-2 shadow-xl right-3 ${compact ? "lg:right-auto lg:w-64" : ""}`}>
          <div className="flex items-center gap-3 px-4 pb-3 pt-2"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#dceff9] text-[12px] font-bold text-[#026f9b]">{initials(name)}</span><div className="min-w-0"><p className="truncate text-[13.5px] font-semibold text-slate-900">{name}</p><p className="break-all text-[11.5px] leading-tight text-slate-500">{email}</p></div></div>
          <div className="border-t border-slate-100 py-1">{items.map(([label, Icon, href]) => <Link key={label} role="menuitem" href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 text-[13px] text-slate-800 hover:bg-slate-50"><Icon className="size-4 text-[#026f9b]" aria-hidden="true" />{label}</Link>)}</div>
          <div className="border-t border-slate-100 pt-1"><button type="button" role="menuitem" disabled={busy} onClick={() => void signOut()} className="flex w-full items-center gap-3 px-4 py-2 text-left text-[13px] text-[#ac2c28] hover:bg-slate-50 disabled:opacity-50"><LogOut className="size-4" aria-hidden="true" />{busy ? "Signing out…" : "Sign out"}</button></div>
        </div>
      )}
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} title={name} className={topbar ? "flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-left transition hover:border-[#41afda]" : `flex w-full items-center gap-3 rounded-full py-1.5 text-left hover:bg-white/50 px-2 ${compact ? "lg:justify-center lg:px-0" : ""}`}>
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-[#026f9b] ${topbar ? "bg-[#dceff9]" : "bg-white size-9"}`}>{initials(name)}</span>
        <span className={topbar ? "hidden min-w-0 sm:block" : `min-w-0 flex-1 ${compact ? "lg:hidden" : ""}`}><span className="block max-w-[9rem] truncate text-[13px] font-semibold text-slate-900">{name}</span><span className="block text-[11px] leading-tight text-slate-500">{role}</span></span>
        <ChevronDown className={`size-4 shrink-0 text-slate-600 transition-transform ${topbar ? (open ? "rotate-180" : "") : `${compact ? "lg:hidden" : ""} ${open ? "" : "rotate-180"}`}`} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Compact Settings + Logout footer for the bottom of the sidebar. */
export function SidebarFooterActions({ compact = false }: { compact?: boolean }) {
  const { signOut, busy } = useSignOut();
  return (
    <div className={`flex items-center gap-2 border-t border-sky-100 px-3 py-2.5 ${compact ? "lg:flex-col lg:px-2" : "justify-between"}`}>
      <Link href={sectionHref("settings", "school-profile")} title="Settings" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-slate-700 hover:bg-white/60">
        <SlidersHorizontal className="size-4 text-[#026f9b]" aria-hidden="true" />
        <span className={compact ? "lg:hidden" : ""}>Settings</span>
      </Link>
      <button type="button" disabled={busy} onClick={() => void signOut()} title="Logout" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#ac2c28] hover:bg-white/60 disabled:opacity-50">
        <LogOut className="size-4" aria-hidden="true" />
        <span className={compact ? "lg:hidden" : ""}>{busy ? "Signing out…" : "Logout"}</span>
      </button>
    </div>
  );
}
