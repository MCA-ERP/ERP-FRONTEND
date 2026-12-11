"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { Buttons, Done, Field, FormPanel, Grid, Stars, Status, StepStrip, Table, day, input, inr, name, num, pill, post, solid, useFind, useSave, type Save } from "./ui";

interface Supplier {
  id: string; code: string; name: string; supplies: string; gstin: string; contact: string; contact_person: string; payment_terms: string; status: string; orders: number;
  order_list: { id: string; code: string; raised_on: string; summary: string; amount: number; status: string }[];
  pan: string; account_last4: string; bank_details: boolean; ifsc: string; msme: string; rating: number | null; gst_ok: boolean; pan_ok: boolean; bank_status: string; vendor_status: string;
}
const useSuppliers = () => useLoad(() => schoolFetch<{ items: Supplier[] }>("/inventory/suppliers"), []);
const action = (id: string, what: string) => post(`/inventory/suppliers/${id}/action`, { action: what });

/** The vendor's checks: the details they rest on, edited here, and whether the supplier is in use. */
function VendorDialog({ s, save, close }: { s: Supplier; save: Save; close: () => void }) {
  const [f, setF] = useState({ pan: s.pan, bank_account: "", ifsc: s.ifsc, msme: s.msme, rating: s.rating === null ? "" : String(s.rating) });
  const submit = () => void save.say(async () => {
    // only what changed is sent, so an untouched bank account keeps its check
    const body = { ...(f.pan !== s.pan ? { pan: f.pan } : {}), ...(f.bank_account ? { bank_account: f.bank_account } : {}), ...(f.ifsc !== s.ifsc ? { ifsc: f.ifsc } : {}), ...(f.msme !== s.msme ? { msme: f.msme } : {}), ...(f.rating !== (s.rating === null ? "" : String(s.rating)) ? { rating: f.rating ? Number(f.rating) : null } : {}) };
    if (!Object.keys(body).length) throw new Error("Nothing has changed.");
    await schoolFetch(`/inventory/suppliers/${s.id}/details`, json("PUT", body));
    return `${s.name} updated.`;
  }).then((ok) => ok && close());
  const toggle = () => void save.say(async () => { const status = s.status === "Active" ? "Inactive" : "Active"; await schoolFetch(`/inventory/suppliers/${s.id}`, json("PATCH", { status })); return `${s.name} is now ${status.toLowerCase()}.`; }).then((ok) => ok && close());
  const reinstate = () => void save.say(async () => { await action(s.id, "reinstate"); return `${s.name} is back to pending checks.`; }).then((ok) => ok && close());
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <ErrorBanner message={save.error} />
      <dl><Row k="GSTIN" v={s.gstin ? `${s.gstin}${s.gst_ok ? "" : " (not valid)"}` : "—"} /><Row k="Bank account" v={s.account_last4 ? `Ends ${s.account_last4} · ${s.bank_status}` : "—"} /><Row k="Checks" v={s.vendor_status} /></dl>
      <Grid>
        <Field label="PAN" className="sm:col-span-2"><input className={input} maxLength={10} pattern="[A-Z]{5}[0-9]{4}[A-Z]" title="PAN looks like ABCDE1234F: 5 letters, 4 digits, 1 letter" value={f.pan} onChange={(e) => setF({ ...f, pan: e.target.value.toUpperCase() })} /></Field>
        <Field label="IFSC" className="sm:col-span-2"><input className={input} maxLength={11} pattern="[A-Z]{4}0[A-Z0-9]{6}" title="IFSC has 11 characters, like SBIN0001234" value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} /></Field>
        <Field label="New account number" className="sm:col-span-2"><input className={input} inputMode="numeric" autoComplete="off" maxLength={20} pattern="[0-9]{6,20}" title="Account numbers are 6 to 20 digits" placeholder="Leave empty to keep" value={f.bank_account} onChange={(e) => setF({ ...f, bank_account: e.target.value })} /></Field>
        <Field label="MSME registration" className="sm:col-span-2"><input className={input} maxLength={30} value={f.msme} onChange={(e) => setF({ ...f, msme: e.target.value })} /></Field>
        <Field label="Store team's rating (1 to 5)" className="sm:col-span-2"><input className={input} type="number" min={1} max={5} step={0.1} value={f.rating} onChange={(e) => setF({ ...f, rating: e.target.value })} /></Field>
      </Grid>
      <p className="text-[12px] text-slate-500">Changing the account number or IFSC asks for the bank check again.</p>
      <Buttons><button type="button" className={pill} onClick={close}>Close</button>{["Rejected", "Blacklisted"].includes(s.vendor_status) && <button type="button" className={pill} disabled={save.busy} onClick={reinstate}>Reinstate</button>}<button type="button" className={pill} disabled={save.busy} onClick={toggle}>{s.status === "Active" ? "Make inactive" : "Make active"}</button><button type="submit" className={solid} disabled={save.busy}>Save details</button></Buttons>
    </form>
  );
}

// ═════════════ suppliers ═════════════
export function Suppliers() {
  const find = useFind();
  const { data, error, loading } = useSuppliers();
  const [open, setOpen] = useState<Supplier | null>(null);
  return (
    <div data-report>
      <Head title="Suppliers" subtitle="Approved suppliers with contacts, GSTIN, payment terms and rating." />
      <StepStrip active="suppliers" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table initialSearch={find} title="Suppliers" noun="suppliers" exportName="suppliers" empty="No suppliers yet. Add one under Add Supplier." head={["Code", "Supplier", "Contact", "GSTIN", "Terms", "Rating", "Orders", ""]}
        rows={data.items.map((s) => ({ key: s.id, find: `${s.code} ${s.name} ${s.supplies} ${s.contact_person} ${s.contact} ${s.gstin}`, out: [s.code, s.name, [s.contact_person, s.contact].filter(Boolean).join(" · "), s.gstin, s.payment_terms, s.rating ?? "—", s.orders],
          cells: [s.code || "—", name(s.name, s.supplies), name(s.contact_person || s.contact || "—", s.contact_person ? s.contact : ""), s.gstin || "—", s.payment_terms || "—", s.rating === null ? "—" : `★ ${s.rating.toFixed(1)}`, num(s.orders), <button key="b" type="button" className={pill} onClick={() => setOpen(s)}>Orders</button>] }))} />}
      <Modal open={!!open} title={open ? `Orders · ${open.name}` : ""} onClose={() => setOpen(null)}>
        {open && <div className="space-y-3">
          {open.order_list.length ? <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto">{open.order_list.map((o) => <li key={o.id} className="flex items-center gap-3 py-2 text-[13px]"><span className="flex-1">{name(`${o.code} · ${day(o.raised_on)}`, o.summary)}</span><b>{inr(o.amount)}</b><Status s={o.status} /></li>)}</ul> : <p className="text-[13px] text-slate-500">No orders raised on this supplier yet.</p>}
          <Buttons><button type="button" className={solid} onClick={() => setOpen(null)}>Close</button></Buttons>
        </div>}
      </Modal>
    </div>
  );
}

const NEW_SUPPLIER = { name: "", supplies: "", contact_person: "", contact: "", gstin: "", payment_terms: "30 days" };
export function AddSupplier() {
  const [f, setF] = useState(NEW_SUPPLIER);
  const save = useSave(() => undefined);
  const set = (k: keyof typeof NEW_SUPPLIER) => (e: { target: { value: string } }) => setF({ ...f, [k]: k === "gstin" ? e.target.value.toUpperCase() : e.target.value });
  return (
    <div>
      <Head title="Add Supplier" subtitle="Add a supplier. Their GSTIN is checked before their first order." />
      <StepStrip active="suppliers" />
      <FormPanel title="New supplier" save={save} button="Add supplier" onSubmit={() => void save.say(async () => { await post("/inventory/suppliers", f); const added = f.name; setF(NEW_SUPPLIER); return `${added} added. Complete their checks under Vendor Management.`; })}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Supplier name"><input className={input} required minLength={2} maxLength={120} value={f.name} onChange={set("name")} /></Field>
          <Field label="Supplies"><input className={input} maxLength={160} placeholder="What they supply" value={f.supplies} onChange={set("supplies")} /></Field>
          <Field label="Contact person"><input className={input} maxLength={80} value={f.contact_person} onChange={set("contact_person")} /></Field>
          <Field label="Mobile"><input className={input} type="tel" maxLength={40} placeholder="+91" value={f.contact} onChange={set("contact")} /></Field>
          <Field label="GSTIN"><input className={input} maxLength={15} pattern="[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]" title="GSTIN has 15 characters, like 36ABCDE1234F1Z5" placeholder="36…" value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} /></Field>
          <Field label="Payment terms"><select className={input} value={f.payment_terms} onChange={set("payment_terms")}>{["30 days", "15 days", "45 days", "On delivery", "Advance 50%"].map((t) => <option key={t}>{t}</option>)}</select></Field>
        </div>
      </FormPanel>
    </div>
  );
}

// ═════════════ vendor management ═════════════
const Mark = ({ ok, text }: { ok: boolean; text?: string }) => <Chip tone={ok ? "good" : "bad"}>{ok ? `✓${text ? ` ${text}` : ""}` : `✗${text ? ` ${text}` : ""}`}</Chip>;
export function Onboarding() {
  const { data, error, loading, reload } = useSuppliers();
  const save = useSave(reload);
  const [edit, setEdit] = useState<Supplier | null>(null);
  const [ask, setAsk] = useState<{ s: Supplier; what: "bank_check" | "reject" } | null>(null);
  const run = (s: Supplier, what: string, done: string) => void save.say(async () => { await action(s.id, what); return done; }).then((ok) => ok && setAsk(null));
  const next = (s: Supplier) => {
    if (s.vendor_status !== "Pending checks") return null;
    if (!s.gst_ok || !s.pan_ok) return <button type="button" className={pill} onClick={() => setAsk({ s, what: "reject" })}>Reject</button>;
    if (s.bank_status !== "Verified") return s.bank_details ? <button type="button" className={solid} onClick={() => setAsk({ s, what: "bank_check" })}>Run bank check</button> : <button type="button" className={pill} onClick={() => setEdit(s)}>Add bank details</button>;
    return <button type="button" className={solid} disabled={save.busy} onClick={() => run(s, "verify", `${s.name} verified.`)}>Verify</button>;
  };
  return (
    <div data-report>
      <Head title="Onboarding and Checks" subtitle="New vendors are checked before their first order: GSTIN, PAN, bank account (confirm a ₹1 test transfer), MSME status and documents." />
      <Done text={save.done} />
      <ErrorBanner message={error || (!ask && !edit ? save.error : "")} />
      <Loading on={loading && !data} />
      {data && <Table title="Vendor onboarding" noun="vendors" exportName="vendor-onboarding" empty="No suppliers yet." head={["Vendor", "GSTIN", "PAN", "Bank account", "MSME", "Status", ""]}
        rows={data.items.map((s) => ({ key: s.id, find: `${s.name} ${s.supplies} ${s.gstin} ${s.msme} ${s.vendor_status}`, out: [s.name, s.gstin || "—", s.pan_ok ? "Valid" : "Not valid", s.bank_status, s.msme || "—", s.vendor_status],
          cells: [<button key="n" type="button" className="text-left hover:underline" onClick={() => setEdit(s)}>{name(s.name, s.supplies)}</button>, s.gst_ok ? <span key="g" className="inline-flex items-center gap-1.5">{s.gstin}<Mark ok /></span> : <Mark key="g" ok={false} text="Not valid" />, <Mark key="p" ok={s.pan_ok} />,
            s.bank_status === "Verified" ? <Mark key="b" ok text="Verified" /> : <Chip key="b" tone="bad">Pending</Chip>, s.msme || "—", <Status key="s" s={s.vendor_status} />, <span key="a">{next(s)}</span>] }))} />}
      <Modal open={!!edit} title={edit?.name ?? ""} onClose={() => setEdit(null)}>{edit && <VendorDialog key={edit.id} s={edit} save={save} close={() => setEdit(null)} />}</Modal>
      <Modal open={!!ask} title={ask ? `${ask.what === "reject" ? "Reject" : "Bank check"} · ${ask.s.name}` : ""} onClose={() => setAsk(null)}>
        {ask && <div className="space-y-3">
          <ErrorBanner message={save.error} />
          <p className="text-[13px] text-slate-700">{ask.what === "reject" ? "The vendor cannot be asked for quotations until reinstated." : `Send ₹1 to the account ending ${ask.s.account_last4} (IFSC ${ask.s.ifsc}) and confirm with the vendor that it arrived. The portal does not send money. Mark the account verified only after that.`}</p>
          <Buttons><button type="button" className={pill} onClick={() => setAsk(null)}>Cancel</button><button type="button" className={solid} disabled={save.busy} onClick={() => run(ask.s, ask.what, ask.what === "reject" ? `${ask.s.name} rejected.` : `${ask.s.name}: bank account marked verified.`)}>{ask.what === "reject" ? "Reject vendor" : "It arrived · mark verified"}</button></Buttons>
        </div>}
      </Modal>
    </div>
  );
}

interface Score { id: string; name: string; on_time: number | null; rejected: number | null; price_index: number | null; rating: number | null; status: string }
const pct = (n: number | null) => (n === null ? "—" : `${n}%`);
export function Scorecards() {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Score[] }>("/inventory/suppliers/scorecards"), []);
  const save = useSave(reload);
  const [ask, setAsk] = useState<Score | null>(null);
  return (
    <div data-report>
      <Head title="Scorecards" subtitle="How each vendor performed over the last 12 months: delivered on time, goods rejected on receipt, price against the market (100 = market rate) and the store team's rating." />
      <Done text={save.done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Vendor scorecards" noun="vendors" exportName="vendor-scorecards" empty="No suppliers yet." head={["Vendor", "On time", "Rejected", "Price index", "Rating", "Status", ""]}
        rows={data.items.map((s) => ({ key: s.id, find: `${s.name} ${s.status}`, out: [s.name, pct(s.on_time), pct(s.rejected), s.price_index ?? "—", s.rating ?? "—", s.status],
          cells: [name(s.name), pct(s.on_time), pct(s.rejected), <span key="p" className={(s.price_index ?? 0) > 105 ? "text-[#8a5a0b]" : ""}>{s.price_index ?? "—"}</span>, <Stars key="r" n={s.rating} />, <Status key="s" s={s.status} />,
            s.status !== "Blacklisted" && (s.status === "At risk" || (s.rating !== null && s.rating < 4)) ? <button key="b" type="button" className={pill} onClick={() => setAsk(s)}>Blacklist</button> : null] }))} />}
      <Modal open={!!ask} title={ask ? `Blacklist · ${ask.name}` : ""} onClose={() => setAsk(null)}>
        {ask && <div className="space-y-3">
          <ErrorBanner message={save.error} />
          <p className="text-[13px] text-slate-700">A blacklisted vendor cannot be asked for quotations. They can be reinstated from Onboarding and Checks.</p>
          <Buttons><button type="button" className={pill} onClick={() => setAsk(null)}>Cancel</button><button type="button" className={solid} disabled={save.busy} onClick={() => void save.say(async () => { await action(ask.id, "blacklist"); return `${ask.name} blacklisted.`; }).then((ok) => ok && setAsk(null))}>Blacklist vendor</button></Buttons>
        </div>}
      </Modal>
    </div>
  );
}
