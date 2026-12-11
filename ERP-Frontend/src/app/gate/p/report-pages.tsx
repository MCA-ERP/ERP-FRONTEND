"use client";

import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { armPrint, downloadCsv, saveCsv, saveExcel } from "@/components/admin/csv";
import { buildWorkbook } from "@/components/admin/xlsx";
import { Head, redBtn, whiteBtn } from "../../teacher/t/head";
import { Loading, day } from "../../teacher/t/dash-pages";
import { Tile, Tiles, pill, solid } from "./ui";

/** The gate's report: visitors over the period, and every register as an Excel, CSV or PDF download. */
type Cell = string | number | null | undefined;
interface Report {
  date: string; time: string; days: number; total: number; average_min: number; student_today: number; staff_today: number;
  per: { date: string; visits: number }[]; purposes: { purpose: string; visits: number }[];
  visits: { visit_date: string; name: string; mobile: string; company: string; purpose: string; details: string; meeting: string; in_time: string | null; out_time: string | null; id_masked: string; badge: string }[];
  passes: { code: string; for_kind: string; name: string; class_dept: string; reason: string; details: string; picked_up_by: string; items: string; quantity: number; going_to: string; returnable: boolean; pass_date: string; out_at: string | null; returned_at: string | null; status: string }[];
  late: { date: string; student: string; class_label: string; arrived_at: string; late_min: number; reason: string }[];
  staff: { name: string; designation: string; in_time: string; late: boolean; pass: string; now: string }[];
  log: { time: string; movement: string; who: string; details: string }[];
}
interface Sheet { name: string; header: string[]; rows: Cell[][] }

const registerSheets = (x: Report): Sheet[] => [{ name: "Visitor register", header: ["Date", "Badge", "Visitor", "Mobile", "Company", "Purpose", "Remarks", "Met", "In", "Out", "ID"], rows: x.visits.map((v) => [day(v.visit_date), v.badge, v.name, v.mobile, v.company, v.purpose, v.details, v.meeting, v.in_time, v.out_time, v.id_masked]) }];
function passSheets(x: Report): Sheet[] {
  const of = (k: string) => x.passes.filter((p) => p.for_kind === k);
  return [
    { name: "Student passes", header: ["Pass", "Date", "Student name", "Class", "Reason", "Picked up by", "Left at", "Status"], rows: of("Student").map((p) => [p.code, day(p.pass_date), p.name, p.class_dept, p.details || p.reason, p.picked_up_by, p.out_at, p.status]) },
    { name: "Staff passes", header: ["Pass", "Date", "Staff", "Designation", "Reason", "Out", "Returned", "Status"], rows: of("Staff").map((p) => [p.code, day(p.pass_date), p.name, p.class_dept, p.reason, p.out_at, p.returned_at, p.status]) },
    { name: "Material passes", header: ["Pass", "Date", "Items", "Quantity", "Type", "Going to", "Carried by", "Status"], rows: of("Material").map((p) => [p.code, day(p.pass_date), p.items, p.quantity, p.returnable ? "Returnable" : "Non-returnable", p.going_to, p.name, p.status]) },
  ];
}
const movementSheets = (x: Report): Sheet[] => [
  { name: "Late arrivals", header: ["Date", "Student name", "Class", "Arrived", "Late by (min)", "Reason"], rows: x.late.map((l) => [day(l.date), l.student, l.class_label, l.arrived_at, l.late_min, l.reason]) },
  { name: "Staff in and out", header: ["Staff", "Designation", "Came in", "Late", "Out on pass", "Now"], rows: x.staff.map((s) => [s.name, s.designation, s.in_time, s.late ? "Yes" : "", s.pass, s.now]) },
  { name: "Gate log", header: ["Time", "In / Out", "Who", "Details"], rows: x.log.map((l) => [l.time, l.movement, l.who, l.details]) },
];
const summarySheets = (x: Report): Sheet[] => [
  { name: "Key figures", header: ["Figure", "Value"], rows: [[`Visitors (${x.days} days)`, x.total], ["Average visit (minutes)", x.average_min], ["Student gate passes today", x.student_today], ["Staff gate passes today", x.staff_today]] },
  { name: "Visitors a day", header: ["Date", "Visitors"], rows: x.per.map((p) => [day(p.date), p.visits]) },
  { name: "Why they came", header: ["Purpose", "Visits"], rows: x.purposes.map((p) => [p.purpose, p.visits]) },
];

/** Several tables as one, for CSV and PDF: each part starts with its name and its own column titles. */
function flat(sheets: Sheet[]): { header: string[]; rows: Cell[][] } {
  if (sheets.length === 1) return { header: sheets[0].header, rows: sheets[0].rows };
  const width = Math.max(...sheets.map((s) => s.header.length));
  const pad = (r: Cell[]) => [...r, ...Array.from({ length: width - r.length }, () => "")];
  const [first, ...rest] = sheets;
  return {
    header: pad([first.name]) as string[],
    rows: [pad(first.header), ...first.rows.map(pad), ...rest.flatMap((s) => [pad([]), pad([s.name]), pad(s.header), ...s.rows.map(pad)])],
  };
}
function excel(file: string, sheets: Sheet[]) {
  if (sheets.length === 1) return saveExcel({ filename: file, header: sheets[0].header, rows: sheets[0].rows });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(buildWorkbook(sheets));
  a.download = `${file}-${new Date().toLocaleDateString("en-CA")}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
}
const csv = (file: string, sheets: Sheet[]) => saveCsv({ filename: file, ...flat(sheets) });
/** The print preview, from which "Save as PDF" makes the file. */
const pdf = (file: string, sheets: Sheet[]) => { const t = flat(sheets); armPrint(); downloadCsv(file, t.header, t.rows); };

const useReport = (days: string) => useLoad(() => schoolFetch<Report>(`/gate/reports?days=${days}`), [days]);

function Visitors() {
  const { data: x, error, loading } = useReport("7");
  const top = Math.max(2, ...(x?.per.map((p) => p.visits) ?? []));
  const max = top % 2 ? top + 1 : top;
  const most = Math.max(1, ...(x?.purposes.map((p) => p.visits) ?? []));
  const weekday = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short" });
  const file = "gate-visitors-last-7-days";
  return (
    <div data-report>
      <Head title="Visitors" subtitle="Visitors over the last week, why they came and how long they stayed."
        action={<span className="flex gap-2"><button type="button" className={whiteBtn} disabled={!x} onClick={() => x && pdf(file, [...summarySheets(x), ...registerSheets(x)])}>Download PDF</button><button type="button" className={redBtn} disabled={!x} onClick={() => x && excel(file, [...summarySheets(x), ...registerSheets(x)])}>Download Excel</button></span>} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Visitors (7 days)" value={x.total} sub="Including today" />
            <Tile tone="amber" label="Average visit" value={x.average_min ? `${x.average_min} min` : "—"} sub="Check-in to check-out" />
            <Tile label="Student gate passes" value={x.student_today} sub="Today" />
            <Tile label="Staff gate passes" value={x.staff_today} sub="Today" />
          </Tiles>
          <Panel title="Visitors a day" sub="Last 7 days">
            <div className="px-5 pb-3 pt-5">
              <div className="grid grid-cols-[2.5rem_1fr] gap-2">
                <div className="flex h-56 flex-col justify-between text-right text-[12px] text-slate-500"><span className="-translate-y-2">{max}</span><span>{max / 2}</span><span className="translate-y-2">0</span></div>
                <div>
                  <div className="relative h-56">
                    {[0, 50, 100].map((t) => <span key={t} aria-hidden="true" className="absolute inset-x-0 border-t border-slate-200" style={{ top: `${t}%` }} />)}
                    <ul className="absolute inset-0 flex items-end gap-4 px-3">{x.per.map((p, i) => <li key={p.date} className="flex h-full flex-1 items-end" title={`${day(p.date)}: ${p.visits}`} aria-label={`${day(p.date)}: ${p.visits} visitors`}><span className={`block w-full rounded-t-md ${i === x.per.length - 1 ? "bg-[#c0e4f3]" : "bg-[#81c8e6]"}`} style={{ height: `${(p.visits / max) * 100}%` }} /></li>)}</ul>
                  </div>
                  <ul aria-hidden="true" className="flex gap-4 px-3 pt-2">{x.per.map((p) => <li key={p.date} className="flex-1 text-center text-[12px] text-slate-600">{weekday(p.date)}</li>)}</ul>
                </div>
              </div>
              <p className="mt-3 text-[11.5px] text-slate-500">Today is up to {x.time}.</p>
            </div>
          </Panel>
          <Panel title="Why they came">
            {x.purposes.length ? <ul className="space-y-2.5 px-4 py-4">{x.purposes.map((p) => (
              <li key={p.purpose} className="grid grid-cols-[10rem_1fr_5rem] items-center gap-3 text-[12.5px]">
                <span className="truncate text-slate-900">{p.purpose}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-[#e8f4fb]"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${(p.visits / most) * 100}%` }} /></span>
                <span className="text-right tabular-nums text-slate-900">{p.visits} visit{p.visits === 1 ? "" : "s"}</span>
              </li>
            ))}</ul> : <p className="px-4 py-8 text-center text-sm text-slate-400">No visitors in the last 7 days.</p>}
          </Panel>
        </div>
      )}
    </div>
  );
}

function Downloads() {
  const [days, setDays] = useState("7");
  const { data: x, error, loading } = useReport(days);
  const cards: { title: string; text: string; file: string; sheets: (x: Report) => Sheet[] }[] = [
    { title: "Visitor register", text: "Every visit with purpose, remarks, who they met and time in and out", file: "visitor-register", sheets: registerSheets },
    { title: "Gate passes", text: "Student, staff and material passes, one sheet each", file: "gate-passes", sheets: passSheets },
    { title: "Movement", text: "Late arrivals, staff in and out, and the gate log", file: "gate-movement", sheets: movementSheets },
    { title: "Gate summary", text: "Key figures, visitors a day and why they came", file: "gate-summary", sheets: summarySheets },
  ];
  return (
    <div>
      <Head title="Downloads" subtitle="Download any report as Excel, CSV or PDF. Every list in the portal can also be downloaded with its Export button." />
      <ErrorBanner message={error} />
      <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
        <label className="inline-flex items-center gap-3 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] px-3 py-1 text-[13px] text-[#026f9b]">Visitor register
          <select className="bg-transparent font-semibold text-slate-900 outline-none" value={days} onChange={(e) => setDays(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>
        </label>
      </div>
      <Loading on={loading} />
      {x && !loading && (
        <div className="grid items-stretch gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          {cards.map((c) => { const sheets = c.sheets(x); const n = sheets.reduce((t, s) => t + s.rows.length, 0); const file = `${c.file}-last-${x.days}-days`; return (
            <Panel key={c.title} title={c.title} sub={`${n} row${n === 1 ? "" : "s"}`}>
              <div className="px-4 py-3">
                <p className="mb-3 min-h-[2.5rem] text-[12.5px] text-slate-600">{c.text}</p>
                <div className="flex gap-2"><button type="button" className={solid} onClick={() => excel(file, sheets)}>Excel</button><button type="button" className={pill} onClick={() => csv(file, sheets)}>CSV</button><button type="button" className={pill} onClick={() => pdf(file, sheets)}>PDF</button></div>
              </div>
            </Panel>
          ); })}
        </div>
      )}
    </div>
  );
}

export const ReportPage = ({ tab }: { tab: "visitors" | "downloads" }) => (tab === "visitors" ? <Visitors /> : <Downloads />);
