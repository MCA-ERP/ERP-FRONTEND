"use client";

import Link from "next/link";
import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Tiles } from "@/components/admin/dash-ui";
import { AlertIcon, type AlertSeverity } from "@/app/super-admin/s/alerts";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { usePoll } from "@/lib/use-poll";

export type AlertTab = "notifications" | "pending-approvals" | "reminders";
interface Alert { key: string; severity: AlertSeverity; title: string; detail: string; count: number; href: string }
interface Setup { attention: { key: string; title: string; sub: string }[] }

const STEP_LINK: Record<string, string> = { year: "/school/setup?tab=years", grades: "/school/setup?tab=grades", sections: "/school/setup?tab=sections", subjects: "/school/setup?tab=subjects", students: "/school/students" };
const BAR: Record<AlertSeverity, string> = { critical: "bg-[#ac2c28]", warning: "bg-[#a86b12]", info: "bg-[#026f9b]" };
const CHIP: Record<AlertSeverity, string> = { critical: "bg-[#fce0df] text-[#ac2c28]", warning: "bg-[#f8ecd6] text-[#8a5a0b]", info: "bg-[#dceff9] text-[#026f9b]" };
const NAME: Record<AlertSeverity, string> = { critical: "Critical", warning: "Warning", info: "Info" };
const isApproval = (key: string) => key === "staff-leave" || key === "student-leave" || key.startsWith("parent-");
const STORE = "mca-school-notifications-read";
const mark = (a: Alert) => `${a.key}|${a.title}|${a.detail}`;

/** Alerts & Notifications, laid out as in the Super Admin portal. Alerts come from live records and leave once dealt with. */
export function Alerts({ tab }: { tab: AlertTab }) {
  const feed = useLoad(() => schoolFetch<{ alerts: Alert[] }>("/school/topbar/notifications"), []);
  const setup = useLoad(() => schoolFetch<Setup>("/school/dashboard/overview"), []);
  usePoll(feed.reload, 60_000);
  const [read, setRead] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try { return JSON.parse(window.localStorage.getItem(STORE) ?? "[]") as string[]; } catch { return []; }
  });
  const steps: Alert[] = (setup.data?.attention ?? []).map((s) => ({ key: `setup-${s.key}`, severity: "info", title: s.title, detail: s.sub, count: 1, href: STEP_LINK[s.key] ?? "/school/setup" }));
  const live = feed.data?.alerts ?? [];
  const all = [...live, ...steps];
  const loading = (feed.loading && !feed.data) || (setup.loading && !setup.data);
  const unread = all.filter((a) => !read.includes(mark(a))).length;
  const readAll = () => {
    const next = all.map(mark);
    setRead(next);
    try { window.localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* private window: it stays for this visit */ }
  };
  const list = tab === "pending-approvals" ? live.filter((a) => isApproval(a.key)) : all.filter((a) => !isApproval(a.key));
  const of = (s: AlertSeverity) => list.filter((a) => a.severity === s).length;
  const title = tab === "pending-approvals" ? "Pending approvals" : "Reminders";

  return (
    <div className="space-y-5" data-report>
      <ErrorBanner message={feed.error || setup.error} />
      {tab === "notifications" ? (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-base text-slate-900">All notifications</h2>
            <span className="text-xs font-semibold text-[#026f9b]">{unread} unread</span>
            <button type="button" disabled={!unread} onClick={readAll} className="ml-auto rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold hover:border-slate-400 disabled:opacity-50">Mark all as read</button>
          </div>
          {!all.length ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">{loading ? "Loading…" : "No notifications."}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {all.map((a) => {
                const fresh = !read.includes(mark(a));
                return (
                  <li key={a.key}>
                    <Link href={a.href} className="flex items-start gap-3 px-5 py-2.5 hover:bg-slate-50">
                      <AlertIcon severity={a.severity} />
                      <span className="min-w-0 flex-1"><b className={`block text-[13.5px] text-slate-900 ${fresh ? "font-bold" : "font-semibold"}`}>{a.title}</b><span className="block truncate text-xs text-slate-500">{a.detail}</span></span>
                      {fresh && <span className="mt-2 size-2 flex-none rounded-full bg-[#0294ce]" aria-label="Unread" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (<>
        <Tiles items={[
          { label: "Open", value: loading ? "…" : list.length, sub: "Waiting now" },
          { label: "Critical", value: loading ? "…" : of("critical"), sub: "Act today" },
          { label: "Warning", value: loading ? "…" : of("warning"), sub: "Act this week" },
          { label: "Info", value: loading ? "…" : of("info"), sub: "Good to know" },
        ]} />
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-base text-slate-900">{title}</h2>
            <span className="text-xs text-slate-500">{list.length} alert{list.length === 1 ? "" : "s"}</span>
          </div>
          {!list.length ? (
            <p className="px-5 py-10 text-center text-sm text-slate-400">{loading ? "Loading…" : "Nothing needs attention here right now."}</p>
          ) : (
            <ul>
              {list.map((a) => (
                <li key={a.key} className="flex flex-wrap items-start gap-3 border-b border-slate-100 px-5 py-3.5 last:border-b-0">
                  <span className={`w-1 flex-none self-stretch rounded ${BAR[a.severity]}`} aria-hidden="true" />
                  <div className="min-w-[240px] flex-1">
                    <p className="flex flex-wrap items-center gap-2"><b className="font-semibold text-slate-900">{a.title}</b><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${CHIP[a.severity]}`}>{NAME[a.severity]}</span></p>
                    <p className="mt-1 text-sm text-slate-800">{a.detail}</p>
                  </div>
                  <Link href={a.href} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold hover:border-slate-400">View details</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </>)}
    </div>
  );
}
