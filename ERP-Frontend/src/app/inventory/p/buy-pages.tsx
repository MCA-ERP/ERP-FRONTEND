"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head, redBtn, whiteBtn } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { useStore } from "../context";
import { goTo } from "./menu-config";
import { Buttons, Done, Field, Grid, Stars, Status, StepStrip, Table, Tile, Tiles, day, input, inr, name, note, num, pill, post, solid, todayIst, useFind, useSave, type Save } from "./ui";

// ═════════════ purchase requests ═════════════
interface Request { id: string; code: string; item_id: string; item: string; qty: number; department: string; requested_by: string; requested_on: string; status: string; value: number; reason: string; po: string; needs_principal: boolean }
export function Requests() {
  const router = useRouter();
  const { refreshBadges } = useStore();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ limit: number; items: Request[] }>("/inventory/purchases/requests"), []);
  const save = useSave(() => { reload(); refreshBadges(); });
  const decide = (r: Request, status: "Approved" | "Rejected") => void save.say(async () => { await schoolFetch(`/inventory/purchases/requests/${r.id}`, json("PATCH", { status })); return `${r.code} ${status.toLowerCase()}.`; });
  const state = (r: Request) => (r.needs_principal ? "Waiting for Principal" : r.status);
  return (
    <div data-report>
      <Head title="Purchase Requests" subtitle={data ? `Departments ask for items here. Requests over ${inr(data.limit)} need the Principal's approval; then raise a purchase order.` : "Departments ask for items here."} />
      <StepStrip active="purchases" />
      <Done text={save.done} />
      <ErrorBanner message={error || save.error} />
      <Loading on={loading && !data} />
      {data && <>
        <Table title="Purchase requests" noun="requests" exportName="purchase-requests" empty="No purchase requests yet. Use Request on a low stock item to raise one." head={["Request", "Date", "Item", "Qty", "From", "Value", "Status", ""]}
          rows={data.items.map((r) => ({ key: r.id, find: `${r.code} ${r.item} ${r.reason} ${r.department} ${r.requested_by} ${state(r)}`, out: [r.code, day(r.requested_on), r.item, r.qty, [r.department, r.requested_by].filter(Boolean).join(" · "), r.value, state(r)],
            cells: [r.code, day(r.requested_on), name(r.item, r.reason), num(r.qty), name(r.department || "—", r.requested_by), inr(r.value), <span key="s" className="inline-flex flex-wrap items-center gap-1.5"><Status s={state(r)} />{r.po && <span className="text-[11.5px] text-slate-600">{r.po}</span>}</span>,
              r.status === "Pending approval" && !r.needs_principal ? <span key="a" className="flex gap-1.5"><button type="button" className={solid} disabled={save.busy} onClick={() => decide(r, "Approved")}>Approve</button><button type="button" className={pill} disabled={save.busy} onClick={() => decide(r, "Rejected")}>Reject</button></span>
                : r.status === "Approved" ? <button key="o" type="button" className={solid} onClick={() => router.push(`${goTo("purchases", "orders")}&request=${r.id}`)}>Raise PO</button> : null] }))} />
        <p className="mt-4 text-[12px] text-slate-500">Requests up to {inr(data.limit)} are approved by you, larger ones by the Principal.</p>
      </>}
    </div>
  );
}

// ═════════════ purchase orders ═════════════
interface Line { item_id: string; item: string; qty: number; price: number; received: number; gst_pct?: number; is_asset?: boolean }
interface Order { id: string; code: string; supplier: string; raised_on: string; delivery_by: string | null; status: string; summary: string; amount: number; lines: Line[]; needs_principal: boolean }
interface Orders { limit: number; suppliers: { id: string; name: string }[]; items_list: { id: string; name: string; price: number }[]; items: Order[] }
const orderState = (o: Order) => (o.needs_principal ? "Waiting for Principal" : o.status);
const Lines = ({ list }: { list: Line[] }) => <span>{list.map((l) => <span key={l.item_id} className="block">{l.item} × {num(l.qty)}</span>)}</span>;

type Draft = { item_id: string; qty: string; price: string; gst: string; asset: boolean };
const EMPTY_LINE: Draft = { item_id: "", qty: "1", price: "", gst: "", asset: false };
function NewOrder({ x, request, save, close }: { x: Orders; request: Request | null; save: Save; close: () => void }) {
  const [supplier, setSupplier] = useState(""); const [by, setBy] = useState("");
  const price = (id: string) => String(x.items_list.find((i) => i.id === id)?.price ?? "");
  const [lines, setLines] = useState<Draft[]>(() => [request ? { ...EMPTY_LINE, item_id: request.item_id, qty: String(request.qty), price: price(request.item_id) } : EMPTY_LINE]);
  const total = lines.reduce((n, l) => n + ((Number(l.qty) || 0) * (Number(l.price) || 0) * (100 + (Number(l.gst) || 0))) / 100, 0);
  const change = (k: number, c: Partial<Draft>) => setLines(lines.map((l, i) => (i === k ? { ...l, ...c } : l)));
  const submit = () => void save.say(async () => {
    const r = await post<{ code: string; status: string }>("/inventory/purchases/orders", { ...(request ? { request_id: request.id } : {}), supplier_id: supplier, delivery_by: by || null, lines: lines.map((l) => ({ item_id: l.item_id, qty: Number(l.qty), price: Number(l.price), ...(l.gst ? { gst_pct: Number(l.gst) } : {}), ...(l.asset ? { is_asset: true } : {}) })) });
    return r.status === "Sent" ? `${r.code} sent to the supplier.` : `${r.code} is above the limit and waits for the Principal's approval.`;
  }).then((ok) => ok && close());
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <ErrorBanner message={save.error} />
      {request && <p className="text-[13px] text-slate-600">For request {request.code}: {request.item} × {request.qty}</p>}
      <Grid>
        <Field label="Supplier" className="sm:col-span-2"><select className={input} required value={supplier} onChange={(e) => setSupplier(e.target.value)}><option value="">Choose the supplier</option>{x.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Delivery by" className="sm:col-span-2"><WheelDatePicker className={input} min={todayIst()} value={by} onChange={(e) => setBy(e.target.value)} /></Field>
      </Grid>
      {lines.map((l, k) => (
        <div key={k} className="space-y-2 rounded-xl border border-slate-200 p-3">
          <Field label="Item"><select className={input} required value={l.item_id} onChange={(e) => change(k, { item_id: e.target.value, price: price(e.target.value) })}><option value="">Choose the item</option>{x.items_list.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Quantity"><input className={input} type="number" min={1} required value={l.qty} onChange={(e) => change(k, { qty: e.target.value })} /></Field>
            <Field label="Rate (₹)"><input className={input} type="number" min={0} required value={l.price} onChange={(e) => change(k, { price: e.target.value })} /></Field>
            <Field label="GST %"><input className={input} type="number" min={0} max={40} placeholder="Item's" value={l.gst} onChange={(e) => change(k, { gst: e.target.value })} /></Field>
          </div>
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-[12.5px] text-slate-800"><input type="checkbox" className="accent-[#0294CE]" checked={l.asset} onChange={(e) => change(k, { asset: e.target.checked })} />Asset: tag each one in the asset register when received</label>
            {lines.length > 1 && <button type="button" className={pill} onClick={() => setLines(lines.filter((_, i) => i !== k))}>Remove</button>}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={pill} onClick={() => setLines([...lines, EMPTY_LINE])}>Add item</button>
        <p className="text-[13px] text-slate-800">Total <b>{inr(Math.round(total))}</b>{total > x.limit ? ` · above ${inr(x.limit)}` : ""}</p>
      </div>
      <Buttons><button type="button" className={pill} onClick={close}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Raise order</button></Buttons>
    </form>
  );
}

export function PurchaseOrders() {
  const find = useFind(); const router = useRouter();
  const wanted = useSearchParams().get("request") ?? "";
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Orders>("/inventory/purchases/orders"), []);
  const asked = useLoad(() => (wanted ? schoolFetch<{ items: Request[] }>("/inventory/purchases/requests").then((r) => r.items.find((i) => i.id === wanted && i.status === "Approved") ?? null) : Promise.resolve(null)), [wanted]);
  const save = useSave(reload);
  const [open, setOpen] = useState<Order | null>(null);
  const [adding, setAdding] = useState(false);
  const request = wanted ? asked.data : null;
  const close = () => { setAdding(false); if (wanted) router.replace(goTo("purchases", "orders"), { scroll: false }); };
  return (
    <div data-report>
      <Head title="Purchase Orders" subtitle="Purchase orders sent to suppliers. Goods are received against them." action={<button type="button" className={redBtn} onClick={() => setAdding(true)}>New purchase order</button>} />
      <StepStrip active="purchases" />
      <Done text={save.done} />
      <ErrorBanner message={error || (!adding && !request ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && <Table initialSearch={find} title="Purchase orders" noun="orders" exportName="purchase-orders" empty="No purchase orders yet." filter={{ all: "All", options: ["Waiting for Principal", "Pending approval", "Sent", "Partly received", "Received", "Rejected"] }} head={["PO", "Date", "Supplier", "Items", "Total incl. GST", "Status", ""]}
        rows={x.items.map((o) => ({ key: o.id, group: orderState(o), find: `${o.code} ${o.supplier} ${o.summary} ${orderState(o)}`, out: [o.code, day(o.raised_on), o.supplier, o.summary, o.amount, orderState(o)],
          cells: [o.code, day(o.raised_on), name(o.supplier), <Lines key="l" list={o.lines} />, inr(o.amount), <Status key="s" s={orderState(o)} />,
            <span key="a" className="flex gap-1.5"><button type="button" className={pill} onClick={() => setOpen(o)}>View</button>{o.status === "Pending approval" && !o.needs_principal && <button type="button" className={solid} disabled={save.busy} onClick={() => void save.say(async () => { await post(`/inventory/purchases/orders/${o.id}/send`); return `${o.code} sent to ${o.supplier}.`; })}>Send</button>}{["Sent", "Partly received"].includes(o.status) && <button type="button" className={solid} onClick={() => router.push(`${goTo("goods-receipt", "record")}&po=${o.id}`)}>Receive</button>}</span>] }))} />}
      <Modal open={(adding || !!request) && !!x} wide title="New purchase order" onClose={close}>{x && (adding || request) && <NewOrder key={request?.id ?? "new"} x={x} request={request} save={save} close={close} />}</Modal>
      <Modal open={!!open} title={open ? `${open.code} · ${open.supplier}` : ""} onClose={() => setOpen(null)}>
        {open && <div className="space-y-3">
          <dl><Row k="Raised on" v={day(open.raised_on)} /><Row k="Delivery by" v={day(open.delivery_by)} /><Row k="Total incl. GST" v={inr(open.amount)} /><Row k="Status" v={orderState(open)} /></dl>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">{open.lines.map((l) => <li key={l.item_id} className="flex items-center gap-3 py-2 text-[13px]"><span className="flex-1">{name(l.item, `${num(l.qty)} × ${inr(l.price)} · GST ${l.gst_pct ?? 0}% · ${num(l.received)} received${l.is_asset ? " · asset" : ""}`)}</span><b>{inr(Math.round((l.qty * l.price * (100 + (l.gst_pct ?? 0))) / 100))}</b></li>)}</ul>
          <Buttons><button type="button" className={solid} onClick={() => setOpen(null)}>Close</button></Buttons>
        </div>}
      </Modal>
    </div>
  );
}

// ═════════════ quotations ═════════════
interface Quote { id: string; supplier_id: string; vendor: string; unit_price: number; delivery_days: number; warranty: string; terms: string; total: number; rating: number; score: number; l1: boolean; recommended: boolean }
interface Rfq { id: string; code: string; item: string; qty: number; closes_on: string; state: string; status: string; count: number; quotes: Quote[]; award_reason: string | null }
interface Rfqs { items_list: { id: string; name: string }[]; vendors: { id: string; name: string }[]; items: Rfq[] }
const useRfqs = () => useLoad(() => schoolFetch<Rfqs>("/inventory/purchases/quotations"), []);
const lowest = (r: Rfq) => { const q = [...r.quotes].sort((a, b) => a.total - b.total)[0]; return q ? `${q.vendor} · ${inr(q.unit_price)}` : "—"; };

export function Quotations() {
  const router = useRouter();
  const { data: x, error, loading, reload } = useRfqs();
  const save = useSave(reload);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ item_id: "", qty: "1", closes_on: "" });
  return (
    <div data-report>
      <Head title="Requests for Quotation" subtitle="Requests for quotation sent to approved vendors. Purchases above ₹25,000 need at least three quotes." action={<button type="button" className={whiteBtn} onClick={() => setAdding(true)}>New RFQ</button>} />
      <Done text={save.done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Requests for quotation" noun="RFQs" exportName="requests-for-quotation" empty="No requests for quotation yet." head={["RFQ", "Item", "Quantity", "Quotes", "Closes", "Lowest", "Status", ""]}
        rows={x.items.map((r) => ({ key: r.id, find: `${r.code} ${r.item} ${r.state}`, out: [r.code, r.item, r.qty, r.count, day(r.closes_on), lowest(r), r.state],
          cells: [r.code, name(r.item), num(r.qty), `${r.count} received`, day(r.closes_on), lowest(r), <Status key="s" s={r.state} />, <button key="b" type="button" className={solid} onClick={() => router.push(`${goTo("purchases", "compare")}&rfq=${r.id}`)}>Compare</button>] }))} />}
      <Modal open={adding} title="New request for quotation" onClose={() => setAdding(false)}>
        {x && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { const r = await post<{ code: string }>("/inventory/purchases/quotations", { item_id: f.item_id, qty: Number(f.qty), closes_on: f.closes_on }); setF({ item_id: "", qty: "1", closes_on: "" }); return `${r.code} created. Record the quotes on the Comparison Sheet.`; }).then((ok) => ok && setAdding(false)); }}>
          <ErrorBanner message={save.error} />
          <Field label="Item"><select className={input} required value={f.item_id} onChange={(e) => setF({ ...f, item_id: e.target.value })}><option value="">Choose the item</option>{x.items_list.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>
          <Field label="Quantity"><input className={input} type="number" min={1} required value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
          <Field label="Closes on"><WheelDatePicker className={input} required min={todayIst()} value={f.closes_on} onChange={(e) => setF({ ...f, closes_on: e.target.value })} /></Field>
          <Buttons><button type="button" className={pill} onClick={() => setAdding(false)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Create</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

const NEW_QUOTE = { supplier_id: "", unit_price: "", delivery_days: "7", warranty: "", terms: "" };
export function Comparison() {
  const wanted = useSearchParams().get("rfq") ?? "";
  const { data: x, error, loading, reload } = useRfqs();
  const save = useSave(reload);
  const [picked, setPick] = useState("");
  const [adding, setAdding] = useState(false); const [f, setF] = useState(NEW_QUOTE);
  const [ask, setAsk] = useState<Quote | null>(null); const [reason, setReason] = useState("");
  const r = x?.items.find((y) => y.id === (picked || wanted)) ?? x?.items[0];
  const award = (q: Quote) => {
    if (!r) return;
    void save.say(async () => { const a = await post<{ po: string; status: string }>(`/inventory/purchases/quotations/${r.id}/award`, { quote_id: q.id, reason: reason || undefined }); return a.status === "Sent" ? `Awarded to ${q.vendor}: ${a.po} sent.` : `Awarded to ${q.vendor}: ${a.po} waits for the Principal's approval.`; }).then((ok) => { if (ok) { setAsk(null); setReason(""); } });
  };
  const best = r?.quotes.find((q) => q.recommended);
  return (
    <div data-report>
      <Head title="Comparison Sheet" subtitle="Quotes side by side. L1 is the lowest price; the recommendation also weighs delivery time and the vendor's rating." />
      <Done text={save.done} />
      <ErrorBanner message={error || (!adding && !ask ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && !r && <p className={note}>No requests for quotation yet. Create one under Requests for Quotation.</p>}
      {x && r && <>
        <div data-noprint="" className="mb-4 flex flex-wrap gap-2">{x.items.map((y) => <button key={y.id} type="button" aria-pressed={y.id === r.id} onClick={() => setPick(y.id)} className={`rounded-full border px-3 py-1.5 text-[12.5px] ${y.id === r.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"}`}>{y.code}</button>)}</div>
        <Table key={r.id} search={false} title={r.item} noun={`quotes · quantity ${r.qty} · closes ${day(r.closes_on)}`} exportName={`comparison-${r.code}`} empty="No quotes recorded yet." head={["Vendor", "Unit price", "Total", "Delivery", "Warranty", "Payment terms", "Vendor rating", "Score", ""]}
          rows={r.quotes.map((q) => ({ key: q.id, find: q.vendor, out: [q.vendor, q.unit_price, q.total, `${q.delivery_days} days`, q.warranty, q.terms, q.rating, q.score],
            cells: [<span key="v" className="inline-flex flex-wrap items-center gap-1.5">{name(q.vendor)}{q.recommended && <Status s="Recommended" />}{q.l1 && <Status s="L1" />}</span>, inr(q.unit_price), inr(q.total), `${q.delivery_days} days`, q.warranty || "—", q.terms || "—", <Stars key="s" n={Number(q.rating)} />, <b key="c">{q.score}</b>,
              r.status === "Awarded" ? null : <button key="a" type="button" className={q.recommended ? solid : pill} disabled={save.busy} onClick={() => (q.l1 ? award(q) : setAsk(q))}>Award</button>] }))} />
        {r.status === "Awarded" ? <p className={`${note} mt-4`}>Awarded.{r.award_reason ? ` Reason: ${r.award_reason}` : ""}</p> : <>
          {best && !best.l1 && <p className={`${note} mt-4`}>The recommended vendor isn&apos;t the cheapest. Awarding to a vendor other than L1 needs a reason, which is saved with the purchase order.</p>}
          <div data-noprint="" className="mt-3 flex justify-end"><button type="button" className={pill} onClick={() => setAdding(true)}>Add quote</button></div>
        </>}
      </>}
      <Modal open={adding && !!r} title={r ? `Add quote · ${r.code}` : ""} onClose={() => setAdding(false)}>
        {x && r && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { await post("/inventory/purchases/quotes", { rfq_id: r.id, supplier_id: f.supplier_id, unit_price: Number(f.unit_price), delivery_days: Number(f.delivery_days), warranty: f.warranty, terms: f.terms }); setF(NEW_QUOTE); return "Quote recorded."; }).then((ok) => ok && setAdding(false)); }}>
          <ErrorBanner message={save.error} />
          <Field label="Verified vendor"><select className={input} required value={f.supplier_id} onChange={(e) => setF({ ...f, supplier_id: e.target.value })}><option value="">{x.vendors.length ? "Choose" : "No verified vendor yet"}</option>{x.vendors.filter((v) => !r.quotes.some((q) => q.supplier_id === v.id)).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Unit price (₹)"><input className={input} type="number" min={1} required value={f.unit_price} onChange={(e) => setF({ ...f, unit_price: e.target.value })} /></Field>
            <Field label="Delivery (days)"><input className={input} type="number" min={0} max={365} required value={f.delivery_days} onChange={(e) => setF({ ...f, delivery_days: e.target.value })} /></Field>
            <Field label="Warranty"><input className={input} maxLength={30} value={f.warranty} onChange={(e) => setF({ ...f, warranty: e.target.value })} /></Field>
            <Field label="Payment terms"><input className={input} maxLength={40} value={f.terms} onChange={(e) => setF({ ...f, terms: e.target.value })} /></Field>
          </div>
          <Buttons><button type="button" className={pill} onClick={() => setAdding(false)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Add quote</button></Buttons>
        </form>}
      </Modal>
      <Modal open={!!ask} title={ask ? `Award to ${ask.vendor}` : ""} onClose={() => setAsk(null)}>
        {ask && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); award(ask); }}>
          <ErrorBanner message={save.error} />
          <p className="text-[13px] text-slate-700">This is not the lowest price. Say why; it is saved with the purchase order.</p>
          <Field label="Reason"><input className={input} required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Buttons><button type="button" className={pill} onClick={() => setAsk(null)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Award</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ invoice matching ═════════════
interface Match { id: string; po: string; vendor: string; contact: string; grn: string; bill_no: string; ordered: number; received: number; billed: number; result: string; decision: string }
interface Matching { orders: { id: string; name: string; invoice: string; received: number }[]; items: Match[]; month: number; matched: number; held: number; saved: number }
export function Matching() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Matching>("/inventory/purchases/matching"), []);
  const save = useSave(reload);
  const [adding, setAdding] = useState(false); const [f, setF] = useState({ po_id: "", bill_no: "", amount: "" });
  const [hold, setHold] = useState<Match | null>(null);
  const act = (m: Match, action: "send" | "hold" | "pay_received", done: string) => void save.say(async () => { await post(`/inventory/purchases/matching/${m.id}`, { action }); return done; }).then((ok) => ok && setHold(null));
  const choose = (id: string) => { const o = x?.orders.find((y) => y.id === id); setF({ po_id: id, bill_no: o?.invoice ?? "", amount: "" }); };
  const open = (m: Match) => m.decision === "Open" || m.decision === "Held";
  return (
    <div data-report>
      <Head title="Three-way Match" subtitle="Before a bill is paid, it is matched with the purchase order and what was actually received. A held bill is not paid by Accounts." action={<button type="button" className={whiteBtn} onClick={() => setAdding(true)}>Record bill</button>} />
      <Done text={save.done} />
      <ErrorBanner message={error || (!adding && !hold ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <Tiles>
          <Tile label="Bills this month" value={num(x.month)} />
          <Tile tone="green" label="Matched" value={num(x.matched)} sub="This month" />
          <Tile label="Held" value={num(x.held)} sub="Quantity or price differs" />
          <Tile label="Saved by holding" value={inr(x.saved)} sub="Billed above what arrived" />
        </Tiles>
        <Table title="Three-way match" noun="bills" exportName="three-way-match" empty="No supplier bills recorded yet." head={["Order", "Vendor", "Receipt", "Bill", "Ordered", "Received", "Billed", "Result", ""]}
          rows={x.items.map((m) => ({ key: m.id, find: `${m.po} ${m.vendor} ${m.grn} ${m.bill_no} ${m.result} ${m.decision}`, out: [m.po, m.vendor, m.grn, m.bill_no, m.ordered, m.received, m.billed, open(m) && m.decision !== "Held" ? m.result : m.decision],
            cells: [m.po, name(m.vendor), m.grn, m.bill_no, inr(m.ordered), <span key="r" className={m.received < m.ordered ? "text-[#ac2c28]" : ""}>{inr(m.received)}</span>, <span key="b" className={m.billed !== m.received ? "text-[#ac2c28]" : ""}>{inr(m.billed)}</span>, <span key="s" className="inline-flex flex-wrap items-center gap-1.5"><Status s={m.result} />{m.decision !== "Open" && <Status s={m.decision} />}</span>,
              !open(m) ? null : m.result === "Matched" ? <button key="a" type="button" className={solid} disabled={save.busy} onClick={() => act(m, "send", `${m.bill_no} sent for payment.`)}>Send for payment</button>
                : <span key="a" className="flex gap-1.5">{m.decision !== "Held" && <button type="button" className={pill} disabled={save.busy} onClick={() => setHold(m)}>Hold and tell vendor</button>}<button type="button" className={pill} disabled={save.busy || !m.received} onClick={() => act(m, "pay_received", `${m.bill_no}: ${inr(m.received)} sent for payment.`)}>Pay received value</button></span>] }))} />
      </div>}
      <Modal open={adding} title="Record a supplier bill" onClose={() => setAdding(false)}>
        {x && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { await post("/inventory/purchases/matching", { po_id: f.po_id, bill_no: f.bill_no, amount: Number(f.amount) }); setF({ po_id: "", bill_no: "", amount: "" }); return "Bill recorded."; }).then((ok) => ok && setAdding(false)); }}>
          <ErrorBanner message={save.error} />
          <Field label="Order"><select className={input} required value={f.po_id} onChange={(e) => choose(e.target.value)}><option value="">{x.orders.length ? "Choose the order" : "Nothing received yet"}</option>{x.orders.map((o) => <option key={o.id} value={o.id}>{o.name} · received {inr(o.received)}</option>)}</select></Field>
          <Field label="Bill number"><input className={input} required maxLength={30} value={f.bill_no} onChange={(e) => setF({ ...f, bill_no: e.target.value })} /></Field>
          <Field label="Amount billed, with GST (₹)"><input className={input} type="number" min={1} required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Buttons><button type="button" className={pill} onClick={() => setAdding(false)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Record bill</button></Buttons>
        </form>}
      </Modal>
      <Modal open={!!hold} title={hold ? `Hold · ${hold.bill_no}` : ""} onClose={() => setHold(null)}>
        {hold && <div className="space-y-3">
          <ErrorBanner message={save.error} />
          <p className="text-[13px] text-slate-700">Accounts cannot pay this order&apos;s receipts until the bill is released. The portal does not message vendors: tell {hold.vendor}{hold.contact ? ` on ${hold.contact}` : ""}.</p>
          <Buttons><button type="button" className={pill} onClick={() => setHold(null)}>Cancel</button><button type="button" className={solid} disabled={save.busy} onClick={() => act(hold, "hold", `${hold.bill_no} held.`)}>Hold bill</button></Buttons>
        </div>}
      </Modal>
    </div>
  );
}
