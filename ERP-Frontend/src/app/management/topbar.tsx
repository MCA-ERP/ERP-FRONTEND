"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Building2, FileText, Search } from "lucide-react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { MENU, menuFor, sectionHref } from "./p/menu-config";
import { useManagement } from "./context";

/** "Management › Dashboard › Group Dashboard" from the address. */
export function Breadcrumb() {
  const path = usePathname().split("/").filter(Boolean);
  const mod = MENU[path[1] ?? "dashboard"];
  const sec = mod?.sections.find((s) => s.key === (path[2] ?? mod.sections[0]?.key));
  return (
    <nav aria-label="Breadcrumb" className="mr-auto hidden min-w-0 items-center gap-1 truncate text-[12px] text-slate-500 sm:flex">
      <span>Management</span><span aria-hidden="true">›</span><span>{mod?.label ?? "Dashboard"}</span>{sec && <><span aria-hidden="true">›</span><span className="font-medium text-slate-900">{sec.label}</span></>}
    </nav>
  );
}

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open, close]);
  return ref;
}

interface Hit { type: "Branches" | "Pages"; id: string; title: string; subtitle: string; href: string }

/** Search the group's schools and every page of the portal. */
export function ManagementSearch() {
  const router = useRouter();
  const { me } = useManagement();
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const all = useMemo<Hit[]>(() => [
    ...me.branches.map((b) => ({ type: "Branches" as const, id: b.id, title: b.label, subtitle: `${b.name} · ${b.code}`, href: `/management/education-group/drill-down?tab=explore&institution=${encodeURIComponent(b.institution)}&school=${b.id}` })),
    // a page is found by its own name or by any of its tabs
    ...menuFor(me.pages).flatMap(([k, mod]) => mod.sections.flatMap((s) => s.pages.map((p) => ({ type: "Pages" as const, id: `${k}/${s.key}/${p.key}`, title: p.title, subtitle: `${mod.label} · ${s.label}`, href: `${sectionHref(k, s.key)}?tab=${p.key}` })))),
  ], [me.branches, me.pages]);
  const needle = q.trim().toLowerCase();
  const hits = needle.length >= 2 ? all.filter((h) => `${h.title} ${h.subtitle}`.toLowerCase().includes(needle)).slice(0, 10) : [];
  const go = (h: Hit) => { setOpen(false); setQ(""); router.push(h.href); };
  return (
    <div ref={ref} className="relative hidden w-72 max-w-[34vw] md:block">
      <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12.5px] focus-within:border-[#41afda] focus-within:ring-2 focus-within:ring-[#41afda]/25">
        <Search className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <input type="search" value={q} placeholder="Search fees, admissions, branches" aria-label="Search fees, admissions, branches" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-400" onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) go(hits[0]); }} />
      </label>
      {open && needle.length >= 2 && (
        <div role="listbox" aria-label="Search results" className="absolute right-0 top-full z-50 mt-1.5 max-h-[70vh] w-[24rem] max-w-[90vw] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {!hits.length && <p className="px-3 py-3 text-sm text-slate-400">Nothing found for “{q.trim()}”.</p>}
          {hits.map((h) => { const Icon = h.type === "Branches" ? Building2 : FileText; return <button key={h.type + h.id} type="button" role="option" aria-selected="false" onClick={() => go(h)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50"><Icon className="size-4 shrink-0 text-slate-400" aria-hidden="true" /><span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900">{h.title}</span><span className="block truncate text-xs text-slate-500">{h.subtitle}</span></span></button>; })}
        </div>
      )}
    </div>
  );
}

interface Note { key: string; area: string; what: string; href: string; read: boolean }
/** The bell: what needs the committee now. Each line opens the page where it is shown. */
export function ManagementBell() {
  const { me, refresh } = useManagement();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Note[] | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  useEffect(() => { if (open) schoolFetch<{ items: Note[] }>("/management/notifications").then((r) => setItems(r.items), () => setItems([])); }, [open]);
  const n = me.badges.unread;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={n ? `Notifications, ${n} unread` : "Notifications"} className="relative grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#41afda]/30">
        <Bell className="size-[18px]" aria-hidden="true" />
        {n > 0 && <span className="absolute -right-1.5 -top-1.5 grid min-w-[18px] place-items-center rounded-full border-2 border-[#f3f5f7] bg-[#e53a35] px-1 text-[11px] font-bold leading-4 text-white">{n}</span>}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1.5 max-h-[70vh] w-80 max-w-[90vw] overflow-y-auto rounded-2xl border border-slate-200 bg-white py-2 shadow-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <p className="px-4 pb-1 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Notifications</p>
          {items === null ? <p className="px-4 py-3 text-sm text-slate-400">Loading…</p> : !items.length ? <p className="px-4 py-3 text-sm text-slate-400">Nothing new. You are up to date.</p> : items.map((i) => <Link key={i.key} role="menuitem" href={i.href} onClick={() => { setOpen(false); void schoolFetch("/management/notifications/read", json("POST", { keys: [i.key] })).then(refresh, () => undefined); }} className={`block px-4 py-2.5 text-[13px] hover:bg-slate-50 ${i.read ? "text-slate-500" : "font-semibold text-slate-900"}`}>{i.area}: {i.what}</Link>)}
        </div>
      )}
    </div>
  );
}
