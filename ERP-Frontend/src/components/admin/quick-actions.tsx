"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

/** Quick actions and recent pages for the top of a portal's dashboard. Used by every admin portal. */
export interface QuickAction { label: string; mark: string; href: string }
interface Recent { href: string; label: string }
interface UsageEntry { count: number; lastUsed: number; label: string }
type UsageMap = Record<string, UsageEntry>;

const MAX_ITEMS = 4;
const key = (portal: string) => `recent-pages:${portal}`;
const usageKey = (portal: string) => `action-usage:${portal}`;
const basePath = (href: string) => href.split("?")[0];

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

export function QuickActions({ portal, actions, chips = false }: { portal: string; actions: QuickAction[]; chips?: boolean }) {
  const [recent, setRecent] = useState<Recent[]>([]);
  const [usage, setUsage] = useState<UsageMap>({});
  useEffect(() => {
    setRecent(read(portal)); // eslint-disable-line react-hooks/set-state-in-effect
    setUsage(readUsage(portal));
  }, [portal]);

  const topActions = useMemo(() => {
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
      .slice(0, MAX_ITEMS);
  }, [actions, usage, portal]);

  const onActionClick = (a: QuickAction) => {
    bumpUsage(portal, a.href, a.label);
    setUsage(readUsage(portal));
  };

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-label="Quick actions">
      <div className="flex flex-wrap items-baseline gap-3 border-b border-slate-100 px-5 py-3.5"><h2 className="text-base text-slate-900">Quick actions</h2><span className="text-xs text-slate-500">Your everyday tasks, one tap away</span></div>
      {chips
        ? <div className="flex flex-wrap gap-2.5 p-4">{topActions.map((a) => <Link key={a.href} href={a.href} onClick={() => onActionClick(a)} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-900 hover:border-[#41afda] hover:bg-[#f3f9fd]"><span className="text-[12px] font-semibold text-[#026f9b]" aria-hidden="true">{a.mark}</span>{a.label}</Link>)}</div>
        : <div className="grid gap-3 p-4 sm:grid-cols-2">{topActions.map((a) => <Link key={a.href} href={a.href} onClick={() => onActionClick(a)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[14px] font-medium text-slate-900 hover:border-[#41afda] hover:bg-[#f3f9fd]"><span className="w-4 text-center text-[13px] font-semibold text-[#026f9b]" aria-hidden="true">{a.mark}</span>{a.label}</Link>)}</div>}
      <div className="flex flex-wrap items-baseline gap-3 border-t border-slate-100 px-5 py-3.5"><h2 className="text-base text-slate-900">Recent pages</h2><span className="text-xs text-slate-500">Where you were last</span></div>
      {recent.length ? <div className="flex flex-wrap gap-2 px-5 pb-4">{recent.map((r) => <Link key={r.href} href={r.href} className="rounded-full border border-slate-200 px-3 py-1 text-[12.5px] text-slate-800 hover:border-[#41afda]">{r.label}</Link>)}</div> : <p className="px-5 pb-4 text-sm text-slate-500">Pages you open will show here.</p>}
    </section>
  );
}
