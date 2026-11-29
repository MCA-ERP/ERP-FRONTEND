"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { useStore } from "../context";
import { Buttons, Done, Field, FormPanel, Grid, Status, StepStrip, Table, Tile, Tiles, day, input, inr, name, num, pill, post, solid, useFind, useSave } from "./ui";

interface Item { id: string; code: string; name: string; category: string; location: string; supplier: string; size?: string; unit: string; in_stock: number; reorder_at: number; unit_price: number; status: string }
interface Stock {
  totals: { items: number; categories: number; value: number; low: number; out: number }; items: Item[];
  categories: { id: string; name: string }[]; suppliers: { id: string; name: string }[]; staff: { id: string; name: string; department: string }[]; departments: string[];
}
const useStock = () => useLoad(() => schoolFetch<Stock>("/inventory/stock"), []);
export type Go = (tab: string, extra?: Record<string, string>) => void;

// ═════════════ items and stock ═════════════
interface Card { item: { code: string; name: string; location: string; supplier: string }; opening: number; rows: { id: string; date: string; ref: string; qty: number; party: string; balance: number }[] }
const signed = (n: number) => `${n > 0 ? "+" : "−"}${num(Math.abs(n))}`;
function StockCard({ id, close }: { id: string; close: () => void }) {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Card>(`/inventory/stock/items/${id}/card`), [id]);
  if (loading && !x) return <Loading on />;
  if (!x) return <ErrorBanner message={error || "Not found."} />;
  return (
    <div className="space-y-3">
      <dl><Row k="Code" v={x.item.code} /><Row k="Location" v={x.item.location} /><Row k="Supplier" v={x.item.supplier || "—"} /></dl>
      <div className="max-h-[45vh] overflow-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500"><tr>{["Date", "Ref.", "In / Out", "Balance"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            <tr><td className="px-3 py-2">Opening</td><td /><td /><td className="px-3 py-2 tabular-nums">{num(x.opening)}</td></tr>
            {x.rows.map((r) => <tr key={r.id}><td className="px-3 py-2">{day(r.date)}</td><td className="px-3 py-2">{r.ref}</td><td className="px-3 py-2">{signed(r.qty)} · {r.party}</td><td className="px-3 py-2 font-semibold tabular-nums">{num(r.balance)}</td></tr>)}
          </tbody>
        </table>
      </div>
      <Buttons><button type="button" className={solid} onClick={close}>Close</button></Buttons>
    </div>
  );
}

export function ItemsStock({ go }: { go: Go }) {
  const find = useFind();
  const { data: x, error, loading, reload } = useStock();
  const save = useSave(reload);
  const [card, setCard] = useState<Item | null>(null);
  const [ask, setAsk] = useState<Item | null>(null); const [qty, setQty] = useState("");
  const open = (i: Item) => { setQty(String(Math.max(1, i.reorder_at * 2 - i.in_stock))); setAsk(i); };
  const request = () => {
    if (!ask) return;
    void save.say(async () => { const r = await post<{ code: string }>("/inventory/purchases/requests", { item_id: ask.id, qty: Number(qty) }); return `${r.code} raised for ${ask.name}. It is under Purchases › Purchase Requests.`; }).then((ok) => ok && setAsk(null));
  };
  return (
    <div data-report>
      <Head title="Items & Stock" subtitle="Every stock item with quantity on hand. Items at or below their reorder level are flagged." />
      <StepStrip active="stock" />
      <Done text={save.done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Items" value={num(x.totals.items)} sub={`${x.totals.categories} categor${x.totals.categories === 1 ? "y" : "ies"}`} />
            <Tile label="Stock value" value={inr(x.totals.value)} sub="At last purchase rate" />
            <Tile tone={x.totals.low ? "amber" : "blue"} label="Low stock" value={num(x.totals.low)} sub="At or below reorder level" />
            <Tile tone={x.totals.out ? "red" : "blue"} label="Out of stock" value={num(x.totals.out)} sub="Raise a purchase request" />
          </Tiles>
          <Table key={find} initialSearch={find} title="Items and stock" noun="items" exportName="items-and-stock" empty="No items yet. Add them under Add Item." filter={{ all: "All", options: x.categories.map((c) => c.name) }}
            head={["Code", "Item", "On hand", "Reorder at", "Rate", "Status", ""]}
            rows={x.items.map((i) => ({ key: i.id, group: i.category, find: `${i.code} ${i.name} ${i.category} ${i.location} ${i.status}`, out: [i.code, i.name, `${i.in_stock} ${i.unit}`, i.reorder_at, i.unit_price, i.status],
              cells: [i.code, name(i.name, [i.category, i.location].filter(Boolean).join(" · ")), `${num(i.in_stock)} ${i.unit}`, num(i.reorder_at), inr(i.unit_price), <Status key="s" s={i.status} />,
                <span key="a" className="flex gap-1.5"><button type="button" className={pill} disabled={!i.in_stock} onClick={() => go("issue", { item: i.id })}>Issue</button>{i.status === "In stock" ? <button type="button" className={pill} onClick={() => setCard(i)}>Card</button> : <button type="button" className={solid} onClick={() => open(i)}>Request</button>}</span>] }))} />
        </div>
      )}
      <Modal open={!!card} title={card ? `Stock card · ${card.name}` : ""} onClose={() => setCard(null)}>{card && <StockCard id={card.id} close={() => setCard(null)} />}</Modal>
      <Modal open={!!ask} title={ask ? `Purchase request · ${ask.name}` : ""} onClose={() => setAsk(null)}>
        {ask && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); request(); }}>
          <ErrorBanner message={save.error} />
          <p className="text-[13px] text-slate-600">{num(ask.in_stock)} {ask.unit} on hand · reorder at {num(ask.reorder_at)}</p>
          <Field label="Quantity"><input className={input} type="number" min={1} required value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
          <Buttons><button type="button" className={pill} onClick={() => setAsk(null)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Raise request</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ issue items ═════════════
export function IssueItems() {
  const wanted = useSearchParams().get("item") ?? "";
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useStock();
  const save = useSave(() => { reload(); refreshBadges(); });
  const [f, setF] = useState({ item_id: "", qty: "1", department: "", requested_by: "", purpose: "" });
  const item_id = f.item_id || (x?.items.find((i) => i.id === wanted) ?? x?.items.find((i) => i.in_stock > 0))?.id || "";
  const department = f.department || x?.departments[0] || "";
  const submit = () => void save.say(async () => {
    const r = await post<{ code: string }>("/inventory/stock/issue", { item_id, qty: Number(f.qty), department, requested_by: f.requested_by, purpose: f.purpose });
    setF((p) => ({ ...p, item_id, qty: "1", purpose: "" }));
    return `${r.code}: issued to ${department}.`;
  });
  return (
    <div>
      <Head title="Issue Items" subtitle="Issue items from the store to a department or staff member. Stock goes down straight away." />
      <StepStrip active="stock" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <FormPanel title="Issue from store" save={save} button="Issue" onSubmit={submit}>
          <Field label="Item"><select className={input} required value={item_id} onChange={(e) => setF({ ...f, item_id: e.target.value })}>{!x.items.length && <option value="">No items yet</option>}{x.items.map((i) => <option key={i.id} value={i.id}>{i.code} · {i.name} · {i.in_stock} in stock</option>)}</select></Field>
          <Grid>
            <Field label="Quantity"><input className={input} type="number" min={1} max={x.items.find((i) => i.id === item_id)?.in_stock} required value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
            <Field label="Department">{x.departments.length
              ? <select className={input} required value={department} onChange={(e) => setF({ ...f, department: e.target.value })}>{x.departments.map((d) => <option key={d}>{d}</option>)}</select>
              : <input className={input} required maxLength={80} value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} />}</Field>
            <Field label="Requested by"><select className={input} value={f.requested_by} onChange={(e) => setF({ ...f, requested_by: e.target.value })}><option value="">Choose</option>{x.staff.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}</select></Field>
            <Field label="Purpose"><input className={input} maxLength={160} placeholder="Optional" value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} /></Field>
          </Grid>
        </FormPanel>
      )}
    </div>
  );
}

// ═════════════ movements ═════════════
interface Move { id: string; date: string; ref: string; item: string; type: string; qty: number; party: string; person: string }
export function Movements() {
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Move[] }>("/inventory/stock/movements"), []);
  return (
    <div data-report>
      <Head title="Movements" subtitle="Every stock movement: goods received into the store and items issued to departments." />
      <StepStrip active="stock" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Stock movements" noun="movements" exportName="stock-movements" empty="Nothing has moved yet." filter={{ all: "All", options: ["Received", "Issued", "Sold", "Returned", "Adjusted"] }} head={["Date", "Ref.", "Item", "Type", "Qty", "To / From"]}
        rows={data.items.map((m) => ({ key: m.id, group: m.type, find: `${m.ref} ${m.item} ${m.type} ${m.party} ${m.person}`, out: [day(m.date), m.ref, m.item, m.type, m.qty, [m.party, m.person].filter(Boolean).join(" · ")], cells: [day(m.date), m.ref, m.item, <Status key="s" s={m.type} />, <span key="q" className={m.qty < 0 ? "text-[#ac2c28]" : "text-[#0a7a55]"}>{signed(m.qty)}</span>, name(m.party, m.person)] }))} />}
    </div>
  );
}

// ═════════════ add item ═════════════
const NEW = "new";
const UNITS = ["Piece", "Box", "Pack", "Ream", "Can", "Set", "Pair", "Bottle", "Roll", "Kit"];
const PLACES = ["Main store", "Exam room", "Housekeeping store", "Science lab", "Sports room", "Uniform store"];
const BLANK = { name: "", category_id: "", new_category: "", unit: "Piece", in_stock: "0", reorder_at: "10", unit_price: "", supplier_id: "", location: "Main store", size: "", gst_pct: "0" };
export function AddItem() {
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useStock();
  const save = useSave(() => { reload(); refreshBadges(); });
  const [f, setF] = useState(BLANK);
  const set = (k: keyof typeof BLANK) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const category = f.category_id || x?.categories[0]?.id || NEW;
  // uniforms are also listed by size, with the GST on the school store's price
  const uniform = /uniform/i.test(category === NEW ? f.new_category : x?.categories.find((c) => c.id === category)?.name ?? "");
  const places = [...new Set([...PLACES, ...(x?.items.map((i) => i.location) ?? [])])];
  const submit = () => void save.say(async () => {
    const r = await post<{ code: string }>("/inventory/stock/items", { name: f.name, category_id: category !== NEW ? category : null, new_category: category === NEW ? f.new_category : undefined, unit: f.unit, in_stock: Number(f.in_stock), reorder_at: Number(f.reorder_at), unit_price: Number(f.unit_price), location: f.location === "Main store" ? "" : f.location, supplier_id: f.supplier_id || null, ...(uniform ? { size: f.size, gst_pct: Number(f.gst_pct) } : {}) });
    setF(BLANK);
    return `${r.code} added.`;
  });
  return (
    <div>
      <Head title="Add Item" subtitle="Add a stock item. Set the reorder level so the portal warns you before it runs out." />
      <StepStrip active="stock" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <FormPanel title="New item" save={save} button="Add item" onSubmit={submit}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Item name"><input className={input} required minLength={2} maxLength={160} value={f.name} onChange={set("name")} /></Field>
            <Field label="Category"><select className={input} value={category} onChange={set("category_id")}>{x.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value={NEW}>Add a new category…</option></select></Field>
            {category === NEW && <Field label="New category"><input className={input} required minLength={2} maxLength={80} value={f.new_category} onChange={set("new_category")} /></Field>}
            <Field label="Unit"><select className={input} value={f.unit} onChange={set("unit")}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
            <Field label="Opening stock"><input className={input} type="number" min={0} required value={f.in_stock} onChange={set("in_stock")} /></Field>
            <Field label="Reorder level"><input className={input} type="number" min={0} required value={f.reorder_at} onChange={set("reorder_at")} /></Field>
            <Field label="Rate (₹)"><input className={input} type="number" min={0} required value={f.unit_price} onChange={set("unit_price")} /></Field>
            <Field label="Usual supplier"><select className={input} value={f.supplier_id} onChange={set("supplier_id")}><option value="">Not set</option>{x.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Store location"><select className={input} value={f.location} onChange={set("location")}>{places.map((p) => <option key={p}>{p}</option>)}</select></Field>
            {uniform && <Field label="Size"><input className={input} maxLength={10} value={f.size} onChange={set("size")} /></Field>}
            {uniform && <Field label="GST %"><input className={input} type="number" min={0} max={40} value={f.gst_pct} onChange={set("gst_pct")} /></Field>}
          </div>
        </FormPanel>
      )}
    </div>
  );
}
