"use client";

import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { Table, inr, name, note, num } from "./ui";

interface Stock { category: string; items: number; value: number; used: number; low: number }
interface Dep { category: string; rate: number; assets: number; cost: number; depreciation: number; book: number }
const useReports = () => useLoad(() => schoolFetch<{ stock: Stock[]; depreciation: Dep[] }>("/inventory/reports"), []);

export function StockReport() {
  const { data: x, error, loading } = useReports();
  const most = Math.max(1, ...(x?.stock.map((s) => s.value) ?? []));
  return (
    <div data-report>
      <Head title="Stock" subtitle="Stock value and consumption by category." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <Panel title="Stock value by category" sub="At last purchase rate">
          {x.stock.length ? (
            <ul className="space-y-2.5 px-4 py-4">{x.stock.map((c) => (
              <li key={c.category} className="grid grid-cols-[7rem_1fr_6rem] items-center gap-2 text-[12px] text-slate-800">
                <span className="truncate" title={c.category}>{c.category}</span>
                <span className="h-1.5 overflow-hidden rounded-full border border-[#c0e4f3] bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${c.value ? Math.max(1, (c.value / most) * 100) : 0}%` }} /></span>
                <span className="text-right tabular-nums">{inr(c.value)}</span>
              </li>
            ))}</ul>
          ) : <Empty text="No items yet." />}
        </Panel>
        <Table search={false} title="Category summary" noun="categories" exportName="store-category-summary" empty="No items yet." head={["Category", "Items", "Stock value", "Used in last 30 days", "Low or out"]}
          rows={x.stock.map((c) => ({ key: c.category, find: c.category, out: [c.category, c.items, c.value, c.used, c.low], cells: [name(c.category), num(c.items), inr(c.value), inr(c.used), <span key="l" className={c.low ? "font-semibold text-[#ac2c28]" : ""}>{num(c.low)}</span>] }))} />
      </div>}
    </div>
  );
}

export function DepreciationReport() {
  const { data: x, error, loading } = useReports();
  return (
    <div data-report>
      <Head title="Asset Depreciation" subtitle="Asset cost, depreciation and book value by category (straight-line)." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <Table search={false} title="Depreciation by category" noun="categories" exportName="asset-depreciation" empty="No assets yet." head={["Category", "Rate", "Assets", "Cost", "Depreciation", "Book value"]}
          rows={x.depreciation.map((d) => ({ key: d.category, find: d.category, out: [d.category, `${d.rate}% a year`, d.assets, d.cost, d.depreciation, d.book], cells: [name(d.category), `${d.rate}% a year`, num(d.assets), inr(d.cost), inr(d.depreciation), inr(d.book)] }))} />
        <p className={note}>Book value never goes below 5% of cost. Buses are also in the Transport portal.</p>
      </div>}
    </div>
  );
}
