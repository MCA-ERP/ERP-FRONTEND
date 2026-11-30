"use client";

import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { armPrint, downloadCsv, saveCsv, saveExcel, type Report } from "@/components/admin/csv";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { num, pill, solid } from "./ui";

const CARDS: { key: string; title: string; about: string }[] = [
  { key: "infirmary-register", title: "Infirmary register", about: "Every sick-room visit with treatment and outcome" },
  { key: "allergies-and-conditions", title: "Allergies and conditions", about: "Alert list for teachers, canteen, transport and trips" },
  { key: "vaccinations", title: "Vaccinations", about: "Every student's vaccination status" },
  { key: "incidents", title: "Incidents", about: "Incident reports with first aid and follow-up" },
  { key: "counselling-summary", title: "Counselling summary", about: "Counts by topic and referral source · no names or notes" },
];
type Kind = "excel" | "csv" | "pdf";
interface Sheet { filename: string; header: string[]; rows: (string | number)[][] }

/** Each report is read only when it is downloaded, and that read is recorded. */
export function Downloads() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ counts: Record<string, number> }>("/health-desk/reports"), []);
  const [busy, setBusy] = useState(""); const [failed, setFailed] = useState("");
  const get = async (key: string, kind: Kind) => {
    setBusy(key); setFailed("");
    try {
      const sheet = await schoolFetch<Sheet>(`/health-desk/reports/${key}`);
      const report: Report = { filename: sheet.filename, header: sheet.header, rows: sheet.rows };
      // PDF opens the preview, from which it is printed or saved
      if (kind === "pdf") { armPrint(); downloadCsv(report.filename, report.header, report.rows); }
      else (kind === "excel" ? saveExcel : saveCsv)(report);
    } catch (e) { setFailed(e instanceof Error ? e.message : "Could not download the report."); } finally { setBusy(""); }
  };
  return (
    <div>
      <Head title="Reports & Downloads" subtitle="Every report as Excel, CSV or PDF. The counselling summary never includes names or notes." />
      <ErrorBanner message={error || failed} />
      <Loading on={loading && !x} />
      {x && <div className="grid items-start gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(265px, 1fr))" }}>{CARDS.map((c) => (
        <Panel key={c.key} title={c.title} sub={`${num(x.counts[c.key] ?? 0)} rows`}>
          <div className="px-4 py-3">
            <p className="min-h-9 text-[12px] text-slate-600">{c.about}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className={solid} disabled={busy === c.key} onClick={() => void get(c.key, "excel")}>Excel</button>
              <button type="button" className={pill} disabled={busy === c.key} onClick={() => void get(c.key, "csv")}>CSV</button>
              <button type="button" className={pill} disabled={busy === c.key} onClick={() => void get(c.key, "pdf")}>PDF</button>
            </div>
          </div>
        </Panel>
      ))}</div>}
    </div>
  );
}
