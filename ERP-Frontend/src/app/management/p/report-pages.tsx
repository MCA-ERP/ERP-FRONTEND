"use client";

import { Panel } from "@/components/admin/dash";
import { armPrint, downloadCsv, saveCsv, saveExcel, type Report } from "@/components/admin/csv";
import { blueBtn, dmy, Page, pillBtn } from "./ui";

interface Sheet { key: string; title: string; note: string; head: string[]; rows: (string | number)[][] }
interface Reports { prepared: string; reports: Sheet[]; brief: { title: string; text: string }[] }

const file = (s: Sheet): Report => ({ filename: s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"), header: s.head, rows: s.rows });
/** The printable preview, from which the browser saves a PDF. */
const pdf = (s: Sheet) => { const r = file(s); armPrint(); downloadCsv(r.filename, r.header, r.rows); };

// ═════════════ consolidated reports ═════════════
export function ReportsPage() {
  return (
    <Page<Reports> path="/management/reports">
      {(d) => (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))" }}>
          {d.reports.map((s) => (
            <section key={s.key} className="min-w-0 rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-baseline gap-2 border-b border-slate-100 px-4 py-3.5">
                <h2 className="text-[14.5px] font-semibold text-slate-900">{s.title}</h2>
                <span className="whitespace-nowrap text-xs text-slate-500">{s.rows.length} row{s.rows.length === 1 ? "" : "s"}</span>
              </div>
              <div className="p-4">
                <p className="min-h-[2.75rem] text-[13px] text-slate-600">{s.note}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={blueBtn} disabled={!s.rows.length} onClick={() => saveExcel(file(s))}>Excel</button>
                  <button type="button" className={pillBtn} disabled={!s.rows.length} onClick={() => saveCsv(file(s))}>CSV</button>
                  <button type="button" className={pillBtn} disabled={!s.rows.length} onClick={() => pdf(s)}>PDF</button>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}

// ═════════════ the committee brief ═════════════
export function BriefPage() {
  return (
    <Page<Reports> path="/management/reports">
      {(d) => {
        const branches = d.reports.find((s) => s.key === "comparison");
        return (
          <>
            <Panel title="Management committee brief" sub={`Prepared ${dmy(d.prepared)}`}>
              <div className="space-y-2.5 p-4 text-[13px] text-slate-900">
                {d.brief.map((b) => <p key={b.title}><strong>{b.title}.</strong> {b.text}</p>)}
              </div>
            </Panel>
            {branches && <button type="button" className={`${blueBtn} mt-5 !px-4 !py-2.5 print:hidden`} onClick={() => pdf(branches)}>Download the branch report (PDF)</button>}
          </>
        );
      }}
    </Page>
  );
}
