"use client";

import { useState } from "react";
import { TabBar } from "@/components/admin/dash";
import { Tiles } from "@/components/admin/dash-ui";

export type NoticeSeverity = "critical" | "warning" | "info";
export interface Notice { key: string; title: string; detail?: string; when?: string; severity: NoticeSeverity; unread: boolean; mark?: string }

/** The portals' own words for how urgent something is. */
export const severityOf = (tone?: string): NoticeSeverity => (tone === "bad" ? "critical" : tone === "warn" ? "warning" : "info");

const BAR: Record<NoticeSeverity, string> = { critical: "bg-[#ac2c28]", warning: "bg-[#a86b12]", info: "bg-[#026f9b]" };
const SOFT: Record<NoticeSeverity, string> = { critical: "bg-[#fce0df] text-[#ac2c28]", warning: "bg-[#f8ecd6] text-[#8a5a0b]", info: "bg-[#dceff9] text-[#026f9b]" };
const NAME: Record<NoticeSeverity, string> = { critical: "Critical", warning: "Warning", info: "Info" };

/**
 * Alerts & Notifications as every portal shows it: all notifications in one list, and the ones that need action as
 * alert cards. The portal supplies the items, and what opening one or reading them all does.
 */
export function AlertsAndNotifications({ items: fresh, loading, busy, onOpen: open, onReadAll: readAll }: {
  items: Notice[]; loading: boolean; busy?: boolean; onOpen: (key: string) => void; onReadAll: () => void;
}) {
  const [tab, setTab] = useState<"notifications" | "alerts">("notifications");
  // optimistic: what was just read looks read at once, without waiting for the server. When the list is loaded again it
  // is the server's word that counts, so a change that did not save goes back to unread.
  const [seen, setSeen] = useState<{ of: Notice[]; keys: Set<string> }>({ of: fresh, keys: new Set() });
  const keys = seen.of === fresh ? seen.keys : new Set<string>();
  const items = keys.size ? fresh.map((n) => (keys.has(n.key) ? { ...n, unread: false } : n)) : fresh;
  const onOpen = (key: string) => { setSeen({ of: fresh, keys: new Set([...keys, key]) }); open(key); };
  const onReadAll = () => { setSeen({ of: fresh, keys: new Set(fresh.map((n) => n.key)) }); readAll(); };
  const unread = items.filter((n) => n.unread).length;
  const alerts = items.filter((n) => n.severity !== "info");
  const of = (s: NoticeSeverity) => alerts.filter((n) => n.severity === s).length;
  const readAllButton = <button type="button" disabled={busy || !unread} onClick={onReadAll} className="ml-auto rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold hover:border-slate-400 disabled:opacity-50">Mark all as read</button>;

  return (
    <div className="space-y-5" data-report>
      <TabBar value={tab} onChange={(t) => setTab(t === "alerts" ? "alerts" : "notifications")} tabs={[["notifications", "Notifications"], ["alerts", "Alerts"]]} />
      {tab === "notifications" ? (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-base text-slate-900">All notifications</h2>
            <span className="text-xs font-semibold text-[#026f9b]">{unread} unread</span>
            {readAllButton}
          </div>
          {!items.length ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">{loading ? "Loading…" : "Nothing new. You are up to date."}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.key}>
                  <button type="button" onClick={() => onOpen(n.key)} className="flex w-full items-start gap-3 px-5 py-2.5 text-left hover:bg-slate-50">
                    <span aria-hidden="true" className={`grid size-8 flex-none place-items-center rounded-lg text-xs font-bold ${SOFT[n.severity]}`}>{n.mark || (n.severity === "info" ? "i" : "!")}</span>
                    <span className="min-w-0 flex-1">
                      <b className={`block text-[13.5px] text-slate-900 ${n.unread ? "font-bold" : "font-semibold"}`}>{n.title}</b>
                      {n.detail && <span className="block truncate text-xs text-slate-500">{n.detail}</span>}
                      {n.when && <span className="block text-[11.5px] text-slate-400">{n.when}</span>}
                    </span>
                    {n.unread && <span className="mt-2 size-2 flex-none rounded-full bg-[#0294ce]" aria-label="Unread" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (<>
        <Tiles items={[
          { label: "Open", value: loading ? "…" : alerts.length, sub: "Need action" },
          { label: "Critical", value: loading ? "…" : of("critical"), sub: "Act today" },
          { label: "Warning", value: loading ? "…" : of("warning"), sub: "Act this week" },
          { label: "Unread", value: loading ? "…" : unread, sub: "All notifications" },
        ]} />
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-base text-slate-900">Alerts</h2>
            <span className="text-xs text-slate-500">{alerts.length} alert{alerts.length === 1 ? "" : "s"}</span>
          </div>
          {!alerts.length ? (
            <p className="px-5 py-10 text-center text-sm text-slate-400">{loading ? "Loading…" : "Nothing needs attention here right now."}</p>
          ) : (
            <ul>
              {alerts.map((n) => (
                <li key={n.key} className="flex flex-wrap items-start gap-3 border-b border-slate-100 px-5 py-3.5 last:border-b-0">
                  <span className={`w-1 flex-none self-stretch rounded ${BAR[n.severity]}`} aria-hidden="true" />
                  <div className="min-w-[240px] flex-1">
                    <p className="flex flex-wrap items-center gap-2"><b className="font-semibold text-slate-900">{n.title}</b><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${SOFT[n.severity]}`}>{NAME[n.severity]}</span></p>
                    {n.detail && <p className="mt-1 text-sm text-slate-800">{n.detail}</p>}
                    {n.when && <p className="mt-0.5 text-xs text-slate-500">{n.when}</p>}
                  </div>
                  <button type="button" onClick={() => onOpen(n.key)} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold hover:border-slate-400">View details</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </>)}
    </div>
  );
}
