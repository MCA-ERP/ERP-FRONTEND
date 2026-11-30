"use client";

import { schoolFetch } from "@/lib/school-api";
import { armPrint, downloadCsv, saveCsv, saveExcel, type Report } from "@/components/admin/csv";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { num, pill, solid } from "./ui";

interface Data { occupancy: { name: string; pct: number }[]; categories: { category: string; count: number }[]; files: Record<string, Report> }
const CARDS = [
  { key: "occupancy", title: "Room occupancy", about: "Beds used and free by hostel and room" },
  { key: "residents", title: "Residents", about: "Everyone in the hostels with bed, mess plan, diet and parent contact" },
  { key: "mess", title: "Mess", about: "Weekly menu, today's meal count, special diets and billing" },
  { key: "complaints", title: "Complaints", about: "Every complaint with status, and totals by category" },
];
const Bar = ({ label, share, value }: { label: string; share: number; value: string }) => (
  <li className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-[12px] text-slate-800">
    <span className="truncate">{label}</span>
    <span className="h-1.5 overflow-hidden rounded-full bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${Math.min(100, share)}%` }} /></span>
    <span className="text-right tabular-nums">{value}</span>
  </li>
);

export function Reports() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Data>("/hostel/reports"), []);
  const most = Math.max(1, ...(x?.categories.map((c) => c.count) ?? []));
  // PDF opens the preview, from which it is printed or saved
  const get = (r: Report, kind: "excel" | "csv" | "pdf") => { if (kind === "pdf") { armPrint(); downloadCsv(r.filename, r.header, r.rows); } else (kind === "excel" ? saveExcel : saveCsv)(r); };
  return (
    <div>
      <Head title="Reports & Downloads" subtitle="Occupancy and complaints at a glance, and every report as Excel, CSV or PDF." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Occupancy" sub="% of usable beds">{x.occupancy.length ? <ul className="space-y-2.5 px-4 py-4">{x.occupancy.map((h) => <Bar key={h.name} label={h.name} share={h.pct} value={`${h.pct}%`} />)}</ul> : <Empty text="No hostels yet." />}</Panel>
            <Panel title="Complaints by category">{x.categories.length ? <ul className="space-y-2.5 px-4 py-4">{x.categories.map((c) => <Bar key={c.category} label={c.category} share={(c.count / most) * 100} value={String(c.count)} />)}</ul> : <Empty text="No complaints yet." />}</Panel>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>{CARDS.map((c) => { const r = x.files[c.key]; return (
            <Panel key={c.key} title={c.title} sub={`${num(r?.rows.length ?? 0)} rows`}>
              <div className="px-4 py-3">
                <p className="min-h-9 text-[12px] text-slate-600">{c.about}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" className={solid} disabled={!r} onClick={() => r && get(r, "excel")}>Excel</button>
                  <button type="button" className={pill} disabled={!r} onClick={() => r && get(r, "csv")}>CSV</button>
                  <button type="button" className={pill} disabled={!r} onClick={() => r && get(r, "pdf")}>PDF</button>
                </div>
              </div>
            </Panel>
          ); })}</div>
        </div>
      )}
    </div>
  );
}
