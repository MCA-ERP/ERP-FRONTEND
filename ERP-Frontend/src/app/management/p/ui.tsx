"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ExportPrint } from "@/components/admin/export-print";
import { ErrorBanner, inputCls, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { useManagement } from "../context";
import { Loading } from "../../admissions/m/ui";

export { AMBER, BLUE, BarRows, Loading, blueBtn, dmy, pillBtn } from "../../admissions/m/ui";
export const GREEN = "bg-[#d9efe8]";

export const num = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("en-IN"));
export const pc = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n}%`);
/** ₹13.01 Cr, ₹78L, ₹4,500 */
export const money = (n: number | null | undefined) => {
  if (n === null || n === undefined) return "—";
  const a = Math.abs(n), sign = n < 0 ? "−" : "";
  if (a >= 10_000_000) return `${sign}₹${(a / 10_000_000).toFixed(2)} Cr`;
  if (a >= 100_000) return `${sign}₹${(a / 100_000).toFixed(1).replace(/\.0$/, "")}L`;
  return `${sign}₹${a.toLocaleString("en-IN")}`;
};

/** A headline figure, sized so that six sit in a row. */
export function Tile({ label, value, sub, bg, tone }: { label: string; value: ReactNode; sub?: ReactNode; bg: string; tone?: string }) {
  return <div className={`rounded-2xl px-3.5 py-3.5 ${bg}`}><p className="text-xs text-slate-700">{label}</p><p className={`mt-0.5 whitespace-nowrap text-[21px] font-bold leading-tight tabular-nums ${tone ?? "text-slate-900"}`}>{value}</p>{sub && <p className="mt-0.5 text-xs text-slate-700">{sub}</p>}</div>;
}
/** The branch picker above a page, with the academic year and when the figures were read. */
export function BranchBar({ value, onChange, year, asOf }: { value: string; onChange: (v: string) => void; year?: string; asOf?: string }) {
  const { me } = useManagement();
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 print:hidden">
      <label className="flex items-center gap-2 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] py-0.5 pl-3.5 pr-2 text-[13px] text-[#026f9b]">
        Branch
        <SearchSelect aria-label="Branch" value={value} onChange={(e) => onChange(e.target.value)} className="cursor-pointer bg-transparent py-1.5 font-semibold text-slate-900 outline-none">
          <option value="">All branches</option>
          {me.branches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        </SearchSelect>
      </label>
      {asOf && <span className="ml-auto block pr-1 text-[12px] text-slate-500">{year ? `Academic year ${year} · ` : ""}as of {new Date(asOf).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" })}</span>}
    </div>
  );
}
/** Bars of money by name, longest first, the eight largest. */
export const amounts = (lines: { name: string; amount: number }[]) => lines.slice(0, 8).map((l) => ({ label: l.name, value: l.amount, max: Math.max(1, ...lines.map((x) => x.amount)), text: money(l.amount) }));
export const Grid = ({ children, min = 170 }: { children: ReactNode; min?: number }) => <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))` }}>{children}</div>;
export const Pair = ({ children }: { children: ReactNode }) => <div className="mt-5 grid gap-5 lg:grid-cols-2">{children}</div>;
export const Empty = ({ title, note }: { title: string; note: string }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <p className="text-[15px] font-semibold text-slate-900">{title}</p>
    <p className="mx-auto mt-1 max-w-lg text-[13px] text-slate-500">{note}</p>
  </div>
);
export const Note = ({ children }: { children: ReactNode }) => <p className="mt-5 rounded-2xl border border-[#c0e4f3] bg-[#f3f9fd] px-4 py-3 text-[12.5px] text-slate-800">{children}</p>;
export const SOURCE_NOTE = "Figures come from the branch portals (School Admin, Fee & Finance, HR, Admissions and others) and cover every student.";
export const Status = ({ status }: { status: string }) => <Chip tone={/Action|Expir|risk|Delayed|Rejected|Overdue/.test(status) ? "bad" : /Watch|Renewal|look|Pending|Request|Behind|Plan|Due|Draft|Calculated|Verified|Investigating|Open/.test(status) ? "warn" : "good"}>{status}</Chip>;

/** The All / Schools / Colleges filter. */
export type Kind = "All" | "School" | "College";
export function KindFilter({ value, onChange }: { value: Kind; onChange: (k: Kind) => void }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Show">
      {(["All", "School", "College"] as Kind[]).map((k) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`rounded-full border px-4 py-1.5 text-[13px] font-semibold ${value === k ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"}`}>{k === "All" ? "All" : `${k}s`}</button>)}
    </div>
  );
}

/** One page's data: loads the path, shows the error or "Loading…", then draws the body. */
export function Page<T>({ path, children }: { path: string; children: (data: T, reload: () => void) => ReactNode }) {
  const { data, error, reload } = useLoad(() => schoolFetch<T>(path), [path]);
  return (
    <div data-report>
      <ErrorBanner message={error} />
      {data ? children(data, reload) : !error && <Loading />}
    </div>
  );
}

const singular = (noun: string) => ({ policies: "policy", entities: "entity", people: "person", classes: "class" })[noun] ?? noun.replace(/s$/, "");

/** A cell that shows one thing and sorts and exports as another. */
export interface Cell { v: string | number | null; show?: ReactNode }
export const cell = (v: string | number | null, show?: ReactNode): Cell => ({ v, show });

/**
 * A table panel: heading, count, Export and Print, a search box, and headings that sort. `actions` is the last column
 * of buttons, which is not exported.
 */
export function Table({ title, noun, sub, head, rows, actions, empty = "Nothing here yet.", search = true, tools = "both", name }: { title: string; noun?: string; sub?: string; head: string[]; rows: Cell[][]; actions?: ReactNode[]; empty?: string; search?: boolean; tools?: "both" | "export" | "none"; name?: string }) {
  const [q, setQ] = useState("");
  const [by, setBy] = useState<{ col: number; up: boolean } | null>(null);
  const needle = q.trim().toLowerCase();
  let list = rows.map((cells, i) => ({ cells, action: actions?.[i] }));
  if (needle) list = list.filter((r) => r.cells.some((c) => String(c.v ?? "").toLowerCase().includes(needle)));
  if (by) list = [...list].sort((a, b) => {
    const x = a.cells[by.col]?.v, y = b.cells[by.col]?.v;
    const d = typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""), "en", { numeric: true });
    return by.up ? d : -d;
  });
  // with row buttons the text wraps, so the buttons stay on screen instead of scrolling out of sight
  const buttons = !!actions?.some(Boolean);
  return (
    <Panel title={title} sub={sub ?? (noun ? `${rows.length} ${rows.length === 1 ? singular(noun) : noun}` : undefined)} right={search || tools === "none" ? undefined : <ExportPrint print={tools === "both"} name={name ?? title.toLowerCase().replace(/[^a-z0-9]+/g, "-")} head={head} rows={list.map((r) => r.cells.map((c) => c.v))} />}>
      {search && <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4"><input className={`${inputCls} max-w-xs`} placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />{tools !== "none" && <ExportPrint print={tools === "both"} name={name ?? title.toLowerCase().replace(/[^a-z0-9]+/g, "-")} head={head} rows={list.map((r) => r.cells.map((c) => c.v))} />}</div>}
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-[#f3f9fd]">
            <tr>
              {head.map((h, i) => <th key={`${h}${i}`} aria-sort={by?.col === i ? (by.up ? "ascending" : "descending") : "none"} className={`${buttons ? "px-3" : "px-4"} py-2.5 text-left`}><button type="button" onClick={() => setBy({ col: i, up: by?.col === i ? !by.up : true })} className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-900">{h} <span aria-hidden="true" className="text-slate-300">{by?.col === i ? (by.up ? "↑" : "↓") : "↕"}</span></button></th>)}
              {actions && <th><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!list.length && <tr><td colSpan={head.length + (actions ? 1 : 0)} className="px-4 py-8 text-center text-slate-400">{empty}</td></tr>}
            {list.map((r, i) => (
              <tr key={i} className="hover:bg-slate-50">
                {r.cells.map((c, j) => <td key={j} className={`${buttons ? "px-3" : "whitespace-nowrap px-4"} py-3 text-slate-900 ${j === 0 ? "whitespace-nowrap font-semibold" : ""}`}>{c.show ?? (c.v === null || c.v === "" ? "—" : typeof c.v === "number" ? c.v.toLocaleString("en-IN") : c.v)}</td>)}
                {actions && <td className="whitespace-nowrap px-4 py-2 text-right">{r.action}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
