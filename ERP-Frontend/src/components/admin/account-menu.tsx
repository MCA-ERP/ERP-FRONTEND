"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSignOut } from "@/components/logout";

/** A link in the account menu. Without an address it shows but goes nowhere (e.g. no support email set up). */
export interface AccountItem { label: string; icon: LucideIcon; href?: string }

const initials = (s: string) => s.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("") || "?";
const row = "flex items-center gap-3 px-4 py-2 text-[13px] text-slate-800 hover:bg-slate-50";

/** The signed-in person's menu at the right of every portal's top bar. */
export function AccountMenu({ name, email, role, items }: { name: string; email: string; role: string; items: AccountItem[] }) {
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null); const { signOut, busy } = useSignOut();
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative print:hidden">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} title={name} className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2 text-left transition hover:border-[#41afda] sm:pr-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#dceff9] text-[12px] font-bold text-[#026f9b] sm:size-8">{initials(name)}</span>
        <span className="hidden min-w-0 md:block"><span className="block max-w-[9rem] truncate text-[13px] font-semibold text-slate-900">{name}</span><span className="block max-w-[9rem] truncate text-[11px] leading-tight text-slate-500">{role}</span></span>
        <ChevronDown className={`size-4 shrink-0 text-slate-600 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" aria-label="Your account" className="absolute right-0 top-full z-50 mt-2 max-h-[80vh] w-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white py-2 shadow-xl">
          <div className="flex items-center gap-3 px-4 pb-3 pt-2"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#dceff9] text-[12px] font-bold text-[#026f9b]">{initials(name)}</span><div className="min-w-0"><p className="truncate text-[13.5px] font-semibold text-slate-900">{name}</p><p className="break-all text-[11.5px] leading-tight text-slate-500">{email}</p></div></div>
          <div className="border-t border-slate-100 py-1">
            {items.map(({ label, icon: Icon, href }) => {
              const body = <><Icon className="size-4 shrink-0 text-[#026f9b]" aria-hidden="true" />{label}</>;
              return href?.startsWith("/") ? <Link key={label} role="menuitem" href={href} onClick={() => setOpen(false)} className={row}>{body}</Link> : <a key={label} role="menuitem" href={href} className={row}>{body}</a>;
            })}
          </div>
          <div className="border-t border-slate-100 pt-1"><button type="button" role="menuitem" disabled={busy} onClick={() => void signOut()} className="flex w-full items-center gap-3 px-4 py-2 text-left text-[13px] text-[#ac2c28] hover:bg-slate-50 disabled:opacity-50"><LogOut className="size-4" aria-hidden="true" />{busy ? "Signing out…" : "Sign out"}</button></div>
        </div>
      )}
    </div>
  );
}
