"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, SimpleTable } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ExportPrint } from "@/components/admin/export-print";
import { inputCls } from "@/components/admin/ui";
import { printHtml } from "../../school/s/fo-pages";
import { SuccessNote } from "@/components/admin/success-note";

/** Small pieces shared by the Visitor & Security portal's pages. */
export { Tile, Tiles, pill, solid, name } from "../../hr/h/ui";

export const post = <T,>(path: string, body: unknown = {}) => schoolFetch<T>(path, json("POST", body));
export const dash = (s: string | number | null | undefined) => (s === null || s === undefined || s === "" ? "—" : s);
export const initials = (n: string) => n.replace(/^(mr|mrs|ms|miss|dr)\.?\s+/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
export const Avatar = ({ text, tone = "blue" }: { text: string; tone?: "blue" | "red" | "amber" }) => <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold ${{ blue: "bg-[#dceff9] text-[#026f9b]", red: "bg-[#fce0df] text-[#ac2c28]", amber: "bg-[#f8ecd6] text-[#8a5a0b]" }[tone]}`}>{text}</span>;

const TONE: Record<string, "good" | "warn" | "bad" | "info" | "mute"> = {
  "In campus": "good", Overstaying: "warn", Expected: "warn", "Pending approval": "warn", Left: "good", Out: "warn", Returned: "mute", Rejected: "bad", Cancelled: "mute",
  "Watch list": "bad", Done: "good", Late: "warn", Returnable: "info", "Non-returnable": "info", "All clear": "good", Active: "bad", Drill: "warn", "On campus": "good", "Out on pass": "warn", "On leave": "info", "Not in": "mute", In: "good", Authorised: "good", Delivered: "good", "Not delivered": "bad", "Partly delivered": "warn", Sent: "warn", "Pass issued": "good", Declined: "bad", Open: "warn", Investigating: "warn", Closed: "mute", Verified: "good", "Not verified": "warn",
};
export const Status = ({ s }: { s: string }) => <Chip tone={TONE[s] ?? "mute"}>{s}</Chip>;

export const Field = ({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) => <label className={`block ${className}`}><span className="mb-1 block text-[12.5px] font-medium text-slate-900">{label}</span>{children}</label>;
export const input = inputCls;
export const primary = "rounded-full bg-[#026f9b] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#014a67] disabled:opacity-50";
export const Done = ({ text }: { text: string }) => <SuccessNote text={text} />;

export interface TableRow { key: string; find: string; cells: ReactNode[]; out: (string | number | null | undefined)[]; /** matched against the drop-down filter */ group?: string | string[] }
/** A table panel with a count, Export and Print, a search box, an optional drop-down filter and the table. */
export function Table({ title, noun, exportName, head, rows, empty, search = true, filter, initialSearch = "" }: { title: string; noun: string; exportName: string; head: string[]; rows: TableRow[]; empty: string; search?: boolean; filter?: { all: string; options: string[] }; initialSearch?: string }) {
  const [q, setQ] = useState(initialSearch); const [pick, setPick] = useState("");
  const shown = rows.filter((r) => (!q.trim() || r.find.toLowerCase().includes(q.trim().toLowerCase())) && (!pick || [r.group].flat().includes(pick)));
  return (
    <Panel title={title} sub={`${shown.length} ${noun}`} right={search ? undefined : <ExportPrint name={exportName} head={head.filter(Boolean)} rows={shown.map((r) => r.out)} />}>
      {search && <div className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title.toLowerCase()}`} className="w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]" />
        {filter && <select aria-label={filter.all} value={pick} onChange={(e) => setPick(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]"><option value="">{filter.all}</option>{filter.options.map((o) => <option key={o}>{o}</option>)}</select>}
      <ExportPrint name={exportName} head={head.filter(Boolean)} rows={shown.map((r) => r.out)} /></div>}
      <SimpleTable head={head.map((h) => ({ h }))} empty={empty} rows={shown.map((r) => r.cells)} />
    </Panel>
  );
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Prints a badge or a gate pass card. Every value is escaped; the photo is the school's own short-lived link. */
export function printCard(school: string, title: string, head: string, rows: [string, string][], photo?: string) {
  printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body style="font-family:Arial;padding:24px"><div style="width:320px;border:1px solid #999;padding:16px;margin:auto"><h3 style="text-align:center;margin:0">${esc(school)}</h3><p style="text-align:center;color:#666;font-size:12px;margin:2px 0 8px">${esc(title)}</p><hr/>${photo ? `<img src="${esc(photo)}" alt="" style="display:block;margin:8px auto;max-width:120px;max-height:140px"/>` : ""}<h2 style="text-align:center;color:#026f9b;margin:8px 0">${esc(head)}</h2><table style="width:100%;font-size:13px">${rows.map(([k, v]) => `<tr><td style="color:#666;padding:3px 0">${esc(k)}</td><td>${esc(v || "—")}</td></tr>`).join("")}</table><div style="display:flex;justify-content:space-between;margin-top:36px;font-size:11px;color:#666"><span>Issued at the gate</span><span>Security</span></div></div></body></html>`);
}
