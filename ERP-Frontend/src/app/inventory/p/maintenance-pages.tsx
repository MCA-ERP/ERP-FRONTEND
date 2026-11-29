"use client";

import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head, redBtn } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { useStore } from "../context";
import type { Assets } from "./asset-pages";
import { Buttons, Done, Field, Status, StepStrip, Table, Tile, Tiles, day, input, inr, name, note, num, pill, post, solid, todayIst, useSave, type Save } from "./ui";

interface Repair { id: string; source: "Store" | "Help desk" | "Transport"; code: string; asset: string; location: string; details: string; due: string; raised_by: string; priority: string; vendor: string; status: string; cost: number | null }
interface Service { id: string; source: string; job: string; asset: string; vendor: string; every: string; last_done: string | null; due: string; status: string }
interface Upkeep { repairs: Repair[]; services: Service[]; totals: { open: number; progress: number; resolved: number; cost: number } }
const useUpkeep = () => useLoad(() => schoolFetch<Upkeep>("/inventory/maintenance"), []);
const ELSEWHERE = <span className="text-[11.5px] text-slate-500">Managed in Transport</span>;

// ═════════════ schedule ═════════════
const NEW_SERVICE = { job: "", asset: "", vendor: "", every: "", next_due: "" };
export function Schedule() {
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useUpkeep();
  const save = useSave(() => { reload(); refreshBadges(); });
  const [adding, setAdding] = useState(false); const [f, setF] = useState(NEW_SERVICE);
  const set = (k: keyof typeof NEW_SERVICE) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const every = (e: string) => (e ? `Every ${e.toLowerCase()}` : "Once");
  return (
    <div data-report>
      <Head title="Schedule" subtitle="Preventive maintenance on a schedule. Mark a job done and the next date is set." />
      <StepStrip active="maintenance" />
      <Done text={save.done} />
      <ErrorBanner message={error || (!adding ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && <>
        <Table title="Maintenance schedule" noun="jobs" exportName="maintenance-schedule" empty="Nothing is scheduled." filter={{ all: "All", options: ["Overdue", "Due soon", "Scheduled"] }} head={["Job", "Who does it", "Every", "Last done", "Next due", "Status", ""]}
          rows={x.services.map((s) => ({ key: s.id, group: s.status, find: `${s.job} ${s.asset} ${s.vendor} ${s.status} ${s.source}`, out: [s.job, s.vendor, every(s.every), day(s.last_done), day(s.due), s.status], cells: [name(s.job, s.asset), s.vendor || "—", every(s.every), day(s.last_done), <b key="d">{day(s.due)}</b>, <Status key="s" s={s.status} />,
            s.source === "Transport" ? <span key="t">{ELSEWHERE}</span> : <button key="d" type="button" className={s.status === "Scheduled" ? pill : solid} disabled={save.busy} onClick={() => void save.say(async () => { const r = await post<{ repeats: boolean }>(`/inventory/maintenance/services/${s.id}/done`); return r.repeats ? `${s.job} done. The next date has been set.` : `${s.job} marked done.`; })}>Mark done</button>] }))} />
        <div data-noprint="" className="mt-3 flex justify-end"><button type="button" className={pill} onClick={() => setAdding(true)}>Add job</button></div>
      </>}
      <Modal open={adding} title="Add to the schedule" onClose={() => setAdding(false)}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { await post("/inventory/maintenance/services", f); setF(NEW_SERVICE); return "Job added."; }).then((ok) => ok && setAdding(false)); }}>
          <ErrorBanner message={save.error} />
          <Field label="Job"><input className={input} required minLength={2} maxLength={120} placeholder="For example, AC service" value={f.job} onChange={set("job")} /></Field>
          <Field label="Asset"><input className={input} maxLength={120} value={f.asset} onChange={set("asset")} /></Field>
          <Field label="Who does it"><input className={input} maxLength={100} value={f.vendor} onChange={set("vendor")} /></Field>
          <Field label="Repeats every"><select className={input} value={f.every} onChange={set("every")}><option value="">Once</option>{["Month", "3 months", "6 months", "Year"].map((o) => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Next due"><WheelDatePicker className={input} required value={f.next_due} onChange={(e) => setF({ ...f, next_due: e.target.value })} /></Field>
          <Buttons><button type="button" className={pill} onClick={() => setAdding(false)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Add job</button></Buttons>
        </form>
      </Modal>
    </div>
  );
}

// ═════════════ repair requests ═════════════
const NEW_REPAIR = { asset_id: "", asset: "", location: "", details: "", priority: "Normal" };
function NewRepair({ save, close }: { save: Save; close: () => void }) {
  const assets = useLoad(() => schoolFetch<Assets>("/inventory/assets"), []);
  const [f, setF] = useState(NEW_REPAIR);
  const set = (k: keyof typeof NEW_REPAIR) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { const r = await post<{ code?: string }>("/inventory/maintenance/repairs", { ...f, asset_id: f.asset_id || null }); return `${r.code ?? "Repair request"} raised.`; }).then((ok) => ok && close()); }}>
      <ErrorBanner message={save.error || assets.error} />
      <Field label="Asset"><select className={input} value={f.asset_id} onChange={set("asset_id")}><option value="">Something not in the register</option>{assets.data?.items.map((a) => <option key={a.id} value={a.id}>{a.tag} · {a.name} · {a.location}</option>)}</select></Field>
      {!f.asset_id && <Field label="What needs repair"><input className={input} required minLength={2} maxLength={120} value={f.asset} onChange={set("asset")} /></Field>}
      <Field label="Location"><input className={input} maxLength={80} placeholder={f.asset_id ? "Where the asset is" : "For example, Class 7 B"} value={f.location} onChange={set("location")} /></Field>
      <Field label="Problem"><textarea className={`${input} min-h-[4.5rem]`} required minLength={3} maxLength={300} value={f.details} onChange={set("details")} /></Field>
      <Field label="Priority"><select className={input} value={f.priority} onChange={set("priority")}><option>Normal</option><option>Urgent</option></select></Field>
      <Buttons><button type="button" className={pill} onClick={close}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Raise request</button></Buttons>
    </form>
  );
}
export function RepairRequests() {
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useUpkeep();
  const save = useSave(() => { reload(); refreshBadges(); });
  const suppliers = useLoad(() => schoolFetch<{ items: { id: string; name: string; status: string }[] }>("/inventory/suppliers"), []);
  const [adding, setAdding] = useState(false);
  const [assign, setAssign] = useState<Repair | null>(null); const [vendor, setVendor] = useState("");
  const [closing, setClosing] = useState<Repair | null>(null); const [cost, setCost] = useState("");
  const dialog = adding || assign || closing;
  const since = new Date(`${todayIst().slice(0, 7)}-01T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return (
    <div data-report>
      <Head title="Repair Requests" subtitle="Repair requests from staff. Assign a supplier or technician, then close with the cost." action={<button type="button" className={redBtn} onClick={() => setAdding(true)}>New repair request</button>} />
      <StepStrip active="maintenance" />
      <Done text={save.done} />
      <ErrorBanner message={error || (!dialog ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <Tiles>
          <Tile label="Open" value={num(x.totals.open)} sub="Not yet assigned" />
          <Tile tone="amber" label="In progress" value={num(x.totals.progress)} sub="With a technician" />
          <Tile tone="green" label="Resolved this month" value={num(x.totals.resolved)} sub={`Since ${since}`} />
          <Tile label="Repair cost" value={inr(x.totals.cost)} sub="Closed tickets" />
        </Tiles>
        <Table title="Repair requests" noun="requests" exportName="repair-requests" empty="No repair requests yet." filter={{ all: "All", options: ["Open", "In progress", "Resolved"] }} head={["Ticket", "Asset", "Problem", "Raised", "Priority", "Assigned to", "Status", ""]}
          rows={x.repairs.map((r) => ({ key: r.id, group: r.status, find: `${r.code} ${r.asset} ${r.location} ${r.details} ${r.raised_by} ${r.vendor} ${r.status}`, out: [r.code, r.asset, r.details, day(r.due), r.priority, r.vendor, r.cost ? `${r.status} · ${r.cost}` : r.status],
            cells: [r.code || "—", name(r.asset, r.location), r.details || "—", <span key="d">{day(r.due)}{r.raised_by && <span className="block text-[11px] text-slate-500">{r.raised_by}</span>}</span>, <Status key="p" s={r.priority} />, r.vendor || "—",
              <span key="s" className="inline-flex flex-wrap items-center gap-1.5"><Status s={r.status} />{r.status === "Resolved" && r.cost !== null && <span className="text-[11.5px] text-slate-600">{inr(r.cost)}</span>}</span>,
              r.source === "Transport" ? <span key="t">{ELSEWHERE}</span> : r.status === "Open" ? <button key="a" type="button" className={solid} onClick={() => { setVendor(""); setAssign(r); }}>Assign</button> : r.status === "In progress" ? <button key="c" type="button" className={solid} onClick={() => { setCost(""); setClosing(r); }}>Close</button> : null] }))} />
      </div>}
      <Modal open={adding} title="New repair request" onClose={() => setAdding(false)}>{adding && <NewRepair save={save} close={() => setAdding(false)} />}</Modal>
      <Modal open={!!assign} title={assign ? `Assign · ${assign.code} ${assign.asset}` : ""} onClose={() => setAssign(null)}>
        {assign && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { await post(assign.source === "Help desk" ? `/inventory/maintenance/tickets/${assign.id}` : `/inventory/maintenance/repairs/${assign.id}/assign`, { vendor }); return `${assign.asset} assigned to ${vendor}.`; }).then((ok) => ok && setAssign(null)); }}>
          <ErrorBanner message={save.error} />
          <Field label="Supplier or technician"><input className={input} list="repair-vendors" required minLength={2} maxLength={100} value={vendor} onChange={(e) => setVendor(e.target.value)} /><datalist id="repair-vendors">{suppliers.data?.items.filter((s) => s.status === "Active").map((s) => <option key={s.id} value={s.name} />)}</datalist></Field>
          {assign.source === "Help desk" && <p className="text-[12px] text-slate-500">The person who asked sees the request as in progress.</p>}
          <Buttons><button type="button" className={pill} onClick={() => setAssign(null)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Assign</button></Buttons>
        </form>}
      </Modal>
      <Modal open={!!closing} title={closing ? `Close · ${closing.code} ${closing.asset}` : ""} onClose={() => setClosing(null)}>
        {closing && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { const r = await post<{ billed: boolean }>(`/inventory/maintenance/repairs/${closing.id}/close`, { cost: Number(cost) }); return `${closing.asset} repair closed.${Number(cost) > 0 ? (r.billed ? " The cost has gone to Fee & Finance for payment." : " The cost could not be sent to Fee & Finance: tell the accountant.") : ""}`; }).then((ok) => ok && setClosing(null)); }}>
          <ErrorBanner message={save.error} />
          <Field label="Repair cost (₹)"><input className={input} type="number" min={0} required placeholder="0 if covered by warranty or a contract" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
          <p className="text-[12px] text-slate-500">A cost above 0 goes to Fee &amp; Finance › Expenses for the accountant to pay.</p>
          <Buttons><button type="button" className={pill} onClick={() => setClosing(null)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Close repair</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ contracts ═════════════
interface Contract { id: string; code: string; vendor: string; covers: string; starts_on: string; ends_on: string; value: number; status: string }
const NEW_CONTRACT = { vendor: "", covers: "", starts_on: "", ends_on: "", value: "", send_bill: true };
const SendBill = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => <label className="flex items-center gap-2 text-[12.5px] text-slate-800"><input type="checkbox" className="accent-[#0294CE]" checked={on} onChange={(e) => set(e.target.checked)} />Send the value to Fee &amp; Finance for payment</label>;
export function Contracts() {
  const { refreshBadges } = useStore();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ tracking: boolean; items: Contract[] }>("/inventory/contracts"), []);
  const save = useSave(() => { reload(); refreshBadges(); });
  const [adding, setAdding] = useState(false); const [f, setF] = useState(NEW_CONTRACT);
  const [renew, setRenew] = useState<Contract | null>(null); const [r, setR] = useState({ ends_on: "", value: "", send_bill: true });
  const begin = (c: Contract) => { const next = new Date(`${c.ends_on}T00:00:00Z`); next.setUTCFullYear(next.getUTCFullYear() + 1); setR({ ends_on: next.toISOString().slice(0, 10), value: String(c.value), send_bill: true }); setRenew(c); };
  const sent = (billed: boolean, asked: boolean) => (asked ? (billed ? " The value has gone to Fee & Finance." : " The value could not be sent to Fee & Finance: tell the accountant.") : "");
  return (
    <div data-report>
      <Head title="Contracts" subtitle="Annual maintenance contracts and their renewal dates." />
      <StepStrip active="maintenance" />
      <Done text={save.done} />
      <ErrorBanner message={error || (!adding && !renew ? save.error : "")} />
      <Loading on={loading && !x} />
      {x && !x.tracking && <p className={`${note} mb-4`}>Contracts need a database update that has not been applied yet.</p>}
      {x && <>
        <Table search={false} title="Maintenance contracts" noun="contracts" exportName="maintenance-contracts" empty="No contracts yet." head={["Contract", "Vendor", "Covers", "Period", "Value", "Status", ""]}
          rows={x.items.map((c) => ({ key: c.id, find: `${c.code} ${c.vendor} ${c.covers}`, out: [c.code, c.vendor, c.covers, `${day(c.starts_on)} – ${day(c.ends_on)}`, c.value, c.status], cells: [c.code, name(c.vendor), c.covers, `${day(c.starts_on)} – ${day(c.ends_on)}`, inr(c.value), <Status key="s" s={c.status} />,
            ["Expiring", "Expired"].includes(c.status) ? <button key="r" type="button" className={solid} onClick={() => begin(c)}>Renew</button> : null] }))} />
        <div data-noprint="" className="mt-3 flex justify-end"><button type="button" className={pill} disabled={!x.tracking} onClick={() => setAdding(true)}>Add contract</button></div>
      </>}
      <Modal open={adding} title="Add a contract" onClose={() => setAdding(false)}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { const a = await post<{ code: string; billed: boolean }>("/inventory/contracts", { ...f, value: Number(f.value) }); setF(NEW_CONTRACT); return `${a.code} added.${sent(a.billed, f.send_bill && Number(f.value) > 0)}`; }).then((ok) => ok && setAdding(false)); }}>
          <ErrorBanner message={save.error} />
          <Field label="Vendor"><input className={input} required minLength={2} maxLength={120} value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} /></Field>
          <Field label="Covers"><input className={input} required minLength={2} maxLength={200} placeholder="For example, Split ACs (3) · 4 services a year" value={f.covers} onChange={(e) => setF({ ...f, covers: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="From"><WheelDatePicker className={input} required value={f.starts_on} onChange={(e) => setF({ ...f, starts_on: e.target.value })} /></Field>
            <Field label="To"><WheelDatePicker className={input} required min={f.starts_on || undefined} value={f.ends_on} onChange={(e) => setF({ ...f, ends_on: e.target.value })} /></Field>
          </div>
          <Field label="Value (₹)"><input className={input} type="number" min={0} required value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
          <SendBill on={f.send_bill} set={(v) => setF({ ...f, send_bill: v })} />
          <Buttons><button type="button" className={pill} onClick={() => setAdding(false)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Add contract</button></Buttons>
        </form>
      </Modal>
      <Modal open={!!renew} title={renew ? `Renew · ${renew.code} ${renew.vendor}` : ""} onClose={() => setRenew(null)}>
        {renew && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save.say(async () => { const a = await post<{ code: string; billed: boolean }>(`/inventory/contracts/${renew.id}/renew`, { ends_on: r.ends_on, value: Number(r.value), send_bill: r.send_bill }); return `Renewed as ${a.code}.${sent(a.billed, r.send_bill && Number(r.value) > 0)}`; }).then((ok) => ok && setRenew(null)); }}>
          <ErrorBanner message={save.error} />
          <p className="text-[13px] text-slate-600">{renew.covers}. The new contract starts the day after {day(renew.ends_on)}.</p>
          <Field label="Runs until"><WheelDatePicker className={input} required min={renew.ends_on} value={r.ends_on} onChange={(e) => setR({ ...r, ends_on: e.target.value })} /></Field>
          <Field label="Value (₹)"><input className={input} type="number" min={0} required value={r.value} onChange={(e) => setR({ ...r, value: e.target.value })} /></Field>
          <SendBill on={r.send_bill} set={(v) => setR({ ...r, send_bill: v })} />
          <Buttons><button type="button" className={pill} onClick={() => setRenew(null)}>Cancel</button><button type="submit" className={solid} disabled={save.busy}>Renew</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}
