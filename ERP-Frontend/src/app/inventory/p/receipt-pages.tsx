"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { useStore } from "../context";
import { Done, Field, Status, StepStrip, Table, day, input, inr, name, note, num, pill, post, primary, solid, todayIst, useSave } from "./ui";

interface Line { item_id: string; item: string; qty: number; price: number; received: number; is_asset?: boolean }
interface Order { id: string; code: string; supplier: string; raised_on: string; status: string; lines: Line[] }
interface Receipt { id: string; code: string; po: string; supplier: string; invoice_no: string; received_on: string; notes: string; lines: { item: string; qty: number; rejected: number }[]; total: number; bill: string }
const useReceipts = () => useLoad(() => schoolFetch<{ open_orders: Order[]; items: Receipt[] }>("/inventory/receipts"), []);
const left = (l: Line) => l.qty - l.received;
const toCome = (o: Order) => o.lines.filter((l) => left(l) > 0);

export function Waiting({ go }: { go: (tab: string, extra?: Record<string, string>) => void }) {
  const { data, error, loading } = useReceipts();
  return (
    <div data-report>
      <Head title="Waiting for Delivery" subtitle="Orders still to arrive. When goods come in, record what was accepted and rejected." />
      <StepStrip active="goods-receipt" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Waiting for delivery" noun="orders" exportName="waiting-for-delivery" empty="No order is waiting for goods." head={["PO", "Supplier", "Ordered", "Still to come", "Status", ""]}
        rows={data.open_orders.map((o) => ({ key: o.id, find: `${o.code} ${o.supplier} ${o.lines.map((l) => l.item).join(" ")} ${o.status}`, out: [o.code, o.supplier, day(o.raised_on), toCome(o).map((l) => `${l.item} × ${left(l)}`).join("; "), o.status],
          cells: [o.code, name(o.supplier), day(o.raised_on), <span key="l">{toCome(o).map((l) => <span key={l.item_id} className="block">{l.item} × {num(left(l))}</span>)}</span>, <Status key="s" s={o.status} />, <button key="b" type="button" className={solid} onClick={() => go("record", { po: o.id })}>Record receipt</button>] }))} />}
    </div>
  );
}

export function RecordReceipt() {
  const wanted = useSearchParams().get("po") ?? "";
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useReceipts();
  const save = useSave(() => { reload(); refreshBadges(); });
  const [po, setPo] = useState("");
  const [head, setHead] = useState({ invoice_no: "", received_on: todayIst(), notes: "" });
  const [typed, setTyped] = useState<Record<string, { qty?: string; rejected?: string }>>({});
  const order = x?.open_orders.find((o) => o.id === (po || wanted)) ?? x?.open_orders[0];
  const at = (l: Line) => `${order?.id}:${l.item_id}`;
  const accepted = (l: Line) => typed[at(l)]?.qty ?? String(Math.max(0, left(l) - (Number(typed[at(l)]?.rejected) || 0)));
  const rejected = (l: Line) => typed[at(l)]?.rejected ?? "0";
  const set = (l: Line, k: "qty" | "rejected", v: string) => setTyped({ ...typed, [at(l)]: { ...typed[at(l)], [k]: v } });
  const submit = () => {
    if (!order) return;
    void save.say(async () => {
      const lines = toCome(order).map((l) => ({ item_id: l.item_id, qty: Number(accepted(l)) || 0, rejected: Number(rejected(l)) || 0 })).filter((l) => l.qty || l.rejected);
      const r = await post<{ code: string; complete: boolean; billed: boolean; tagged: number }>("/inventory/receipts", { po_id: order.id, lines: lines.map((l) => (l.rejected ? l : { item_id: l.item_id, qty: l.qty })), invoice_no: head.invoice_no || undefined, received_on: head.received_on, notes: head.notes || undefined });
      setTyped({}); setPo(""); setHead({ invoice_no: "", received_on: todayIst(), notes: "" });
      const value = lines.some((l) => l.qty);
      return [`${r.code} saved.`, r.tagged ? `${r.tagged} asset${r.tagged === 1 ? "" : "s"} tagged in the asset register.` : "", !value ? "Nothing was accepted, so there is no bill." : r.billed ? "The bill has gone to Fee & Finance." : "The bill could not be sent: send it from Goods Receipts."].filter(Boolean).join(" ");
    });
  };
  return (
    <div>
      <Head title="Record Receipt" subtitle="Check the delivery against the order. Accepted stock goes into the store; asset items get tags in the asset register." />
      <StepStrip active="goods-receipt" />
      <Done text={save.done} />
      <ErrorBanner message={error || save.error} />
      <Loading on={loading && !x} />
      {x && !order && <p className={note}>No order is waiting for goods. Orders appear here once they have been sent to the supplier.</p>}
      {x && order && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-3"><label className="inline-flex items-center gap-3 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] py-1 pl-4 pr-2 text-[13px] text-[#026f9b]">Order<select aria-label="Order" className="max-w-[60vw] bg-transparent py-1 font-medium text-slate-900 outline-none" value={order.id} onChange={(e) => setPo(e.target.value)}>{x.open_orders.map((o) => <option key={o.id} value={o.id}>{o.code} · {o.supplier}</option>)}</select></label></div>
          <Panel title={`Goods receipt · ${order.code}`} sub={order.supplier}>
            <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <div className="space-y-3 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Supplier invoice no."><input className={input} maxLength={30} value={head.invoice_no} onChange={(e) => setHead({ ...head, invoice_no: e.target.value })} /></Field>
                  <Field label="Received on"><WheelDatePicker className={input} required min={order.raised_on} max={todayIst()} value={head.received_on} onChange={(e) => setHead({ ...head, received_on: e.target.value })} /></Field>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500"><tr>{["Item", "Ordered", "Received before", "Accepted now", "Rejected"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-slate-100">{order.lines.map((l) => (
                      <tr key={l.item_id}>
                        <td className="px-3 py-2"><span className="inline-flex flex-wrap items-center gap-1.5"><b className="font-semibold text-slate-900">{l.item}</b>{l.is_asset && <Status s="Asset" />}</span></td>
                        <td className="px-3 py-2 tabular-nums">{num(l.qty)}</td><td className="px-3 py-2 tabular-nums">{num(l.received)}</td>
                        <td className="px-3 py-2"><input aria-label={`Accepted now, ${l.item}`} className={`${input} !w-20`} type="number" min={0} max={left(l) - (Number(rejected(l)) || 0)} disabled={!left(l)} value={left(l) ? accepted(l) : "0"} onChange={(e) => set(l, "qty", e.target.value)} /></td>
                        <td className="px-3 py-2"><input aria-label={`Rejected, ${l.item}`} className={`${input} !w-20`} type="number" min={0} max={left(l)} disabled={!left(l)} value={left(l) ? rejected(l) : "0"} onChange={(e) => set(l, "rejected", e.target.value)} /></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <Field label="Notes"><input className={input} maxLength={300} placeholder="Damaged items, short supply" value={head.notes} onChange={(e) => setHead({ ...head, notes: e.target.value })} /></Field>
              </div>
              <div className="flex justify-end border-t border-slate-100 px-4 py-3"><button type="submit" className={primary} disabled={save.busy}>Save goods receipt</button></div>
            </form>
          </Panel>
        </div>
      )}
    </div>
  );
}

export function GoodsReceipts() {
  const { data, error, loading, reload } = useReceipts();
  const save = useSave(reload);
  const accepted = (r: Receipt) => r.lines.map((l) => `${l.item} × ${l.qty}${l.rejected ? ` (${l.rejected} rejected)` : ""}`);
  return (
    <div data-report>
      <Head title="Goods Receipts" subtitle="Goods receipt notes. Each one is sent to Fee & Finance with the supplier's invoice for payment." />
      <StepStrip active="goods-receipt" />
      <Done text={save.done} />
      <ErrorBanner message={error || save.error} />
      <Loading on={loading && !data} />
      {data && <Table title="Goods receipts" noun="receipts" exportName="goods-receipts" empty="Nothing has been received yet." head={["GRN", "Date", "PO", "Supplier", "Accepted", "Value", "Bill", ""]}
        rows={data.items.map((r) => ({ key: r.id, find: `${r.code} ${r.po} ${r.supplier} ${r.invoice_no} ${accepted(r).join(" ")} ${r.bill}`, out: [r.code, day(r.received_on), r.po, [r.supplier, r.invoice_no].filter(Boolean).join(" · "), accepted(r).join("; "), r.total, r.bill],
          cells: [r.code, day(r.received_on), r.po, name(r.supplier, r.invoice_no ? `Inv. ${r.invoice_no}` : ""), <span key="l">{accepted(r).map((a) => <span key={a} className="block">{a}</span>)}{r.notes && <span className="block text-[11px] text-slate-500">{r.notes}</span>}</span>, inr(r.total), r.total ? <Status key="s" s={r.bill} /> : "—",
            r.bill === "Not billed" && r.total > 0 ? <button key="b" type="button" className={pill} disabled={save.busy} onClick={() => void save.say(async () => { await post(`/inventory/receipts/${r.id}/bill`); return `The bill for ${r.code} has gone to Fee & Finance.`; })}>Send bill</button> : null] }))} />}
    </div>
  );
}
