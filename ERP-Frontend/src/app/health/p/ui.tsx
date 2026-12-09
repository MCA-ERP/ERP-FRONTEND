"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { Panel } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ExportPrint } from "@/components/admin/export-print";
import { StepStrip } from "./strip";

/** Small pieces shared by the Health portal's pages. */
export { Tile, Tiles, pill, solid, name, post, input, Field, Avatar, Done, primary, dash } from "../../gate/p/ui";
export { StepStrip };

const TONE: Record<string, "good" | "warn" | "bad" | "info" | "mute"> = {
  Signed: "good", "Not signed": "bad", Due: "warn", Resting: "warn", "In clinic": "warn", "Back to class": "good", "Sent home": "bad", Hospital: "bad",
  Sent: "info", Approved: "good", Declined: "bad", Booked: "good", Pending: "warn", Accepted: "good", Returned: "mute",
  Minor: "info", Moderate: "warn", Serious: "bad", Open: "warn", "Follow-up": "warn", Closed: "good", Scheduled: "warn", Done: "good", Missed: "bad",
  Confidential: "info", Improving: "good", Steady: "info", Watch: "warn", Low: "warn", High: "warn",
  Normal: "good", "Needs attention": "warn", Referred: "bad", Delivered: "good", "Not delivered": "bad", "Partly delivered": "warn", Active: "good", Stopped: "mute",
};
export const Status = ({ s }: { s: string }) => <Chip tone={TONE[s] ?? "mute"}>{s}</Chip>;

export const day = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const num = (n: number) => n.toLocaleString("en-IN");
export const todayIst = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const plusDays = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
/** What a search hit asked to find on the page it opened (?q=). */
export const useFind = () => useSearchParams().get("q") ?? "";
export const note = "rounded-xl border border-[#c0e4f3] bg-[#f3f9fd] px-3.5 py-2.5 text-[12.5px] text-slate-800";
export const danger = "rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] font-semibold text-[#ac2c28] hover:border-[#ac2c28] disabled:opacity-50";
export const Who = ({ name: n, sub }: { name: string; sub?: ReactNode }) => <span><span className="block text-slate-900">{n}</span>{sub && <span className="block text-[11px] text-[#026f9b]">{sub}</span>}</span>;
export const Actions = ({ children }: { children: ReactNode }) => <span className="flex justify-end gap-2 whitespace-nowrap">{children}</span>;
export const Buttons = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap justify-end gap-2 pt-2">{children}</div>;
/** Label and value lines inside a "View details" dialog. */
export const Lines = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1.5 text-[13px]">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="break-words text-slate-900">{v === "" || v === null || v === undefined ? "—" : v}</dd></div>)}</dl>
);

export interface Row { key: string; find: string; cells: ReactNode[]; out: (string | number | null | undefined)[]; group?: string[] }
/** Dates as the tables write them ("2 Nov 2026, 10:07") sort by time, everything else by its words and numbers. */
const compare = (a: string | number | null | undefined, b: string | number | null | undefined) => {
  const when = (v: unknown) => { const m = /^(\d{1,2} [A-Z][a-z]{2})[a-z]* (\d{4})(?:,? (\d{2}:\d{2}))?/.exec(String(v ?? "")); return m ? Date.parse(`${m[1]} ${m[2]} ${m[3] ?? "00:00"}`) : NaN; };
  const [x, y] = [when(a), when(b)];
  return Number.isNaN(x) || Number.isNaN(y) ? String(a ?? "").localeCompare(String(b ?? ""), "en", { numeric: true }) : x - y;
};

/** A table panel with a count, Export (Excel, PDF or CSV), a search box, an optional drop-down filter and sortable columns. */
export function Table({ title, noun, exportName, head, rows, empty, search = true, filter, initialSearch = "" }: { title: string; noun: string; exportName: string; head: string[]; rows: Row[]; empty: string; search?: boolean; filter?: string[]; initialSearch?: string }) {
  const [q, setQ] = useState(initialSearch); const [pick, setPick] = useState(""); const [sort, setSort] = useState<{ at: number; up: boolean } | null>(null);
  const found = rows.filter((r) => (!q.trim() || r.find.toLowerCase().includes(q.trim().toLowerCase())) && (!pick || !!r.group?.includes(pick)));
  const shown = sort ? [...found].sort((a, b) => compare(a.out[sort.at], b.out[sort.at]) * (sort.up ? 1 : -1)) : found;
  return (
    <Panel title={title} sub={`${shown.length} ${noun}`} right={search ? undefined : <ExportPrint name={exportName} head={head.filter(Boolean)} rows={shown.map((r) => r.out)} />}>
      {search && <div data-noprint="" className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title.toLowerCase()}`} className="w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]" />
        {filter && <select aria-label={`Filter ${title.toLowerCase()}`} value={pick} onChange={(e) => setPick(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]"><option value="">All</option>{filter.map((o) => <option key={o}>{o}</option>)}</select>}
      <ExportPrint name={exportName} head={head.filter(Boolean)} rows={shown.map((r) => r.out)} /></div>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>{head.map((h, i) => (
              <th key={h || i} aria-sort={sort?.at === i ? (sort.up ? "ascending" : "descending") : undefined} className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                {h ? <button type="button" className="inline-flex items-center gap-1 uppercase tracking-wide" onClick={() => setSort({ at: i, up: sort?.at === i ? !sort.up : true })}>{h}<span aria-hidden="true" className={sort?.at === i ? "text-[#026f9b]" : "text-slate-300"}>{sort?.at === i ? (sort.up ? "↑" : "↓") : "↕"}</span></button> : null}
              </th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!shown.length && <tr><td colSpan={head.length} className="px-4 py-8 text-center text-slate-400">{empty}</td></tr>}
            {shown.map((r) => <tr key={r.key} className="hover:bg-slate-50/60">{r.cells.map((c, i) => <td key={i} className="px-4 py-3 text-slate-700">{c}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
