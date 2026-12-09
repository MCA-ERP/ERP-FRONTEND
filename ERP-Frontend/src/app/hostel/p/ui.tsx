"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { Panel, SimpleTable, useAction } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ExportPrint } from "@/components/admin/export-print";
import { useHostel } from "../context";

/** Small pieces shared by the Hostel portal's pages. */
export { Tile, Tiles, pill, solid, name, post, input, Field, Avatar, Done, primary, initials } from "../../gate/p/ui";
export { StepStrip } from "./strip";

const TONE: Record<string, "good" | "warn" | "bad" | "info" | "mute"> = {
  Occupied: "good", Vacant: "info", Blocked: "bad", "Under maintenance": "bad", "Partly full": "warn", Full: "good", Empty: "info", Active: "good", "On home leave": "info", "Transfer requested": "warn",
  Open: "bad", Assigned: "warn", "In progress": "warn", Resolved: "good", Overdue: "bad", Urgent: "bad", Present: "good", Away: "info", "Not marked": "warn", Approved: "warn", Out: "info", Returned: "good", Cancelled: "mute", Declined: "bad", Pending: "warn",
  Sent: "info", Purchase: "info", "Top-up": "good", Veg: "info", "Non-veg": "info", Jain: "info", Today: "good", "On leave": "warn", "School Admin": "mute",
  Opted: "good", "Not opted": "mute", Inactive: "mute", Billed: "good", "Not billed": "warn", "No charge": "mute", Delivered: "good", "Not delivered": "bad", "Partly delivered": "warn", "Not back": "bad", Severe: "bad", Paid: "good", Failed: "bad",
};
export const Status = ({ s }: { s: string }) => <Chip tone={TONE[s] ?? "mute"}>{s}</Chip>;

export const day = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const inr = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `₹${n.toLocaleString("en-IN")}`);
export const num = (n: number) => n.toLocaleString("en-IN");
export const dash = (s: string | number | null | undefined) => (s === null || s === undefined || s === "" ? "—" : s);
/** What a search hit asked to find on the page it opened (?q=). */
export const useFind = () => useSearchParams().get("q") ?? "";
export const note = "rounded-xl border border-[#c0e4f3] bg-[#f3f9fd] px-3.5 py-2.5 text-[12.5px] text-slate-800";
export const card = "rounded-2xl border border-slate-200 bg-white";
export const redLine = "rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] font-semibold text-[#ac2c28] hover:border-[#ac2c28] disabled:opacity-50";

/** Runs a change, keeps what it said, and reloads the page and the sidebar counts. */
export function useDesk(reload: () => void) {
  const { refreshBadges } = useHostel();
  const act = useAction(() => { reload(); refreshBadges(); });
  const [done, setDone] = useState("");
  const say = async (fn: () => Promise<string>) => { setDone(""); let text = ""; const ok = await act.run(async () => { text = await fn(); }); if (ok) setDone(text); return ok; };
  return { ...act, done, say, clear: () => setDone("") };
}

export const Buttons = ({ children }: { children: ReactNode }) => <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">{children}</div>;
export const Info = ({ k, v }: { k: string; v: ReactNode }) => <div className="grid grid-cols-[8.5rem_1fr] gap-2 py-1 text-[13px]"><dt className="text-slate-500">{k}</dt><dd className="text-slate-900">{v}</dd></div>;

export interface TableRow { key: string; find: string; cells: ReactNode[]; out: (string | number | null | undefined)[]; /** matched against the drop-down filters */ tags?: string[] }
/** A table panel with a count, Export, a search box, drop-down filters and the table. */
export function Table({ title, noun, exportName, head, rows, empty, search = true, filters = [], initialSearch = "", extra }: { title: string; noun: string; exportName: string; head: string[]; rows: TableRow[]; empty: string; search?: boolean; filters?: { all: string; options: string[] }[]; initialSearch?: string; extra?: ReactNode }) {
  const [q, setQ] = useState(initialSearch); const [picks, setPicks] = useState<string[]>([]);
  const shown = rows.filter((r) => (!q.trim() || r.find.toLowerCase().includes(q.trim().toLowerCase())) && filters.every((_, i) => !picks[i] || r.tags?.includes(picks[i])));
  return (
    <Panel title={title} sub={`${shown.length} ${noun}`} right={<span className="flex flex-wrap items-center gap-2">{extra}{!search && <ExportPrint name={exportName} head={head.filter(Boolean)} rows={shown.map((r) => r.out)} />}</span>}>
      {search && <div className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title.toLowerCase()}`} className="w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]" />
        {filters.map((f, i) => <select key={f.all} aria-label={f.all} value={picks[i] ?? ""} onChange={(e) => { const next = [...picks]; next[i] = e.target.value; setPicks(next); }} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]"><option value="">{f.all}</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>)}
        <ExportPrint name={exportName} head={head.filter(Boolean)} rows={shown.map((r) => r.out)} />
      </div>}
      <SimpleTable head={head.map((h) => ({ h }))} empty={empty} rows={shown.map((r) => r.cells)} />
    </Panel>
  );
}
