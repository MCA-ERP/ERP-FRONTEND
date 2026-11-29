"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { json } from "@/lib/admin-api";
import { API_BASE, getAuthHeaders } from "@/lib/api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { armPrint, downloadCsv } from "@/components/admin/csv";
import { ErrorBanner, inputCls } from "@/components/admin/ui";
import { Head, redBtn } from "../../teacher/t/head";
import { useParent } from "../context";
import { sectionHref } from "./menu-config";
import { checkout, type Order } from "./pay";
import { ChildBar, DataTable, Empty, Lbl, Loaded, Note, Select, Status, Tiles, bluePill, bold, dmy, inr, pill, row, useChildPath, useGet } from "./kit";
import { SearchSelect } from "@/components/ui/search-select";

interface Due { student_id: string; child: string; class_label: string; term: number; name: string; due_date: string; amount: number; late: number; status: string; payable: boolean }
interface Paid { id: string; student_id: string; child: string; class_label: string; term: string; receipt_no: string; total: number; paid_on: string; mode: string }
interface All { online: boolean; mobile: string; dues: Due[]; payments: Paid[] }
const useAll = () => useGet<All>("/parent/fees/all");
const goTab = (tab: string) => sectionHref("fees", "fee-status", tab);

// ═════════════ fee structure ═════════════
interface Structure { class_label: string; terms: string[]; rows: { head: string; terms: number[]; year: number }[]; totals: number[]; year: number; late: { per_day: number; grace: number; max: number } | null; due_dates: string[] }
export function FeeStructure() {
  const r = useGet<Structure>(useChildPath("/parent/fees/structure"));
  const d = r.data;
  const money = (n: number) => (n === 0 ? "—" : n < 0 ? `– ${inr(-n)}` : inr(n));
  return (
    <>
      <Head title="Fee Structure" subtitle={d ? `Fee structure for ${d.class_label}.${d.due_dates.length ? ` Term fees are due on ${d.due_dates.map((x) => dmy(x)).join(", ")}.` : ""}` : "This year's fee, head by head."} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(s) => (!s.rows.length ? <Empty>No fee plan has been set for this child yet.</Empty> : (
          <>
            <DataTable title={`Fee structure · ${s.class_label}`} sub={`${s.rows.length} fee heads`} name="fee-structure" head={[{ h: "Fee head" }, ...s.terms.map((t) => ({ h: t })), { h: "Year" }]}
              rows={[...s.rows.map((x) => row([x.head, ...x.terms, x.year], [bold(x.head), ...x.terms.map(money), money(x.year)])), row(["Total", ...s.totals, s.year], [bold("Total"), ...s.totals.map((n) => bold(inr(n))), bold(inr(s.year))])]} />
            {s.late && <Note>A late fee of {inr(s.late.per_day)} a day applies {s.late.grace} days after the due date, up to {inr(s.late.max)}.</Note>}
          </>
        ))}</Loaded>
      </div>
    </>
  );
}

// ═════════════ paid, pending and receipts ═════════════
interface Receipt { receipt_no: string; school: string; student: string; class_label: string; registration_no: string; paid_on: string; mode: string; total: number; concession: number; lines: { label: string; amount: number }[] }
const receiptRows = (x: Receipt, parent: string): [string, string][] => [["School", x.school], ["Receipt", x.receipt_no], ["Date", dmy(x.paid_on)], ["Student", `${x.student} · ${x.class_label}`], ["Admission no.", x.registration_no], ["Paid by", `${parent} · ${x.mode}`], ...x.lines.map((l) => [l.label, inr(l.amount)] as [string, string]), ...(x.concession ? [["Concession", `– ${inr(x.concession)}`] as [string, string]] : []), ["Total paid", inr(x.total)]];
const printReceipt = (x: Receipt, parent: string) => { armPrint(); downloadCsv(`receipt-${x.receipt_no}`, ["Item", "Details"], receiptRows(x, parent)); };

export function PaidFees() {
  const { me } = useParent();
  const r = useAll();
  const act = useAction(() => undefined);
  return (
    <>
      <Head title="Paid Fees" subtitle="Every fee payment made this year." />
      <div className="space-y-4">
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => (
          <>
            <Tiles items={[{ label: "Paid this year", value: inr(d.payments.reduce((n, p) => n + p.total, 0)), sub: `${d.payments.length} payments`, tone: "green" }]} />
            <DataTable title="Paid fees" sub={`${d.payments.length} payments`} name="paid-fees" search head={[{ h: "Date" }, { h: "Child" }, { h: "Term" }, { h: "Amount" }, { h: "Mode" }, { h: "Receipt" }]} empty="No payment yet."
              rows={d.payments.map((p) => row([p.paid_on, `${p.child} · ${p.class_label}`, p.term, p.total, p.mode, p.receipt_no], [bold(dmy(p.paid_on)), `${p.child} · ${p.class_label}`, p.term, inr(p.total), p.mode, p.receipt_no],
                <button type="button" className={pill} disabled={act.busy} onClick={() => void act.run(async () => printReceipt(await schoolFetch<Receipt>(`/parent/fees/receipts/${p.id}`), me.parent.name))}>Receipt</button>))} />
          </>
        )}</Loaded>
      </div>
    </>
  );
}

const soon = (iso: string) => Date.parse(iso) - Date.now() <= 30 * 86400000;
export function PendingFees() {
  const r = useAll();
  const router = useRouter();
  return (
    <>
      <Head title="Pending Fees" subtitle="Fees still to pay for your children." action={r.data?.dues.length ? <button type="button" className={redBtn} onClick={() => router.push(goTab("pay"))}>Pay online</button> : undefined} />
      <div className="space-y-4">
        <Loaded r={r}>{(d) => {
          const now = d.dues.filter((x) => x.status === "Overdue" || soon(x.due_date));
          const sum = (l: Due[]) => l.reduce((n, x) => n + x.amount, 0);
          return (
            <>
              <Tiles items={[{ label: "To pay now", value: inr(sum(now)), sub: "Overdue or due within 30 days", tone: "amber" }, { label: "Later this year", value: inr(sum(d.dues) - sum(now)), sub: "Not due yet", tone: "amber" }]} />
              <DataTable title="Pending fees" sub={`${d.dues.length} dues`} name="pending-fees" search head={[{ h: "Child" }, { h: "Term" }, { h: "Due date" }, { h: "Amount" }, { h: "Late fee" }, { h: "Status" }]} empty="Nothing is pending."
                rows={d.dues.map((x) => row([`${x.child} ${x.class_label}`, x.name, x.due_date, x.amount, x.late, x.status], [<span key="c"><b className="text-slate-900">{x.child}</b> <span className="text-slate-500">{x.class_label}</span></span>, x.name, dmy(x.due_date), inr(x.amount), x.late ? <span key="l" className="text-[#ac2c28]">{inr(x.late)}</span> : "—", <Status key="s" value={x.status} />],
                  x.payable ? <button type="button" className={bluePill} onClick={() => router.push(`${goTab("pay")}&due=${x.student_id}:${x.term}`)}>Pay</button> : undefined))} />
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

export function Receipts() {
  const { me } = useParent();
  const r = useAll();
  const [pick, setPick] = useState("");
  const list = r.data?.payments ?? [];
  const id = pick || list[0]?.id || "";
  const one = useGet<Receipt>(id ? `/parent/fees/receipts/${id}` : null);
  const x = one.data;
  return (
    <>
      <Head title="Download Receipts" subtitle="Download a receipt for any payment." action={x ? <button type="button" className={redBtn} onClick={() => printReceipt(x, me.parent.name)}>Download PDF</button> : undefined} />
      <div className="space-y-4">
        <ErrorBanner message={one.error} />
        <Loaded r={r}>{(d) => (!d.payments.length ? <Empty>No payment yet.</Empty> : (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5"><Select label="Receipt" value={id} onChange={setPick} options={d.payments.map((p) => [p.id, `${p.receipt_no} · ${p.child} · ${p.term} · ${inr(p.total)}`])} /></div>
            {x && (
              <Panel title="Receipt" sub={x.receipt_no}>
                <div className="p-4"><div className="mx-auto max-w-xl rounded-xl border border-slate-200 p-5">
                  <h3 className="text-center text-base font-bold text-slate-900">{x.school}</h3>
                  <p className="border-b border-[#0294CE] pb-3 text-center text-[11px] text-slate-500">Fee receipt · {x.receipt_no}</p>
                  <dl className="my-4 grid grid-cols-[8rem_1fr] gap-y-2 text-[12.5px]">{receiptRows(x, me.parent.name).slice(2, 6).map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="text-slate-900">{v}</dd></div>)}</dl>
                  <table className="w-full text-[12px]"><thead className="bg-[#f3f9fd] text-[10.5px] uppercase text-slate-500"><tr><th className="px-2 py-1.5 text-left font-medium">Fee head</th><th className="px-2 text-left font-medium">Amount</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">{x.lines.map((l) => <tr key={l.label}><td className="px-2 py-1.5">{l.label}</td><td className="px-2">{inr(l.amount)}</td></tr>)}{x.concession > 0 && <tr><td className="px-2 py-1.5">Concession</td><td className="px-2">– {inr(x.concession)}</td></tr>}<tr className="font-bold"><td className="px-2 py-1.5">Total paid</td><td className="px-2">{inr(x.total)}</td></tr></tbody></table>
                  <p className="mt-3 text-[11px] text-slate-500">This is a computer-generated receipt and needs no signature.</p>
                </div></div>
              </Panel>
            )}
          </>
        ))}</Loaded>
      </div>
    </>
  );
}

// ═════════════ online payment ═════════════
const WAYS = [["UPI", "UPI", "upi"], ["Card", "Debit or credit card", "card"], ["Bank", "Net banking", "netbanking"]] as const;
export function OnlinePayment() {
  const { school, user, refreshMe } = useParent();
  const r = useAll();
  const wanted = useSearchParams().get("due");
  const [picked, setPicked] = useState<string[] | null>(null);
  const [mode, setMode] = useState<(typeof WAYS)[number][0]>("UPI");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const dues = (r.data?.dues ?? []).filter((d) => d.payable);
  const key = (d: Due) => `${d.student_id}:${d.term}`;
  // to begin with: the fee the person came from, else whatever is overdue
  const on = picked ?? (wanted ? [wanted] : dues.filter((d) => d.status === "Overdue").map(key));
  const chosen = dues.filter((d) => on.includes(key(d)));
  const total = chosen.reduce((n, d) => n + d.amount, 0);
  // the browser names the child and term only: the server works out the amount and checks the gateway's answer
  const pay = async () => {
    setError(""); setDone(""); setBusy(true);
    try {
      const o = await schoolFetch<Order>("/parent/fees/orders", json("POST", { mode, items: chosen.map((d) => ({ student_id: d.student_id, term: d.term })) }));
      const v = await checkout<{ receipt_no: string }>(o, "/parent/fees/verify", school.name, `School fees · ${o.name}`, user.email, WAYS.find((w) => w[0] === mode)?.[2]);
      setDone(`Payment received. Receipt ${v.receipt_no}.`); setPicked([]); r.reload(); refreshMe();
    } catch (e) { setError(e instanceof Error ? e.message : "The payment could not be completed."); r.reload(); } finally { setBusy(false); }
  };
  return (
    <>
      <Head title="Online Payment" subtitle="Pay fees online by UPI, card or net banking. Your receipt is ready as soon as the payment goes through." />
      <div className="space-y-4">
        <ErrorBanner message={error} />
        {done && <Note tone="green">{done}</Note>}
        <Loaded r={r}>{(d) => (!dues.length ? <Empty>Nothing is due right now.</Empty> : (
          <>
            <Panel title="Choose what to pay" sub={`${dues.length} due`}>
              <div className="space-y-2 p-4">{dues.map((x) => <label key={key(x)} className="flex cursor-pointer flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
                <input type="checkbox" className="size-4 accent-[#0294CE]" checked={on.includes(key(x))} onChange={(e) => setPicked(e.target.checked ? [...on, key(x)] : on.filter((k) => k !== key(x)))} />
                <span className="mr-auto"><span className="block text-[13px] font-semibold text-slate-900">{x.child} · {x.name}</span><span className="block text-[11.5px] text-slate-500">Due {dmy(x.due_date)}{x.late ? ` · includes ${inr(x.late)} late fee` : ""}</span></span>
                <Status value={x.status} /><span className="text-[13px] text-slate-900">{inr(x.amount)}</span></label>)}
                <p className="flex justify-between px-1 pt-1 text-[14px] text-slate-900"><span>Total</span><span>{inr(total)}</span></p>
                <fieldset><legend className="mb-1.5 text-[12.5px] font-semibold text-slate-900">Pay with</legend><div className="flex flex-wrap gap-2.5">{WAYS.map(([v, label]) => <label key={v} className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-[13px] ${mode === v ? "border-[#026f9b] bg-[#f3f9fd]" : "border-slate-200"}`}><input type="radio" name="way" className="accent-[#0294CE]" checked={mode === v} onChange={() => setMode(v)} />{label}</label>)}</div></fieldset>
                <p className="text-[12px] text-slate-600">You choose your app, card or bank in the secure payment window.</p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 px-4 py-3">
                {!d.online && <span className="mr-auto text-[12.5px] text-slate-600">Online payment is not set up for this school yet. Please pay at the school&apos;s fee counter.</span>}
                <button type="button" className={bluePill} disabled={busy || !d.online || !total} onClick={() => void pay()}>{busy ? "Opening…" : `Pay ${inr(total)}`}</button>
              </div>
            </Panel>
            <Note>Payments go through the school&apos;s payment gateway.</Note>
          </>
        ))}</Loaded>
      </div>
    </>
  );
}

// ═════════════ school store ═════════════
interface Store { student: { id: string; first_name: string }; online: boolean; items: { id: string; name: string; category: string; price: number; in_stock: boolean; size: string }[]; orders: { id: string; code: string; date: string; amount: number; where: string; collect?: string; items: string }[] }
export function SchoolStore() {
  const { school, user, child } = useParent();
  const r = useGet<Store>(useChildPath("/parent/store"));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const buy = async (item: string) => {
    setError(""); setDone(""); setBusy(item);
    try {
      const o = await schoolFetch<Order>("/parent/store/order", json("POST", { student_id: child?.id, item_id: item }));
      await checkout(o, "/parent/store/verify", school.name, `School store · ${o.name}`, user.email);
      setDone("Payment received. Collect the item at the store counter."); r.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "The payment could not be completed."); } finally { setBusy(""); }
  };
  return (
    <>
      <Head title="School Store" subtitle="Order uniforms and book kits from the school store. Pay online and collect at the store counter." />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={error} />
        {done && <Note tone="green">{done}</Note>}
        <Loaded r={r}>{(d) => (
          <>
            {!d.online && d.items.length > 0 && <Note tone="amber">Online ordering is not set up for this school yet. Please buy at the store counter.</Note>}
            <DataTable title={`Store items for ${d.student.first_name}`} sub={`${d.items.length} items`} name="school-store" head={[{ h: "Item" }, { h: "Size" }, { h: "Price" }]} empty="The school store has no uniforms or books listed yet."
              rows={d.items.map((x) => row([x.name, x.size || "—", x.price], [bold(x.name), x.size || "—", inr(x.price)], x.in_stock ? <button type="button" className={bluePill} disabled={!d.online || !!busy} onClick={() => void buy(x.id)}>{busy === x.id ? "Opening…" : "Order and pay"}</button> : <Status value="Out of stock" />))} />
            <DataTable title="My store orders" sub={`${d.orders.length} orders`} name="store-orders" search head={[{ h: "Order" }, { h: "Date" }, { h: "Items" }, { h: "Amount" }, { h: "Bought" }]} empty="No order yet."
              rows={d.orders.map((o) => row([o.code, o.date, o.items, o.amount, o.where, o.collect ?? ""], [o.code, dmy(o.date), o.items, inr(o.amount), [o.where, o.collect].filter(Boolean).join(" · ")]))} />
          </>
        )}</Loaded>
      </div>
    </>
  );
}

// ═════════════ concessions ═════════════
const FALLBACK_TYPES = ["Sibling", "Merit", "Staff ward", "Financial aid", "Other"];
const FILES = ["application/pdf", "image/png", "image/jpeg"];
async function sendProof(id: string, file: File) {
  const base = (await getAuthHeaders()) as Record<string, string>;
  const res = await fetch(`${API_BASE}/parent/fees/concessions/${id}/document`, { method: "POST", headers: { Authorization: base.Authorization ?? "", "Content-Type": file.type, "x-file-name": encodeURIComponent(file.name) }, body: file });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Upload failed (${res.status}).`);
}
export function RequestConcession() {
  const { me, child } = useParent();
  const types = useGet<{ types: { name: string; amount: string; for_whom: string }[] }>("/parent/fees/concession-types");
  const names = types.data?.types.length ? types.data.types.map((t) => t.name) : FALLBACK_TYPES;
  const [f, setF] = useState({ student_id: "", type: "", percent: "10", reason: "" });
  const [file, setFile] = useState<File | null>(null);
  const [done, setDone] = useState("");
  const [round, setRound] = useState(0);
  const act = useAction(() => undefined);
  const field = `${inputCls} !py-1.5 text-[12.5px]`;
  const send = () => act.run(async () => {
    if (file && !FILES.includes(file.type)) throw new Error("Attach a PDF, JPG or PNG file.");
    if (file && file.size > 5 * 1024 * 1024) throw new Error("The file is larger than 5 MB.");
    const x = await schoolFetch<{ id: string; code: string }>("/parent/fees/concession-requests", json("POST", { student_id: f.student_id || child?.id, type: f.type || names[0], percent: Number(f.percent), reason: f.reason }));
    const proof = file ? await sendProof(x.id, file).then(() => "", (e: Error) => ` The document was not attached: ${e.message}`) : "";
    setF({ student_id: "", type: "", percent: "10", reason: "" }); setFile(null); setRound((n) => n + 1); setDone(`Request ${x.code} sent to the school.${proof}`);
  });
  return (
    <>
      <Head title="Request a Concession" subtitle="Ask for a fee concession online. The school reviews requests, and a decision applies from the next instalment." />
      <div className="space-y-4">
        <form onSubmit={(e) => { e.preventDefault(); setDone(""); void send(); }}>
          <Panel title="Request a concession">
            <ErrorBanner message={act.error} />
            <div className="grid gap-3.5 p-4 sm:grid-cols-3">
              <Lbl label="Child"><SearchSelect className={field} value={f.student_id || child?.id || ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{me.children.map((c) => <option key={c.id} value={c.id}>{[c.name, c.class_label].filter(Boolean).join(" · ")}</option>)}</SearchSelect></Lbl>
              <Lbl label="Type"><SearchSelect className={field} value={f.type || names[0]} onChange={(e) => setF({ ...f, type: e.target.value })}>{names.map((t) => <option key={t}>{t}</option>)}</SearchSelect></Lbl>
              <Lbl label="Concession asked for"><SearchSelect className={field} value={f.percent} onChange={(e) => setF({ ...f, percent: e.target.value })}>{[5, 10, 15, 20, 25, 50, 75, 100].map((p) => <option key={p} value={p}>{p}%</option>)}</SearchSelect></Lbl>
              <Lbl label="Why you're asking" className="sm:col-span-3"><textarea required minLength={3} maxLength={180} placeholder="A few lines are enough" className={`${field} min-h-20`} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Lbl>
              <Lbl label="Supporting document" className="sm:col-span-3"><input key={round} type="file" accept={FILES.join(",")} className={field} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><span className="mt-1 block text-[11px] font-normal text-slate-500">PDF or photo, up to 5 MB</span></Lbl>
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-4 py-3">{done && <span role="status" className="mr-auto text-[13px] font-semibold text-emerald-700">{done}</span>}<button type="submit" className={bluePill} disabled={act.busy || !child}>Send request</button></div>
          </Panel>
        </form>
        {!!types.data?.types.length && <DataTable title="Concession types" sub="What the school offers" head={[{ h: "Type" }, { h: "Amount" }, { h: "For" }]} rows={types.data.types.map((t) => row([t.name, t.amount, t.for_whom], [bold(t.name), t.amount, t.for_whom || "—"]))} />}
      </div>
    </>
  );
}

interface Asked { concessions: { id: string; code: string; ctype: string; reason: string; amount: number; requested_on: string; status: string }[] }
export function MyConcessions() {
  const r = useGet<Asked>(useChildPath("/parent/fees"));
  const router = useRouter();
  return (
    <>
      <Head title="My Concession Requests" subtitle="Your concession requests and the school's decision." />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => (!d.concessions.length ? <Note>No requests yet. Use <button type="button" className="font-semibold text-[#026f9b] hover:underline" onClick={() => router.push(goTab("concessions"))}>Request a Concession</button> to send one.</Note> : (
          <DataTable title="Concession requests" sub={`${d.concessions.length} requests`} name="concession-requests" head={[{ h: "Number" }, { h: "Type" }, { h: "Reason" }, { h: "Amount" }, { h: "Asked on" }, { h: "Status" }]}
            rows={d.concessions.map((c) => row([c.code, c.ctype, c.reason, c.amount, c.requested_on, c.status], [bold(c.code), c.ctype, c.reason, inr(c.amount), dmy(c.requested_on), <Status key="s" value={c.status} />]))} />
        ))}</Loaded>
      </div>
    </>
  );
}
