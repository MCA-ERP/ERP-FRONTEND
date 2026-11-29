"use client";

import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { Buttons, Done, Field, FormPanel, Status, StepStrip, Table, Tile, Tiles, day, input, inr, name, note, num, pill, post, solid, todayIst, useFind, useSave, type Save } from "./ui";

export interface Asset { id: string; tag: string; name: string; category: string; location: string; custodian: string; serial_no: string; model: string; cost: number | null; purchased_on: string | null; warranty_until: string | null; book_value: number; status: string }
export interface Assets { items: Asset[]; categories: string[]; suppliers: { id: string; name: string }[]; staff: { id: string; name: string; department: string }[]; totals: { count: number; value: number; cost: number; repair: number } }
const useAssets = () => useLoad(() => schoolFetch<Assets>("/inventory/assets"), []);
const isVehicle = (a: Asset) => /vehicle|bus/i.test(a.category);

// ═════════════ asset register ═════════════
const Warranty = ({ until }: { until: string | null }) => (until ? <span className="inline-flex flex-wrap items-center gap-1.5">{day(until)}{until < todayIst() && <Status s="Expired" />}</span> : <span>—</span>);
export function AssetRegister() {
  const find = useFind();
  const { data: x, error, loading } = useAssets();
  const [open, setOpen] = useState<Asset | null>(null);
  return (
    <div data-report>
      <Head title="Asset Register" subtitle="Every school asset with a tag, where it is, who has it, its warranty and book value." />
      <StepStrip active="assets" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Assets" value={num(x.totals.count)} sub={`${x.categories.length} categor${x.categories.length === 1 ? "y" : "ies"}`} />
            <Tile label="Cost" value={inr(x.totals.cost)} sub="Purchase value" />
            <Tile label="Book value" value={inr(x.totals.value)} sub="After depreciation" />
            <Tile label="Under repair" value={num(x.totals.repair)} sub="See Maintenance" />
          </Tiles>
          <Table key={find} initialSearch={find} title="Asset register" noun="assets" exportName="asset-register" empty="No assets yet. Add them under Add Asset." filter={{ all: "All categories", options: x.categories }} head={["Tag", "Asset", "Category", "Location", "Warranty", "Book value", "Status", ""]}
            rows={x.items.map((a) => { const sub = [a.model, a.serial_no].filter(Boolean).join(" · "); return { key: a.id, group: a.category, find: `${a.tag} ${a.name} ${sub} ${a.category} ${a.location} ${a.custodian} ${a.status}`, out: [a.tag, [a.name, sub].filter(Boolean).join(" · "), a.category, a.location, day(a.warranty_until), a.book_value, a.status], cells: [a.tag, name(a.name, sub), a.category || "—", a.location, <Warranty key="w" until={a.warranty_until} />, inr(a.book_value), <Status key="s" s={a.status} />, <button key="b" type="button" className={pill} onClick={() => setOpen(a)}>View</button>] }; })} />
        </div>
      )}
      <Modal open={!!open} title={open ? `${open.tag} · ${open.name}` : ""} onClose={() => setOpen(null)}>
        {open && <div className="space-y-3">
          <dl><Row k="Category" v={open.category || "—"} /><Row k="Make and model" v={open.model || "—"} /><Row k="Serial number" v={open.serial_no || "—"} /><Row k="Location" v={open.location} /><Row k="Custodian" v={open.custodian || "—"} /><Row k="Bought on" v={day(open.purchased_on)} /><Row k="Warranty" v={<Warranty until={open.warranty_until} />} /><Row k="Cost" v={open.cost === null ? "—" : inr(open.cost)} /><Row k="Book value" v={inr(open.book_value)} /><Row k="Status" v={open.status} /></dl>
          <Buttons><button type="button" className={solid} onClick={() => setOpen(null)}>Close</button></Buttons>
        </div>}
      </Modal>
    </div>
  );
}

const CATEGORIES = ["IT equipment", "Furniture", "Audio-visual", "Lab equipment", "Electrical", "Sports", "Vehicles"];
const PLACES = ["Main store", "Computer lab", "Staff room", "Library", "Biology lab", "Accounts office", "Principal's office", "Sports room"];
const yearOn = (iso: string) => `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`.replace(/-02-29$/, "-02-28");
export function AddAsset() {
  const { data: x, error, loading, reload } = useAssets();
  const save = useSave(reload);
  const blank = () => ({ name: "", category: "", model: "", serial_no: "", purchased_on: todayIst(), cost: "", supplier_id: "", warranty_until: yearOn(todayIst()), location: "Main store" });
  const [f, setF] = useState(blank);
  const set = (k: keyof ReturnType<typeof blank>) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const categories = [...new Set([...CATEGORIES, ...(x?.categories ?? [])])];
  const places = [...new Set([...PLACES, ...(x?.items.map((a) => a.location).filter(Boolean) ?? [])])];
  const category = f.category || categories[0]!;
  const submit = () => void save.say(async () => {
    const r = await post<{ tag: string }>("/inventory/assets", { name: f.name, category, model: f.model, serial_no: f.serial_no, purchased_on: f.purchased_on, cost: Number(f.cost), supplier_id: f.supplier_id || null, warranty_until: f.warranty_until || null, location: f.location });
    setF(blank());
    return `${r.tag} added to the register.`;
  });
  return (
    <div>
      <Head title="Add Asset" subtitle="Register an asset bought outside a purchase order, or donated. It gets the next tag number." />
      <StepStrip active="assets" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <FormPanel title="New asset" save={save} button="Add to register" onSubmit={submit}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Asset name"><input className={input} required minLength={2} maxLength={120} value={f.name} onChange={set("name")} /></Field>
            <Field label="Category"><select className={input} value={category} onChange={set("category")}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Make and model"><input className={input} maxLength={80} value={f.model} onChange={set("model")} /></Field>
            <Field label="Serial number"><input className={input} maxLength={60} value={f.serial_no} onChange={set("serial_no")} /></Field>
            <Field label="Purchase date"><WheelDatePicker className={input} required max={todayIst()} value={f.purchased_on} onChange={(e) => setF({ ...f, purchased_on: e.target.value })} /></Field>
            <Field label="Cost (₹)"><input className={input} type="number" min={0} required value={f.cost} onChange={set("cost")} /></Field>
            <Field label="Supplier"><select className={input} value={f.supplier_id} onChange={set("supplier_id")}><option value="">Donated / other</option>{x.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Warranty till"><WheelDatePicker className={input} value={f.warranty_until} onChange={(e) => setF({ ...f, warranty_until: e.target.value })} /></Field>
            <Field label="Location"><select className={input} value={f.location} onChange={set("location")}>{places.map((p) => <option key={p}>{p}</option>)}</select></Field>
          </div>
        </FormPanel>
      )}
    </div>
  );
}

// ═════════════ allocation ═════════════
function MoveForm({ a, x, save, close }: { a: Asset; x: Assets; save: Save; close: () => void }) {
  const allocating = a.status === "In store";
  const [f, setF] = useState({ location: allocating ? "" : a.location, staff_id: x.staff.find((s) => s.name === a.custodian)?.id ?? "" });
  const places = [...new Set([...PLACES, ...x.items.map((y) => y.location).filter(Boolean)])];
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { await post(`/inventory/assets/${a.id}/allocate`, { staff_id: f.staff_id || null, location: f.location }); const s = x.staff.find((y) => y.id === f.staff_id); return `${a.tag} ${allocating ? "allocated" : "moved"} to ${[f.location || s?.department, s?.name].filter(Boolean).join(" · ")}.`; }).then((ok) => ok && close()); }}>
      <ErrorBanner message={save.error} />
      <p className="text-[13px] text-slate-600">Now: <b className="text-slate-900">{[a.location, a.custodian].filter(Boolean).join(" · ")}</b></p>
      <Field label="Room or location"><input className={input} list="asset-places" maxLength={80} required={!f.staff_id} placeholder={f.staff_id ? "Their department" : ""} value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /><datalist id="asset-places">{places.map((p) => <option key={p} value={p} />)}</datalist></Field>
      <Field label="Custodian"><select className={input} value={f.staff_id} onChange={(e) => setF({ ...f, staff_id: e.target.value })}><option value="">No one (it stays with the room)</option>{x.staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.department ? ` · ${s.department}` : ""}</option>)}</select></Field>
      <Buttons><button type="button" className={pill} onClick={close}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>{allocating ? "Allocate" : "Move"}</button></Buttons>
    </form>
  );
}

export function Locations() {
  const { data: x, error, loading, reload } = useAssets();
  const save = useSave(reload);
  const [move, setMove] = useState<Asset | null>(null);
  const list = x?.items.filter((a) => !isVehicle(a)) ?? [];
  return (
    <div data-report>
      <Head title="Locations" subtitle="Move assets to rooms and hand them to staff as custodians. Every move is recorded." />
      <StepStrip active="allocation" />
      <Done text={save.done} />
      <ErrorBanner message={error || (!move ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && <Table title="Where assets are" noun="assets" exportName="asset-locations" empty="No assets to place yet." filter={{ all: "All", options: [...new Set(list.map((a) => a.location).filter(Boolean))].sort() }} head={["Tag", "Asset", "Location", "Custodian", "Status", ""]}
        rows={list.map((a) => ({ key: a.id, group: a.location, find: `${a.tag} ${a.name} ${a.location} ${a.custodian} ${a.status}`, out: [a.tag, a.name, a.location, a.custodian, a.status], cells: [a.tag, name(a.name), a.location, a.custodian || "—", <Status key="s" s={a.status} />,
          <span key="a" className="flex gap-1.5">{a.status === "In store" ? <button type="button" className={solid} onClick={() => setMove(a)}>Allocate</button> : <button type="button" className={pill} onClick={() => setMove(a)}>Move</button>}{a.status === "In use" && <button type="button" className={pill} disabled={save.busy} onClick={() => void save.say(async () => { await post(`/inventory/assets/${a.id}/allocate`, { to_store: true }); return `${a.tag} is back in the store.`; })}>To store</button>}</span>] }))} />}
      <Modal open={!!move} title={move ? `${move.status === "In store" ? "Allocate" : "Move"} · ${move.name} ${move.tag}` : ""} onClose={() => setMove(null)}>{move && x && <MoveForm key={move.id} a={move} x={x} save={save} close={() => setMove(null)} />}</Modal>
    </div>
  );
}

export function WithStaff() {
  const { data: x, error, loading, reload } = useAssets();
  const save = useSave(reload);
  const held = x?.items.filter((a) => a.custodian && a.status !== "In store").sort((a, b) => a.custodian.localeCompare(b.custodian)) ?? [];
  return (
    <div data-report>
      <Head title="With Staff" subtitle="Assets held by individual staff members, such as laptops. Collect them back when staff leave." />
      <StepStrip active="allocation" />
      <Done text={save.done} />
      <ErrorBanner message={error || save.error} />
      <Loading on={loading && !x} />
      {x && <Table title="With staff" noun="assets" exportName="assets-with-staff" empty="No asset is with a staff member." head={["Staff", "Asset", "Serial", "Location", ""]}
        rows={held.map((a) => ({ key: a.id, find: `${a.custodian} ${a.name} ${a.tag} ${a.serial_no} ${a.location}`, out: [a.custodian, `${a.name} ${a.tag}`, a.serial_no, a.location], cells: [name(a.custodian), `${a.name} ${a.tag}`, a.serial_no || "—", a.location,
          <button key="b" type="button" className={pill} disabled={save.busy || a.status === "Under repair"} title={a.status === "Under repair" ? "Under repair: close the repair first" : undefined} onClick={() => void save.say(async () => { await post(`/inventory/assets/${a.id}/allocate`, { to_store: true }); return `${a.tag} collected back from ${a.custodian}.`; })}>Collect back</button>] }))} />}
    </div>
  );
}

export function MovementHistory() {
  const { data, error, loading } = useLoad(() => schoolFetch<{ tracking: boolean; items: { id: string; date: string; asset: string; from: string; to: string; by: string }[] }>("/inventory/assets/moves"), []);
  return (
    <div data-report>
      <Head title="Movement History" subtitle="Every allocation, move and return." />
      <StepStrip active="allocation" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && !data.tracking && <p className={`${note} mb-4`}>Recording moves needs a database update that has not been applied yet.</p>}
      {data && <Table title="Movement history" noun="moves" exportName="asset-movement-history" empty="No asset has moved yet." head={["Date", "Asset", "From", "To", "By"]}
        rows={data.items.map((m) => ({ key: m.id, find: `${m.asset} ${m.from} ${m.to} ${m.by}`, out: [day(m.date), m.asset, m.from, m.to, m.by], cells: [day(m.date), m.asset, m.from, m.to, m.by] }))} />}
    </div>
  );
}
