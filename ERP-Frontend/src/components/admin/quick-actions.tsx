"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award, BarChart3, BedDouble, BookOpen, Briefcase, Bus, CalendarCheck, ClipboardCheck,
  ClipboardList, Clock, FileSpreadsheet, FileText, GraduationCap, HeartPulse, HelpCircle,
  IdCard, IndianRupee, Landmark, LayoutDashboard, Library, MessageSquare, Monitor, Package,
  PieChart, Settings, ShieldCheck, TrendingUp, Trophy, UserCheck, UserPlus, UserRound,
  Users, UsersRound, Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** Quick actions and recent pages for the top of a portal's dashboard. Used by every admin portal. */
export interface QuickAction { label: string; mark: string; href: string }
export interface Recent { href: string; label: string }
interface UsageEntry { count: number; lastUsed: number; label: string }
type UsageMap = Record<string, UsageEntry>;

const MAX_ITEMS = 4;
const CHANGE_EVENT = "quick-actions-updated";
const key = (portal: string) => `recent-pages:${portal}`;
const usageKey = (portal: string) => `action-usage:${portal}`;
export const basePath = (href: string) => href.split("?")[0];

// Specific page/section patterns come FIRST so sub-pages get distinct icons before broad module fallbacks.
const MODULE_META: { match: RegExp; Icon: LucideIcon; bg: string; color: string }[] = [
  { match: /add[- ]student|student[- ]registration/i, Icon: UserPlus, bg: "#dbeafe", color: "#2563eb" },
  { match: /student[- ]statistics/i, Icon: PieChart, bg: "#e0e7ff", color: "#4f46e5" },
  { match: /student[- ]profile|personal[- ]details/i, Icon: IdCard, bg: "#e0f2fe", color: "#0284c7" },
  { match: /student[- ]directory/i, Icon: Users, bg: "#dbeafe", color: "#2563eb" },
  { match: /staff[- ]statistics/i, Icon: BarChart3, bg: "#ffedd5", color: "#ea580c" },
  { match: /employee[- ]directory|manage[- ]staff/i, Icon: UserCheck, bg: "#ffedd5", color: "#ea580c" },
  { match: /admission[- ]overview/i, Icon: TrendingUp, bg: "#fce7f3", color: "#db2777" },
  { match: /admission[- ]application/i, Icon: ClipboardList, bg: "#fae8ff", color: "#c026d3" },
  { match: /admission[- ]enquir|new[- ]enquir/i, Icon: HelpCircle, bg: "#fff1f2", color: "#e11d48" },
  { match: /student/i, Icon: Users, bg: "#dbeafe", color: "#2563eb" },
  { match: /parent|family/i, Icon: UsersRound, bg: "#e0e7ff", color: "#4f46e5" },
  { match: /fee|collect|invoice|payment/i, Icon: IndianRupee, bg: "#dcfce7", color: "#16a34a" },
  { match: /attend/i, Icon: CalendarCheck, bg: "#d1fae5", color: "#059669" },
  { match: /admi|enquir|lead|apply/i, Icon: FileSpreadsheet, bg: "#fce7f3", color: "#db2777" },
  { match: /hr|staff|employee|recruit|teacher/i, Icon: GraduationCap, bg: "#ffedd5", color: "#ea580c" },
  { match: /payroll|salary|payslip/i, Icon: Wallet, bg: "#f0f9ff", color: "#0369a1" },
  { match: /report|analytics/i, Icon: BarChart3, bg: "#ede9fe", color: "#7c3aed" },
  { match: /academic|class|subject|syllabus/i, Icon: BookOpen, bg: "#fce7f3", color: "#db2777" },
  { match: /library|book/i, Icon: Library, bg: "#f0fdf4", color: "#15803d" },
  { match: /transport|vehicle|route|driver/i, Icon: Bus, bg: "#fef9c3", color: "#ca8a04" },
  { match: /exam|result|grade/i, Icon: ClipboardCheck, bg: "#fef3c7", color: "#d97706" },
  { match: /timetable|schedule/i, Icon: Clock, bg: "#e0f2fe", color: "#0284c7" },
  { match: /comm|circular|notice|announc|sms|whatsapp|email/i, Icon: MessageSquare, bg: "#e0f2fe", color: "#026f9b" },
  { match: /hostel/i, Icon: BedDouble, bg: "#f3e8ff", color: "#7e22ce" },
  { match: /visitor/i, Icon: ShieldCheck, bg: "#ecfeff", color: "#0891b2" },
  { match: /health/i, Icon: HeartPulse, bg: "#ffe4e6", color: "#e11d48" },
  { match: /cert/i, Icon: Award, bg: "#fef9c3", color: "#ca8a04" },
  { match: /activit|sport|event/i, Icon: Trophy, bg: "#ffedd5", color: "#ea580c" },
  { match: /invent|asset/i, Icon: Package, bg: "#f1f5f9", color: "#475569" },
  { match: /lms|homework|assign/i, Icon: Monitor, bg: "#ede9fe", color: "#6d28d9" },
  { match: /front-office/i, Icon: Landmark, bg: "#e0f2fe", color: "#026f9b" },
  { match: /setting|config/i, Icon: Settings, bg: "#f1f5f9", color: "#475569" },
  { match: /profile/i, Icon: UserRound, bg: "#e0f2fe", color: "#0284c7" },
  { match: /work|leave/i, Icon: Briefcase, bg: "#fef3c7", color: "#b45309" },
  { match: /dashboard|overview/i, Icon: LayoutDashboard, bg: "#dceff9", color: "#026f9b" },
];

/** Returns a suitable Lucide icon and soft badge colors for any portal route/label. */
export function iconForRoute(href: string, label = ""): { Icon: LucideIcon; bg: string; color: string } {
  const hay = `${href} ${label}`;
  for (const m of MODULE_META) {
    if (m.match.test(hay)) return { Icon: m.Icon, bg: m.bg, color: m.color };
  }
  return { Icon: FileText, bg: "#dceff9", color: "#026f9b" };
}

const read = (portal: string): Recent[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key(portal)) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.href === "string" && typeof x.label === "string").slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
};

const readUsage = (portal: string): UsageMap => {
  try {
    const v = JSON.parse(localStorage.getItem(usageKey(portal)) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as UsageMap) : {};
  } catch {
    return {};
  }
};

const labelOf = (path: string) =>
  path.split("/").filter(Boolean).slice(1).slice(-1).map((s) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()))[0] ?? "Dashboard";

const bumpUsage = (portal: string, href: string, label?: string) => {
  const p = basePath(href);
  if (!p) return;
  try {
    const map = readUsage(portal);
    const prev = map[p];
    map[p] = { count: (prev?.count ?? 0) + 1, lastUsed: Date.now(), label: label || prev?.label || labelOf(p) };
    localStorage.setItem(usageKey(portal), JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: portal }));
  } catch { /* storage unavailable */ }
};

/** Put once in a portal's layout: remembers the 4 latest pages and tracks page usage frequency in this browser. */
export function RecordPage({ portal, home }: { portal: string; home: string }) {
  const path = usePathname();
  useEffect(() => {
    if (!path || path === home) return;
    try {
      const label = labelOf(path);
      const list = read(portal).filter((r) => r.href !== path);
      localStorage.setItem(key(portal), JSON.stringify([{ href: path, label }, ...list].slice(0, MAX_ITEMS)));
      bumpUsage(portal, path, label);
    } catch { /* storage unavailable */ }
  }, [path, portal, home]);
  return null;
}

/** Shared hook returning dynamically ranked quick actions, recent pages, and click tracker. */
export function useQuickActions(portal: string, actions: QuickAction[], limit = MAX_ITEMS) {
  const [recent, setRecent] = useState<Recent[]>([]);
  const [usage, setUsage] = useState<UsageMap>({});

  useEffect(() => {
    const sync = () => {
      setRecent(read(portal));
      setUsage(readUsage(portal));
    };
    sync();
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (!detail || detail === portal) sync();
    };
    window.addEventListener(CHANGE_EVENT, onUpdated);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onUpdated);
      window.removeEventListener("storage", sync);
    };
  }, [portal]);

  const rankedActions = useMemo(() => {
    const seen = new Set(actions.map((a) => basePath(a.href)));
    const extras: QuickAction[] = Object.entries(usage)
      .filter(([p, u]) => !seen.has(p) && u && u.count > 0 && p.startsWith(`/${portal}/`))
      .map(([p, u]) => ({ label: u.label || labelOf(p), mark: "→", href: p }));
    const pool = [...actions, ...extras];
    const order = new Map(pool.map((a, i) => [basePath(a.href), i]));
    return pool
      .sort((a, b) => {
        const ua = usage[basePath(a.href)];
        const ub = usage[basePath(b.href)];
        const countDiff = (ub?.count ?? 0) - (ua?.count ?? 0);
        if (countDiff !== 0) return countDiff;
        const timeDiff = (ub?.lastUsed ?? 0) - (ua?.lastUsed ?? 0);
        if (timeDiff !== 0) return timeDiff;
        return (order.get(basePath(a.href)) ?? 0) - (order.get(basePath(b.href)) ?? 0);
      })
      .slice(0, limit);
  }, [actions, usage, portal, limit]);

  const onActionClick = useCallback((a: QuickAction) => {
    bumpUsage(portal, a.href, a.label);
    setUsage(readUsage(portal));
  }, [portal]);

  return { topActions: rankedActions, recent, onActionClick };
}

export function QuickActions({ portal, actions, chips = false }: { portal: string; actions: QuickAction[]; chips?: boolean }) {
  const { topActions, recent, onActionClick } = useQuickActions(portal, actions, MAX_ITEMS);

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-label="Quick actions">
      <div className="flex flex-wrap items-baseline gap-3 border-b border-slate-100 px-5 py-3.5"><h2 className="text-base text-slate-900">Quick actions</h2><span className="text-xs text-slate-500">Your everyday tasks, one tap away</span></div>
      {chips
        ? <div className="flex flex-wrap gap-2.5 p-4">{topActions.map((a) => { const { Icon, bg, color } = iconForRoute(a.href, a.label); return <Link key={a.href} href={a.href} onClick={() => onActionClick(a)} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-900 hover:border-[#41afda] hover:bg-[#f3f9fd]"><span className="grid size-5 place-items-center rounded-full" style={{ background: bg }}><Icon className="size-3" style={{ color }} aria-hidden="true" /></span>{a.label}</Link>; })}</div>
        : <div className="grid gap-3 p-4 sm:grid-cols-2">{topActions.map((a) => { const { Icon, bg, color } = iconForRoute(a.href, a.label); return <Link key={a.href} href={a.href} onClick={() => onActionClick(a)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[14px] font-medium text-slate-900 hover:border-[#41afda] hover:bg-[#f3f9fd]"><span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: bg }}><Icon className="size-4" style={{ color }} aria-hidden="true" /></span>{a.label}</Link>; })}</div>}
      <div className="flex flex-wrap items-baseline gap-3 border-t border-slate-100 px-5 py-3.5"><h2 className="text-base text-slate-900">Recent pages</h2><span className="text-xs text-slate-500">Where you were last</span></div>
      {recent.length
        ? <div className="flex flex-wrap gap-2 px-5 pb-4">{recent.map((r) => { const { Icon, bg, color } = iconForRoute(r.href, r.label); return <Link key={r.href} href={r.href} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-[12.5px] text-slate-800 hover:border-[#41afda] hover:bg-[#f3f9fd]"><span className="grid size-4 place-items-center rounded-full" style={{ background: bg }}><Icon className="size-2.5" style={{ color }} aria-hidden="true" /></span>{r.label}</Link>; })}</div>
        : <p className="px-5 pb-4 text-sm text-slate-500">Pages you open will show here.</p>}
    </section>
  );
}
