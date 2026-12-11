"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head, redBtn } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { printHtml } from "../../school/s/fo-pages";
import { useStore } from "../context";
import { Buttons, Done, Field, FormPanel, Status, Table, Tile, Tiles, day, input, inr, name, note, num, pill, post, solid, useSave, type Save } from "./ui";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface ShopItem { id: string; sku: string; name: string; base: string; category: string; size: string; sold_for: string; gst_pct: number; price: number; in_stock: number; type?: string; status: string }

/** A shop item's details; size, who it is for and GST are set here. */
function ItemDialog({ x, save, close }: { x: ShopItem; save: Save; close: () => void }) {
  const [f, setF] = useState({ size: x.size, sold_for: x.sold_for === "All" ? "" : x.sold_for, gst_pct: String(x.gst_pct) });
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { await schoolFetch(`/inventory/store/items/${x.id}`, json("PATCH", { size: f.size, sold_for: f.sold_for, gst_pct: Number(f.gst_pct) })); return `${x.sku} updated.`; }).then((ok) => ok && close()); }}>
      <ErrorBanner message={save.error} />
      <dl><Row k="Code" v={x.sku} /><Row k="Item" v={x.name} /><Row k="Price" v={inr(x.price)} /><Row k="In stock" v={num(x.in_stock)} /><Row k="Status" v={x.status} /></dl>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Size"><input className={input} maxLength={10} value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} /></Field>
        <Field label="For"><input className={input} maxLength={30} placeholder="All" value={f.sold_for} onChange={(e) => setF({ ...f, sold_for: e.target.value })} /></Field>
        <Field label="GST %"><input className={input} type="number" min={0} max={40} required value={f.gst_pct} onChange={(e) => setF({ ...f, gst_pct: e.target.value })} /></Field>
      </div>
      <Buttons><button type="button" className={pill} onClick={close}>Close</button><button type="submit" className={solid} disabled={save.busy}>Save</button></Buttons>
    </form>
  );
}

// ═════════════ uniforms ═════════════
interface Uniforms { items: ShopItem[]; uniform_items: number; sizes: number; low: number; winter: string | null; supplier: string; delivery_days: number | null }
export function Uniforms() {
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Uniforms>("/inventory/store/uniforms"), []);
  const save = useSave(() => { reload(); refreshBadges(); });
  const [open, setOpen] = useState<ShopItem | null>(null);
  return (
    <div data-report>
      <Head title="Uniforms" subtitle="Uniform stock by size. Prices include GST. Sizes at or below 10 pieces are flagged."
        action={<button type="button" className={redBtn} disabled={save.busy || !x?.low} onClick={() => void save.say(async () => { const r = await post<{ raised: number }>("/inventory/store/reorder"); return `${r.raised} purchase request${r.raised === 1 ? "" : "s"} raised for low sizes. See Purchases › Purchase Requests.`; })}>Reorder low sizes</button>} />
      <Done text={save.done} />
      <ErrorBanner message={error || (!open ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <Tiles>
          <Tile label="Uniform items" value={num(x.uniform_items)} sub={`${num(x.sizes)} sizes`} />
          <Tile tone={x.low ? "amber" : "blue"} label="Low sizes" value={num(x.low)} sub="10 pieces or fewer" />
          <Tile label="Winter uniform" value={x.winter ? `From ${new Date(`${x.winter}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : "—"} sub={x.winter ? "From the school calendar" : "Not on the school calendar"} />
          <Tile label="Supplier" value={x.supplier || "—"} sub={x.delivery_days === null ? (x.supplier ? "Delivery time not quoted" : "Set it on the items") : `${x.delivery_days} days delivery`} />
        </Tiles>
        <Table title="Uniforms by size" noun="sizes" exportName="uniforms-by-size" empty="No uniforms yet. Add them under Stock › Add Item in a uniforms category." head={["SKU", "Item", "For", "Size", "In stock", "Price", "GST", "Status", ""]}
          rows={x.items.map((i) => ({ key: i.id, find: `${i.sku} ${i.base} ${i.size} ${i.sold_for} ${i.status}`, out: [i.sku, i.base, i.sold_for, i.size, i.in_stock, i.price, `${i.gst_pct}%`, i.status], cells: [i.sku, name(i.base), i.sold_for, i.size || "—", num(i.in_stock), inr(i.price), `${i.gst_pct}%`, <Status key="s" s={i.status} />, <button key="b" type="button" className={pill} onClick={() => setOpen(i)}>View details</button>] }))} />
      </div>}
      <Modal open={!!open} title={open?.base ?? ""} onClose={() => setOpen(null)}>{open && <ItemDialog key={open.id} x={open} save={save} close={() => setOpen(null)} />}</Modal>
    </div>
  );
}

// ═════════════ book and stationery kits ═════════════
export function Kits() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ confirmed: number | null; items: ShopItem[] }>("/inventory/store/kits"), []);
  const save = useSave(reload);
  const [open, setOpen] = useState<ShopItem | null>(null);
  return (
    <div data-report>
      <Head title="Book and Stationery Kits" subtitle="Textbook sets, notebook sets and stationery kits for each class group. Sets for new admissions are kept aside." />
      <Done text={save.done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <Table title="Book and stationery kits" noun="kits" exportName="book-and-stationery-kits" empty="No kits yet. Add items named as a set or kit under a books or stationery category." head={["Code", "Kit", "Type", "Price", "GST", "Sets in stock", "Status", ""]}
          rows={x.items.map((i) => ({ key: i.id, find: `${i.sku} ${i.name} ${i.type} ${i.status}`, out: [i.sku, i.name, i.type, i.price, `${i.gst_pct}%`, i.in_stock, i.status], cells: [i.sku, name(i.name), i.type, inr(i.price), `${i.gst_pct}%`, num(i.in_stock), <Status key="s" s={i.status} />, <button key="b" type="button" className={pill} onClick={() => setOpen(i)}>View details</button>] }))} />
        <p className={note}><b>Kept aside for new admissions:</b> one kit for each confirmed child{x.confirmed === null ? "" : ` (${num(x.confirmed)} confirmed)`}. See Admissions › Confirmation.</p>
      </div>}
      <Modal open={!!open} title={open?.name ?? ""} onClose={() => setOpen(null)}>{open && <ItemDialog key={open.id} x={open} save={save} close={() => setOpen(null)} />}</Modal>
    </div>
  );
}

// ═════════════ counter sale ═════════════
interface Bill { id: string; code: string; student: string; class_label: string; items: string; amount: number; paid_by: string; sold_at: string; sold_on: string; lines: { item_id: string; item: string; qty: number; price: number; returned: number }[] }
interface Counter { students: { id: string; name: string; class_label: string; admission_no: string }[]; items: ShopItem[]; bills: Bill[] }
function printBill(school: string, b: Bill) {
  printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(b.code)}</title><style>body{font:13px Arial;padding:24px}table{width:100%;border-collapse:collapse;margin-top:12px}td,th{border-bottom:1px solid #ddd;padding:5px 0;text-align:left}td:last-child,th:last-child{text-align:right}</style></head><body><h3 style="margin:0">${esc(school)}</h3><p style="margin:4px 0">School store bill ${esc(b.code)} · ${esc(day(b.sold_on))}</p><p style="margin:4px 0">${esc([b.student, b.class_label].filter(Boolean).join(" · "))}</p><table><tr><th>Item</th><th>Qty</th><th>Amount</th></tr>${b.lines.map((l) => `<tr><td>${esc(l.item)}</td><td>${l.qty}</td><td>${esc(inr(l.qty * l.price))}</td></tr>`).join("")}</table><p style="text-align:right"><b>Total ${esc(inr(b.amount))}</b> · paid by ${esc(b.paid_by)}</p></body></html>`);
}
const BillView = ({ b, school, close }: { b: Bill; school: string; close: () => void }) => (
  <div className="space-y-3">
    <dl><Row k="Date" v={day(b.sold_on)} /><Row k="Student name" v={[b.student, b.class_label].filter(Boolean).join(" · ")} /><Row k="Paid by" v={b.paid_by} /><Row k="Sold at" v={b.sold_at} /></dl>
    <ul className="divide-y divide-slate-100 border-t border-slate-100">{b.lines.map((l) => <li key={l.item_id} className="flex gap-3 py-2 text-[13px]"><span className="flex-1">{name(l.item, `${l.qty} × ${inr(l.price)}${l.returned ? ` · ${l.returned} returned` : ""}`)}</span><b>{inr(l.qty * l.price)}</b></li>)}</ul>
    <Buttons><button type="button" className={pill} onClick={close}>Close</button><button type="button" className={solid} onClick={() => printBill(school, b)}>Print bill</button></Buttons>
  </div>
);
const label = (s: { name: string; admission_no: string }) => [s.name, s.admission_no].filter(Boolean).join(" · ");

export function CounterSale() {
  const { school, refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Counter>("/inventory/store/counter"), []);
  const save = useSave(() => { reload(); refreshBadges(); });
  const blank = { student: "", base: "", item_id: "", qty: "1", paid_by: "UPI" };
  const [f, setF] = useState(blank); const [open, setOpen] = useState<Bill | null>(null);
  const bases = [...new Set(x?.items.map((i) => i.base) ?? [])];
  const base = f.base || bases[0] || "";
  const sizes = x?.items.filter((i) => i.base === base) ?? [];
  const item = sizes.find((i) => i.id === f.item_id) ?? sizes.find((i) => i.in_stock > 0) ?? sizes[0];
  const submit = () => void save.say(async () => {
    const typed = f.student.trim().toLowerCase();
    // the name or the admission number is enough when it points to one student
    const found = typed ? x?.students.filter((s) => [label(s), s.name, s.admission_no].some((v) => v.toLowerCase() === typed)) ?? [] : [];
    if (typed && found.length !== 1) throw new Error(found.length ? "More than one student has that name. Choose from the list or type the admission number." : "No student matches that name or admission number.");
    if (!item) throw new Error("Choose the item.");
    const r = await post<{ code: string; amount: number; sent: number; bill?: Bill }>("/inventory/store/sales", { student_id: found[0]?.id ?? null, item_id: item.id, qty: Number(f.qty), paid_by: f.paid_by });
    setF(blank);
    if (r.bill) printBill(school.name, r.bill);
    return `${r.code}: ${inr(r.amount)} received.${r.sent ? " The bill has been sent to the parent." : ""}`;
  });
  return (
    <div>
      <Head title="Counter Sale" subtitle="Sell to a student at the counter. Stock goes down and the bill is sent to the parent." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <FormPanel title="New store bill" save={save} button="Save bill and print" onSubmit={submit} clear={() => setF(blank)}>
          <Field label="Student (name or admission no.)"><input className={input} list="store-students" maxLength={160} autoComplete="off" placeholder="Leave empty for a walk-in sale" value={f.student} onChange={(e) => setF({ ...f, student: e.target.value })} /><datalist id="store-students">{x.students.map((s) => <option key={s.id} value={label(s)}>{s.class_label}</option>)}</datalist></Field>
          <Field label="Item"><select className={input} required value={base} onChange={(e) => setF({ ...f, base: e.target.value, item_id: "" })}>{!bases.length && <option value="">No items for sale yet</option>}{bases.map((b) => <option key={b}>{b}</option>)}</select></Field>
          {sizes.some((s) => s.size) && <Field label="Size"><select className={input} value={item?.id ?? ""} onChange={(e) => setF({ ...f, base, item_id: e.target.value })}>{sizes.map((s) => <option key={s.id} value={s.id} disabled={!s.in_stock}>{s.size || s.name}{s.in_stock ? "" : " (out of stock)"}</option>)}</select></Field>}
          <Field label="Quantity"><input className={input} type="number" min={1} max={item?.in_stock || undefined} required value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
          <Field label="Paid by"><select className={input} value={f.paid_by} onChange={(e) => setF({ ...f, paid_by: e.target.value })}>{["UPI", "Cash", "Card"].map((m) => <option key={m}>{m}</option>)}</select></Field>
          {item && <p className="text-[13px] text-slate-700">{inr(item.price)} each · {num(item.in_stock)} in stock · total <b>{inr(item.price * (Number(f.qty) || 0))}</b></p>}
        </FormPanel>
        <Table title="Latest bills" noun="bills" exportName="latest-store-bills" empty="Nothing has been sold yet." head={["Bill", "Date", "Student name", "Items", "Amount", "Paid by", "Sold at", ""]}
          rows={x.bills.map((b) => ({ key: b.id, find: `${b.code} ${b.student} ${b.items}`, out: [b.code, day(b.sold_on), b.student, b.items, b.amount, b.paid_by, b.sold_at], cells: [b.code, day(b.sold_on), name(b.student, b.class_label), b.items, inr(b.amount), b.paid_by, b.sold_at, <button key="v" type="button" className={pill} onClick={() => setOpen(b)}>View details</button>] }))} />
      </div>}
      <Modal open={!!open} title={open ? `Bill ${open.code}` : ""} onClose={() => setOpen(null)}>{open && <BillView b={open} school={school.name} close={() => setOpen(null)} />}</Modal>
    </div>
  );
}

// ═════════════ sales and returns ═════════════
interface Sales {
  year_total: number; year_bills: number; month_total: number; month_bills: number; top: string; stock_value: number; low: number; can_return: boolean; bills: Bill[];
  items: { id: string; name: string; base: string; price: number; in_stock: number }[];
  returns: { id: string; code: string; date: string; student: string; bill: string; what: string; type: string; refund: number }[];
}
function ReturnForm({ b, items, save, close }: { b: Bill; items: Sales["items"]; save: Save; close: () => void }) {
  const open = b.lines.filter((l) => l.qty > l.returned);
  const [f, setF] = useState({ item_id: open[0]?.item_id ?? "", qty: "1", type: "Refund", new_item_id: "", reason: "" });
  const line = b.lines.find((l) => l.item_id === f.item_id);
  const swaps = items.filter((i) => i.price === line?.price && i.in_stock > 0 && i.id !== f.item_id);
  if (!open.length) return <div className="space-y-3"><p className="text-[13px] text-slate-600">Everything on this bill has already been returned.</p><Buttons><button type="button" className={solid} onClick={close}>Close</button></Buttons></div>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { const r = await post<{ code: string }>(`/inventory/store/bills/${b.id}/return`, { item_id: f.item_id, qty: Number(f.qty), type: f.type, new_item_id: f.type === "Exchange" ? f.new_item_id : null, reason: f.reason }); return `${r.code} recorded. Stock added back.${f.type === "Refund" && line ? ` Refund ${inr(line.price * Number(f.qty))} by ${b.paid_by === "Cash" ? "cash" : "bank"}.` : ""}`; }).then((ok) => ok && close()); }}>
      <ErrorBanner message={save.error} />
      <Field label="Item"><select className={input} value={f.item_id} onChange={(e) => setF({ ...f, item_id: e.target.value, new_item_id: "" })}>{open.map((l) => <option key={l.item_id} value={l.item_id}>{l.item} · {l.qty - l.returned} can be returned</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Quantity"><input className={input} type="number" min={1} max={line ? line.qty - line.returned : 1} required value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
        <Field label="Type"><select className={input} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option>Refund</option><option>Exchange</option></select></Field>
      </div>
      {f.type === "Exchange" && <Field label="Given instead (same price)"><select className={input} required value={f.new_item_id} onChange={(e) => setF({ ...f, new_item_id: e.target.value })}><option value="">{swaps.length ? "Choose" : "Nothing at the same price is in stock"}</option>{swaps.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>}
      <Field label="Reason"><input className={input} maxLength={160} placeholder="Optional" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
      <Buttons><button type="button" className={pill} onClick={close}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>{f.type === "Refund" && line ? `Refund ${inr(line.price * (Number(f.qty) || 0))}` : "Exchange"}</button></Buttons>
    </form>
  );
}
export function Sales() {
  const { school, refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Sales>("/inventory/store/sales"), []);
  const save = useSave(() => { reload(); refreshBadges(); });
  const [view, setView] = useState<Bill | null>(null); const [ret, setRet] = useState<Bill | null>(null);
  return (
    <div data-report>
      <Head title="Sales and Returns" subtitle="Every store bill, plus returns and size exchanges." />
      <Done text={save.done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <Tiles>
          <Tile label="Store sales this year" value={inr(x.year_total)} sub={`${num(x.year_bills)} bills since 1 April`} />
          <Tile label="This month" value={inr(x.month_total)} sub={`${num(x.month_bills)} bills${x.top ? ` · mostly ${x.top}` : ""}`} />
          <Tile label="Stock value" value={inr(x.stock_value)} sub="Uniforms, books and kits" />
          <Tile tone={x.low ? "amber" : "blue"} label="Low stock" value={num(x.low)} sub="Uniform sizes to reorder" />
        </Tiles>
        <Table title="Store bills" noun="bills" exportName="store-bills" empty="Nothing has been sold yet." head={["Bill", "Date", "Student name", "Items", "Amount", "Paid by", "Sold at", ""]}
          rows={x.bills.map((b) => ({ key: b.id, find: `${b.code} ${b.student} ${b.items} ${b.sold_at}`, out: [b.code, day(b.sold_on), b.student, b.items, b.amount, b.paid_by, b.sold_at], cells: [b.code, day(b.sold_on), name(b.student, b.class_label), b.items, inr(b.amount), b.paid_by, b.sold_at, <span key="a" className="flex gap-1.5"><button type="button" className={pill} onClick={() => setView(b)}>View details</button>{x.can_return && b.lines.some((l) => l.qty > l.returned) && <button type="button" className={pill} onClick={() => setRet(b)}>Return</button>}</span>] }))} />
        <Table title="Returns and exchanges" noun="returns" exportName="store-returns" empty="No returns yet." head={["Ref.", "Date", "Student name", "Bill", "What", "Type", "Refund"]}
          rows={x.returns.map((r) => ({ key: r.id, find: `${r.code} ${r.student} ${r.bill} ${r.what} ${r.type}`, out: [r.code, day(r.date), r.student, r.bill, r.what, r.type, r.refund], cells: [r.code, day(r.date), name(r.student), r.bill, r.what, <Status key="t" s={r.type} />, inr(r.refund)] }))} />
        <p className={note}>To take an item back, press <b>Return</b> on its bill. Stock is added back and the refund is recorded.</p>
      </div>}
      <Modal open={!!view} title={view ? `Bill ${view.code}` : ""} onClose={() => setView(null)}>{view && <BillView b={view} school={school.name} close={() => setView(null)} />}</Modal>
      <Modal open={!!ret} title={ret ? `Return · bill ${ret.code}` : ""} onClose={() => setRet(null)}>{ret && x && <ReturnForm key={ret.id} b={ret} items={x.items} save={save} close={() => setRet(null)} />}</Modal>
    </div>
  );
}

// ═════════════ parent orders ═════════════
interface POrder { id: string; code: string; date: string; student: string; class_label: string; items: string; amount: number; status: string; collected_on: string | null; ready_on: string | null }
export function ParentOrders() {
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ tracking: boolean; items: POrder[]; ready: number; packing: number; week: number }>("/inventory/store/orders"), []);
  const save = useSave(() => { reload(); refreshBadges(); });
  const [open, setOpen] = useState<POrder | null>(null);
  return (
    <div data-report>
      <Head title="Parent Orders" subtitle="Orders parents placed and paid for in the parent app. Pack them, then hand over at the counter." />
      <Done text={save.done} />
      <ErrorBanner message={error || save.error} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        {!x.tracking && <p className={note}>Marking orders ready needs a database update that has not been applied yet.</p>}
        <Tiles>
          <Tile label="Ready to collect" value={num(x.ready)} sub="Waiting at the counter" />
          <Tile label="Packing" value={num(x.packing)} />
          <Tile tone="green" label="Collected this week" value={num(x.week)} />
        </Tiles>
        <Table title="Parent orders" noun="orders" exportName="parent-orders" empty="No orders from the parent app yet." head={["Order", "Date", "Student name", "Items", "Amount", "Payment", "Status", ""]}
          rows={x.items.map((o) => ({ key: o.id, find: `${o.code} ${o.student} ${o.items} ${o.status}`, out: [o.code, day(o.date), o.student, o.items, o.amount, "Paid online", o.status], cells: [o.code, day(o.date), name(o.student, o.class_label), o.items, inr(o.amount), "Paid online", <Status key="s" s={o.status} />,
            <span key="a" className="flex gap-1.5">{o.status === "Packing" && <button type="button" className={solid} disabled={save.busy} onClick={() => void save.say(async () => { const r = await post<{ told: number }>(`/inventory/store/orders/${o.id}/ready`); return `${o.code} is ready.${r.told ? " The parent has been told." : ""}`; })}>Mark ready</button>}{o.status === "Ready to collect" && <button type="button" className={pill} disabled={save.busy} onClick={() => void save.say(async () => { await post(`/inventory/store/orders/${o.id}/collect`); return `${o.code} handed over.`; })}>Hand over</button>}<button type="button" className={pill} onClick={() => setOpen(o)}>View details</button></span>] }))} />
      </div>}
      <Modal open={!!open} title={open ? `Order ${open.code}` : ""} onClose={() => setOpen(null)}>
        {open && <div className="space-y-3"><dl><Row k="Ordered" v={day(open.date)} /><Row k="Student name" v={[open.student, open.class_label].filter(Boolean).join(" · ")} /><Row k="Items" v={open.items} /><Row k="Amount" v={`${inr(open.amount)} · paid online`} /><Row k="Status" v={open.status} /><Row k="Ready on" v={day(open.ready_on)} /><Row k="Collected on" v={day(open.collected_on)} /></dl><Buttons><button type="button" className={solid} onClick={() => setOpen(null)}>Close</button></Buttons></div>}
      </Modal>
    </div>
  );
}
