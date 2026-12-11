"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { Tiles } from "@/components/admin/dash-ui";
import { ErrorBanner, Modal, btnGhost, btnPrimary, inputCls, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { usePoll } from "@/lib/use-poll";
import { ListPanel, has } from "../../school/s/fo-pages";
import { inr } from "../../school/s/fee-pages";
import { Head } from "../../teacher/t/head";

interface Due { id: string; code: string; child: string; class_sought: string; parent_name: string; mobile: string | null; admission_no: string | null; status: string; admission_fee: number; caution: number; total: number }
interface Paid { id: string; admission_fee: number; caution: number; mode: string; paid_on: string; app: { code: string; child: string; class_sought: string } | null }
const MODES = ["UPI", "Card", "Cash", "Cheque", "Net banking"];
const pill = "rounded-full bg-[#026f9b] px-3 py-1 text-xs font-semibold text-white hover:bg-[#014a67] disabled:opacity-50";
const dmy = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Admission fees of approved applicants. The accounts office can always collect them. */
export function AdmissionFees() {
  const r = useLoad(() => schoolFetch<{ due: Due[]; payments: Paid[]; desk_collects: boolean }>("/accounts/admission-fees"), []);
  usePoll(r.reload, 20000);
  const act = useAction(r.reload);
  const [search, setSearch] = useState("");
  const [paidSearch, setPaidSearch] = useState("");
  const [pay, setPay] = useState<Due | null>(null);
  const [mode, setMode] = useState(MODES[0]);
  const due = (r.data?.due ?? []).filter((x) => has(x, search));
  const paid = (r.data?.payments ?? []).filter((x) => has(x, paidSearch));
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (pay && (await act.run(() => schoolFetch("/accounts/admission-fees", json("POST", { application_id: pay.id, mode }))))) setPay(null);
  };
  return (
    <div className="space-y-5" data-report>
      <Head title="Admission Fees" subtitle="Admission fee and caution deposit of approved applicants." />
      <ErrorBanner message={r.error || act.error} />
      <Tiles items={[{ label: "Waiting to pay", value: r.data?.due.length ?? 0, sub: "Approved applicants" }, { label: "Paid", value: r.data?.payments.length ?? 0, sub: "Receipts" }]} />
      <ListPanel title="Fee to collect" noun="applicants" search={search} onSearch={setSearch} exportName="admission-fees-due" head={["Application", "Child name", "Class", "Parent", "Mobile", "Amount"]}
        exportRows={due.map((x) => [x.code, x.child, x.class_sought, x.parent_name, x.mobile, x.total])}
        tableHead={["Application no.", "Child name", "Class", "Parent", "Admission no.", "Amount", ""]} empty={r.loading ? "Loading…" : "Nobody is waiting to pay."}
        rows={due.map((x) => [x.code, <b key="c" className="font-semibold text-slate-900">{x.child}</b>, x.class_sought, x.parent_name, x.admission_no ?? "—", inr(x.total),
          <button key="p" type="button" className={pill} onClick={() => { setMode(MODES[0]); setPay(x); }}>Collect fee</button>])} />
      <ListPanel title="Collected" noun="payments" search={paidSearch} onSearch={setPaidSearch} exportName="admission-fees-paid" head={["Application", "Child name", "Class", "Admission fee", "Caution", "Mode", "Paid on"]}
        exportRows={paid.map((x) => [x.app?.code, x.app?.child, x.app?.class_sought, x.admission_fee, x.caution, x.mode, dmy(x.paid_on)])}
        tableHead={["Application no.", "Child name", "Class", "Amount", "Mode", "Paid on"]} empty={r.loading ? "Loading…" : "No admission fee collected yet."}
        rows={paid.map((x) => [x.app?.code ?? "—", <b key="c" className="font-semibold text-slate-900">{x.app?.child}</b>, x.app?.class_sought ?? "—", inr(Number(x.admission_fee) + Number(x.caution)), x.mode, dmy(x.paid_on)])} />
      <Modal open={!!pay} title={pay ? `Collect fee · ${pay.child}` : ""} onClose={() => setPay(null)}>
        {pay && (
          <form onSubmit={save} className="space-y-3">
            <p className="text-[13px] text-slate-700">Admission fee {inr(pay.admission_fee)} and caution deposit {inr(pay.caution)}. Total <b>{inr(pay.total)}</b>.</p>
            <label className="block text-[12.5px] font-medium text-slate-900">Mode<SearchSelect className={`${inputCls} mt-1`} value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</SearchSelect></label>
            <ErrorBanner message={act.error} />
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={btnGhost} onClick={() => setPay(null)}>Cancel</button><button type="submit" className={btnPrimary} disabled={act.busy}>Save</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
