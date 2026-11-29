"use client";

import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { L } from "./desk";
import { Table, inr, name, num } from "./ui";

interface Month { month: string; label: string; issued: number; partial: boolean }
/** The top of the chart's scale: the next round number at or above the tallest bar. */
export const scaleTop = (most: number) => { if (most <= 4) return 4; const step = 10 ** Math.floor(Math.log10(most)); return [1, 2, 4, 6, 8, 10].map((k) => k * step).find((v) => v >= most)!; };
function Bars({ months }: { months: Month[] }) {
  const top = scaleTop(Math.max(0, ...months.map((m) => m.issued)));
  const W = 1000, H = 330, left = 70, base = 290, high = 260; const slot = (W - left) / Math.max(1, months.length);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Books issued by month: ${months.map((m) => `${m.label} ${m.issued}`).join(", ")}`}>
      {[top, top / 2, 0].map((v) => { const y = base - (v / top) * high; return <g key={v}><line x1={left} x2={W} y1={y} y2={y} stroke="#e2e8f0" /><text x={left - 12} y={y + 6} textAnchor="end" fontSize="17" fill="#475569">{v}</text></g>; })}
      {months.map((m, i) => { const h = (m.issued / top) * high; const x = left + i * slot + slot * 0.15; return <g key={m.month}><rect x={x} y={base - h} width={slot * 0.7} height={h} rx="7" fill={m.partial ? "#c0e4f3" : "#81cae6"}><title>{`${m.label}: ${m.issued}`}</title></rect><text x={x + slot * 0.35} y={base + 28} textAnchor="middle" fontSize="17" fill="#334155">{m.label}</text></g>; })}
    </svg>
  );
}
export function Circulation() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ year: string; months: Month[]; top: { title: string; times: number }[] }>(`${L}/reports/circulation`), []);
  const now = x?.months.find((m) => m.partial); const most = Math.max(1, ...(x?.top.map((t) => t.times) ?? []));
  return (
    <div>
      <Head title="Circulation" subtitle="How much the library is used: issues by month and the most borrowed titles." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Panel title="Books issued by month" sub={x.year}>
            <div className="px-4 py-3">
              <Bars months={x.months} />
              {now && <p className="text-[11.5px] text-slate-500">{new Date(`${now.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long" })} is month to date.</p>}
            </div>
          </Panel>
          <Panel title="Most borrowed" sub="This year">
            {x.top.length ? (
              <ul className="space-y-2 px-4 py-4">{x.top.map((t) => (
                <li key={t.title} className="grid grid-cols-[8rem_1fr_4.5rem] items-center gap-3 text-[12px] text-slate-800">
                  <span className="truncate" title={t.title}>{t.title}</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${(t.times / most) * 100}%` }} /></span>
                  <span className="text-right tabular-nums">{t.times} time{t.times === 1 ? "" : "s"}</span>
                </li>
              ))}</ul>
            ) : <Empty text="No books have been issued this year." />}
          </Panel>
        </div>
      )}
    </div>
  );
}

interface Stock { category: string; titles: number; copies: number; available: number; issued: number; reference: number; damaged: number; lost: number; value: number }
export function StockReport() {
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Stock[] }>(`${L}/reports/stock`), []);
  return (
    <div data-report>
      <Head title="Stock" subtitle="Stock by category for the whole library: copies on the shelf, out on loan, damaged and lost." />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table search={false} title="Stock by category" noun="categories" exportName="library-stock" empty="No books yet." head={["Category", "Titles", "Copies", "Available", "Issued", "Reference only", "Damaged", "Lost", "Value"]}
        rows={data.items.map((r) => { const n = [r.titles, r.copies, r.available, r.issued, r.reference, r.damaged, r.lost]; return { key: r.category, find: r.category, out: [r.category, ...n, r.value], cells: [name(r.category), ...n.map(num), inr(r.value)] }; })} />}
    </div>
  );
}
