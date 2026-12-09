"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { json } from "@/lib/admin-api";
import { SimpleTable } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { printHtml } from "../../school/s/fo-pages";
import { useLibrary } from "../context";
import { Buttons, L, useDesk } from "./desk";
import { OtherReason, isOther, withReason } from "@/components/admin/other-reason";
import { Done, Field, Status, StepStrip, Table, Tile, Tiles, card, day, inr, input, name, num, pill, primary, solid, useFind } from "./ui";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
interface Fine { id: string; code: string; member: string; group: string; card: string; kind: string; book: string; acc_no: string; reason: string; amount: number; fined_on: string; status: string; mode?: string | null; settled_on?: string | null; waive_reason?: string | null }
interface Settled extends Fine { receipt_no: string; received_by: { name: string; role: string } | null }
interface FinePage { date: string; due_total: number; due_members: number; collected_month: number; building: number; rate_student: number; rate_staff: number; due: Fine[]; settled: Settled[]; me: { name: string; role: string } | null }
const useFines = () => useLoad(() => schoolFetch<FinePage>(`${L}/fines`), []);
const who = (f: Fine) => name(f.member, [f.group, f.card].filter(Boolean).join(" · "));
/** "Late return · Wings of Fire (Acc. 10001) · 2 days" */
export const particulars = (f: { reason: string; book: string; acc_no: string }) => {
  const [what, ...rest] = f.reason.split(" · ");
  return [what, f.acc_no ? `${f.book} (Acc. ${f.acc_no})` : "", ...rest].filter(Boolean).join(" · ");
};

function receiptHtml(school: string, f: Settled) {
  const row = (k: string, v: string) => `<tr><td class="k">${k}</td><td>${esc(v)}</td></tr>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(f.receipt_no)}</title><style>body{font:13px Arial;padding:24px}.r{max-width:420px;margin:auto}h2{text-align:center;margin:0}.s{text-align:center;color:#666;font-size:12px;border-bottom:2px solid #0294ce;padding:4px 0 10px}table{width:100%;border-collapse:collapse;margin-top:12px}td,th{padding:5px 4px;text-align:left}.k{color:#666;width:110px}.p th,.p td{border-bottom:1px solid #ddd}.p td:last-child,.p th:last-child{text-align:right}.f{display:flex;justify-content:space-between;margin-top:40px;border-top:1px dashed #bbb;padding-top:8px;font-size:11px;color:#555}</style></head><body><div class="r"><h2>${esc(school)}</h2><div class="s">Library fine receipt · ${esc(f.receipt_no)}</div><table>${row("Member", [f.member, f.group, f.card].filter(Boolean).join(" · "))}${row("Date", day(f.settled_on ?? f.fined_on))}${row("Paid by", f.mode ?? "Cash")}</table><table class="p"><tr><th>Particulars</th><th>Amount</th></tr><tr><td>${esc(particulars(f))}</td><td>${inr(f.amount)}</td></tr><tr><td><b>Total</b></td><td><b>${inr(f.amount)}</b></td></tr></table><div class="f"><span>Member / parent</span><span>Received by ${f.received_by ? `<b>${esc(f.received_by.name)}</b>, ${esc(f.received_by.role)}` : "the library"}</span></div></div></body></html>`;
}
function Receipt({ f, school, close }: { f: Settled; school: string; close: () => void }) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 p-4">
        <p className="text-center text-[15px] font-semibold text-slate-900">{school}</p>
        <p className="border-b-2 border-[#0294CE] pb-2 text-center text-[11.5px] text-slate-500">Library fine receipt · {f.receipt_no}</p>
        <dl className="mt-2"><Row k="Member" v={[f.member, f.group, f.card].filter(Boolean).join(" · ")} /><Row k="Date" v={day(f.settled_on ?? f.fined_on)} /><Row k="Paid by" v={f.mode ?? "Cash"} /></dl>
        <div className="mt-3"><SimpleTable head={[{ h: "Particulars" }, { h: "Amount", right: true }]} rows={[[<span key="p" className="whitespace-normal">{particulars(f)}</span>, inr(f.amount)], [<b key="t">Total</b>, <b key="a">{inr(f.amount)}</b>]]} /></div>
        <div className="mt-6 flex justify-between gap-3 border-t border-dashed border-slate-300 pt-2 text-[11.5px] text-slate-500"><span>Member / parent</span><span>Received by {f.received_by ? <><b className="text-slate-900">{f.received_by.name}</b>, {f.received_by.role}</> : "the library"}</span></div>
      </div>
      <Buttons><button type="button" className={pill} onClick={close}>Close</button><button type="button" className={solid} onClick={() => printHtml(receiptHtml(school, f))}>Print receipt</button></Buttons>
    </div>
  );
}

const WAIVE = ["Book returned during illness", "School holiday / closure", "First late return", "Approved by Principal", "Other"];
export function FinesDue() {
  const find = useFind(); const { school } = useLibrary();
  const { data: x, error, loading, reload } = useFines();
  const desk = useDesk(reload);
  const [take, setTake] = useState<Fine | null>(null); const [waive, setWaive] = useState<Fine | null>(null);
  const [mode, setMode] = useState("Cash"); const [reason, setReason] = useState(WAIVE[0]!); const [why, setWhy] = useState("");
  const collect = (e: FormEvent) => {
    e.preventDefault(); const f = take!;
    void desk.say(async () => {
      await schoolFetch(`${L}/fines/${f.id}`, json("PATCH", { status: "Paid", mode }));
      const after = await schoolFetch<FinePage>(`${L}/fines`);
      const paid = after.settled.find((s) => s.id === f.id);
      if (paid) printHtml(receiptHtml(school.name, paid));
      return `${inr(f.amount)} collected from ${f.member}.`;
    }).then((ok) => ok && setTake(null));
  };
  const give = (e: FormEvent) => { e.preventDefault(); const f = waive!; void desk.say(async () => { await schoolFetch(`${L}/fines/${f.id}`, json("PATCH", { status: "Waived", reason: withReason(reason, why) })); return `${f.code} waived: ${withReason(reason, why)}.`; }).then((ok) => ok && setWaive(null)); };
  const month = x ? new Date(`${x.date}T00:00:00`).toLocaleDateString("en-IN", { month: "long" }) : "";
  return (
    <div data-report>
      <Head title="Fines Due" subtitle="Fines waiting to be paid. Collect at the desk or waive with a reason." />
      <StepStrip active="fines" />
      <Done text={desk.done} />
      <ErrorBanner message={error || (take || waive ? "" : desk.error)} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile tone="amber" label="Fines due" value={inr(x.due_total)} sub={`${num(x.due_members)} member${x.due_members === 1 ? "" : "s"}`} />
            <Tile tone="green" label="Collected this month" value={inr(x.collected_month)} sub={month} />
            <Tile label="Building up" value={inr(x.building)} sub="On overdue books not yet returned" />
            <Tile label="Rate" value={`${inr(x.rate_student)} / ${inr(x.rate_staff)}`} sub="A day · students / staff" />
          </Tiles>
          <Table initialSearch={find} title="Fines due" noun="fines" exportName="library-fines-due" empty="No fines are waiting." head={["Fine", "Member", "Book", "Reason", "Amount", "Since", ""]}
            rows={x.due.map((f) => ({ key: f.id, find: `${f.code} ${f.member} ${f.group} ${f.card} ${f.book} ${f.reason}`, out: [f.code, f.member, f.book, f.reason, f.amount, day(f.fined_on)], cells: [f.code, who(f), f.book, f.reason, inr(f.amount), day(f.fined_on), <span key="a" className="flex gap-1.5"><button type="button" className={solid} disabled={desk.busy} onClick={() => { setMode("Cash"); setTake(f); }}>Collect</button><button type="button" className={pill} disabled={desk.busy} onClick={() => { setReason(WAIVE[0]!); setWaive(f); }}>Waive</button></span>] }))} />
        </div>
      )}
      <Modal open={!!take} title={take ? `Collect fine · ${take.member}` : ""} onClose={() => setTake(null)}>{take && <form onSubmit={collect} className="space-y-3">
        <ErrorBanner message={desk.error} />
        <SimpleTable head={[{ h: "Fine" }, { h: "Amount" }]} rows={[[`${take.code} · ${take.reason.split(" · ")[0]}`, inr(take.amount)], [<b key="t">Total</b>, inr(take.amount)]]} />
        <Field label="Paid by"><select className={input} value={mode} onChange={(e) => setMode(e.target.value)}>{["Cash", "UPI", "Card", "Cheque", "Bank"].map((m) => <option key={m}>{m}</option>)}</select></Field>
        <div className="flex justify-end"><button type="submit" className={primary} disabled={desk.busy}>Record {inr(take.amount)} and print receipt</button></div>
        <Buttons><button type="button" className={pill} onClick={() => setTake(null)}>Close</button></Buttons>
      </form>}</Modal>
      <Modal open={!!waive} title={waive ? `Waive fine ${waive.code}` : ""} onClose={() => setWaive(null)}>{waive && <form onSubmit={give} className="space-y-3">
        <ErrorBanner message={desk.error} />
        <Field label="Reason"><select className={input} value={reason} onChange={(e) => setReason(e.target.value)}>{WAIVE.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <OtherReason show={isOther(reason)} value={why} onChange={setWhy} />
        <div className="flex justify-end"><button type="submit" className={primary} disabled={desk.busy}>Waive fine</button></div>
        <Buttons><button type="button" className={pill} onClick={() => setWaive(null)}>Close</button></Buttons>
      </form>}</Modal>
    </div>
  );
}

export function FinesSettled() {
  const find = useFind(); const { school } = useLibrary();
  const { data: x, error, loading } = useFines();
  const [view, setView] = useState<Settled | null>(null);
  return (
    <div data-report>
      <Head title="Collected & Waived" subtitle="Fines collected or waived. Each payment has a receipt you can print." />
      <StepStrip active="fines" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table initialSearch={find} title="Collected and waived" noun="fines" exportName="library-fines-settled" empty="No fines have been collected or waived yet." head={["Receipt", "Date", "Member", "Reason", "Amount", "Status", ""]} filter={{ all: "All", options: ["Paid", "Waived"] }}
        rows={x.settled.map((f) => ({ key: f.id, group: f.status, find: `${f.receipt_no} ${f.code} ${f.member} ${f.group} ${f.reason} ${f.status}`, out: [f.status === "Paid" ? f.receipt_no : f.code, day(f.settled_on ?? f.fined_on), f.member, f.reason, f.amount, `${f.status} ${f.mode ?? f.waive_reason ?? ""}`.trim()], cells: [f.status === "Paid" ? f.receipt_no : f.code, day(f.settled_on ?? f.fined_on), who(f), f.reason, inr(f.amount), <span key="s"><Status s={f.status} /> <span className="text-[12px] text-slate-500">{f.mode ?? f.waive_reason ?? ""}</span></span>, f.status === "Paid" ? <button key="r" type="button" className={pill} onClick={() => setView(f)}>Receipt</button> : null] }))} />}
      <Modal open={!!view} title={view ? `Receipt ${view.receipt_no}` : ""} onClose={() => setView(null)}>{view && <Receipt f={view} school={school.name} close={() => setView(null)} />}</Modal>
    </div>
  );
}

// ═════════════ rules ═════════════
interface Rules { late_student: number; late_staff: number; days_student: number; days_staff: number; lim_student: number; lim_staff: number; split_limit: number | null; fine_limit: number | null; table: { rule: string; applies: string }[] }
const FIELDS: [keyof Rules & ("late_student" | "late_staff" | "days_student" | "days_staff" | "lim_student" | "lim_staff" | "fine_limit"), string, number, number][] = [
  ["late_student", "Student fine per day (₹)", 0, 1000], ["late_staff", "Staff fine per day (₹)", 0, 1000], ["days_student", "Student loan period (days)", 1, 365], ["days_staff", "Staff loan period (days)", 1, 365],
  ["lim_student", "Books a student can hold", 0, 50], ["lim_staff", "Books staff can hold", 0, 50], ["fine_limit", "Stop issuing when unpaid fines exceed (₹)", 0, 100000],
];
export function FineRules() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Rules>(`${L}/rules`), []);
  const desk = useDesk(reload);
  const [d, setD] = useState<Record<string, string>>({});
  const value = (k: (typeof FIELDS)[number][0]) => d[k] ?? (x?.[k] === null || x?.[k] === undefined ? "" : String(x[k]));
  const save = (e: FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(FIELDS.map(([k]) => [k, k === "fine_limit" && value(k) === "" ? null : Number(value(k))]));
    void desk.say(async () => { await schoolFetch(`${L}/rules`, json("PUT", body)); return "Rules saved. They apply from the next transaction."; }).then((ok) => ok && setD({}));
  };
  return (
    <div>
      <Head title="Fine Rules" subtitle="Borrowing limits and fine rules. Changes apply from the next transaction." />
      <StepStrip active="fines" />
      <Done text={desk.done} />
      <Loading on={loading && !x} />
      <ErrorBanner message={error || desk.error} />
      {x && (
        <form onSubmit={save} className={card}>
          <div className="border-b border-slate-100 px-5 py-3.5"><h2 className="text-base text-slate-900">Borrowing and fines</h2></div>
          <div className="space-y-4 p-5">
            <div className="grid items-end gap-3.5 sm:grid-cols-2 lg:grid-cols-5">{FIELDS.map(([k, label, min, max]) => <Field key={k} label={label}><input type="number" min={min} max={max} required={k !== "fine_limit"} className={input} value={value(k)} onChange={(e) => setD({ ...d, [k]: e.target.value })} /></Field>)}</div>
            {(x.split_limit !== null || x.fine_limit === null) && <p className="text-[11.5px] text-slate-500">{x.split_limit !== null ? `Classes 5 and below can hold ${x.split_limit} for now; a new number for students applies to every class. ` : ""}{x.fine_limit === null ? "Unpaid fines do not stop new issues while the last box is empty." : ""}</p>}
            <SimpleTable head={[{ h: "Rule" }, { h: "Applies" }]} rows={x.table.map((r) => [r.rule, <span key="a" className="whitespace-normal">{r.applies}</span>])} />
          </div>
          <div className="flex justify-end border-t border-slate-100 px-5 py-3.5"><button type="submit" className={primary} disabled={desk.busy}>Save rules</button></div>
        </form>
      )}
    </div>
  );
}
