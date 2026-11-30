"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner } from "@/components/admin/ui";
import { AddButton, FormDialog, useCan } from "./form";
import { AMBER, BLUE, Empty, Grid, Note, Page, Status, Table, Tile, blueBtn, cell, dmy, money, num, pc, pillBtn } from "./ui";

// ═════════════ shared services ═════════════
interface Service { id: string; title: string; yearly_cost: number; yearly_saving: number; basis: string; shares: (number | null)[] }
interface Services { columns: string[]; items: Service[]; bases: string[]; tiles: { cost: number; share_pct: number | null; saving: number; year: string } }
export function SharedServicesPage() {
  const can = useCan()("services");
  const [edit, setEdit] = useState<Partial<Service> | null>(null);
  return (
    <Page<Services> path="/management/shared-services">
      {(d, reload) => {
        const totals = d.columns.map((_, i) => d.items.reduce((n, s) => n + (s.shares[i] ?? 0), 0));
        const total = d.items.length ? [[cell("Total"), cell(d.tiles.cost, money(d.tiles.cost)), cell(""), ...totals.map((t) => cell(t, money(t)))]] : [];
        return (
          <>
            <Grid min={220}>
              <Tile label="Shared services cost" value={money(d.tiles.cost)} sub={d.tiles.year ? `${d.tiles.year} budget` : "A year"} bg={BLUE} />
              <Tile label="Share of group spending" value={pc(d.tiles.share_pct)} sub={d.tiles.share_pct === null ? "No accounts yet" : undefined} bg={BLUE} />
              <Tile label="Saved against running separately" value={`${money(d.tiles.saving)} a year`} sub="Estimate" bg={BLUE} />
              <Tile label="Charged monthly" value="No" sub="Not posted to any school's accounts" bg={BLUE} />
            </Grid>
            <div className="mt-5">
              {can && <AddButton label="+ Add service" onClick={() => setEdit({})} />}
              <Table title="How shared costs are charged" search={false} head={["Service", "Yearly cost", "Charged by", ...d.columns]}
                rows={[...d.items.map((s) => [cell(s.title), cell(s.yearly_cost, money(s.yearly_cost)), cell(s.basis), ...s.shares.map((v) => cell(v, v === null ? "—" : money(v)))]), ...total]}
                actions={can ? [...d.items.map((s) => <button key={s.id} type="button" className={pillBtn} onClick={() => setEdit(s)}>Edit</button>), null] : undefined}
                empty="No shared services yet." />
            </div>
            {edit && <FormDialog title={edit.id ? "Edit service" : "Add service"} path="/management/shared-services" extra={edit.id ? { id: edit.id } : undefined} deletePath={edit.id ? `/management/shared-services/${edit.id}` : undefined}
              start={{ yearly_saving: 0, basis: "Students", ...edit, shares: undefined }} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }}
              inputs={[{ k: "title", label: "Service" }, { k: "basis", label: "Charged by", type: "select", options: d.bases.map((b): [string, string] => [b, b]) }, { k: "yearly_cost", label: "Yearly cost (₹)", type: "number" }, { k: "yearly_saving", label: "Estimated saving a year (₹)", type: "number" }]} />}
          </>
        );
      }}
    </Page>
  );
}

// ═════════════ central procurement ═════════════
interface Contract { id: string; category: string; vendor: string; covers: string; value_year: number; saving_pct: number; valid_until: string; renewal_started_on: string | null }
interface Contracts { covers: string[]; items: Contract[]; tiles: { count: number; value: number; saving_pct: number | null; due: number } }
export function ProcurementPage() {
  const can = useCan()("contracts");
  const [edit, setEdit] = useState<Partial<Contract> | null>(null);
  const [error, setError] = useState("");
  return (
    <Page<Contracts> path="/management/contracts">
      {(d, reload) => {
        const renew = async (id: string) => {
          setError("");
          try { await schoolFetch(`/management/contracts/${id}/renew`, json("POST", {})); reload(); }
          catch (e) { setError(e instanceof Error ? e.message : "That did not work."); }
        };
        return (
          <>
            <ErrorBanner message={error} />
            <Grid min={220}>
              <Tile label="Group contracts" value={d.tiles.count} bg={BLUE} />
              <Tile label="Spend under contract" value={money(d.tiles.value)} sub="A year" bg={BLUE} />
              <Tile label="Average saving" value={pc(d.tiles.saving_pct)} sub="Against separate prices" bg={BLUE} />
              <Tile label="Renewals due in 6 months" value={d.tiles.due} bg={AMBER} tone="text-[#8a5a0b]" />
            </Grid>
            <div className="mt-5">
              {can && <AddButton label="+ Add contract" onClick={() => setEdit({})} />}
              <Table title="Group contracts" noun="contracts" head={["Category", "Vendor", "Covers", "Value a year", "Saving", "Valid until"]}
                rows={d.items.map((c) => [cell(c.category), cell(c.vendor), cell(c.covers), cell(c.value_year, money(c.value_year)), cell(c.saving_pct, `${c.saving_pct}%`), cell(c.valid_until, dmy(c.valid_until))])}
                actions={can ? d.items.map((c) => (
                  <span key={c.id} className="flex justify-end gap-2">
                    {c.renewal_started_on ? <span className="self-center text-[11.5px] text-slate-500">Renewal started {dmy(c.renewal_started_on)}</span> : <button type="button" className={pillBtn} onClick={() => void renew(c.id)}>Start renewal</button>}
                    <button type="button" className={pillBtn} onClick={() => setEdit(c)}>Edit</button>
                  </span>)) : undefined}
                empty="No group contracts yet." />
            </div>
            {edit && <FormDialog title={edit.id ? "Edit contract" : "Add contract"} path="/management/contracts" extra={edit.id ? { id: edit.id } : undefined} deletePath={edit.id ? `/management/contracts/${edit.id}` : undefined}
              start={{ covers: "All institutions", saving_pct: 0, ...edit }} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }}
              inputs={[
                { k: "category", label: "Category" }, { k: "vendor", label: "Vendor", hint: "Added to each covered school's supplier list" },
                { k: "covers", label: "Covers", type: "select", options: d.covers.map((c): [string, string] => [c, c]) }, { k: "value_year", label: "Value a year (₹)", type: "number" },
                { k: "saving_pct", label: "Saving (%)", type: "number" }, { k: "valid_until", label: "Valid until", type: "date" },
              ]} />}
          </>
        );
      }}
    </Page>
  );
}

// ═════════════ approval matrix ═════════════
interface Matrix { approvers: string[]; saved_at: string | null; rows: { key: string; label: string; first: string; final: string }[] }
export function MatrixPage() {
  return <Page<Matrix> path="/management/approval-matrix">{(d, reload) => <MatrixForm key={d.saved_at ?? "new"} d={d} reload={reload} />}</Page>;
}
function MatrixForm({ d, reload }: { d: Matrix; reload: () => void }) {
  const can = useCan()("matrix");
  const [rows, setRows] = useState(d.rows); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [done, setDone] = useState("");
  const save = async () => {
    setBusy(true); setError(""); setDone("");
    try { const r = await schoolFetch<{ told: string[] }>("/management/approval-matrix", json("POST", { rows: rows.map(({ key, first, final }) => ({ key, first, final })) })); setDone(`Saved. Told through the help desk: ${r.told.join(", ") || "no school"}.`); reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "That did not work."); }
    setBusy(false);
  };
  const pick = (n: number, k: "first" | "final") => (
    <select aria-label={`${k === "first" ? "First" : "Final"} approval, ${rows[n].label}`} disabled={!can} value={rows[n][k]} onChange={(e) => setRows(rows.map((r, i) => (i === n ? { ...r, [k]: e.target.value } : r)))} className="w-52 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[13px]">
      {d.approvers.map((a) => <option key={a}>{a}</option>)}
    </select>
  );
  return (
    <>
      <ErrorBanner message={error} />
      {done && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</p>}
      <Panel title="Approval matrix" sub="Applies to purchases, expenses, claims and concessions">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[#f3f9fd]"><tr>{["Amount or type", "First approval", "Final approval"].map((h) => <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{rows.map((r, n) => <tr key={r.key}><td className="px-4 py-3 font-semibold text-slate-900">{r.label}</td><td className="px-4 py-2">{pick(n, "first")}</td><td className="px-4 py-2">{pick(n, "final")}</td></tr>)}</tbody>
          </table>
        </div>
        {can && <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4"><span className="text-[12px] text-slate-500">{d.saved_at ? `Last saved ${dmy(d.saved_at)}` : "Not saved yet"}</span><button type="button" disabled={busy} className={`${blueBtn} !px-5 !py-2 !text-[13px]`} onClick={() => void save()}>{busy ? "Saving…" : "Save matrix"}</button></div>}
      </Panel>
    </>
  );
}

// ═════════════ institution targets ═════════════
interface Cell_ { key: "students" | "fees_pct" | "result_pct" | "surplus_pct"; actual: number | null; target: number | null; met: boolean | null }
interface Targets { year: string; items: { name: string; code: string; cells: Cell_[]; met: number; of: number }[] }
export function TargetsPage() {
  const can = useCan()("targets");
  const [edit, setEdit] = useState<Targets["items"][number] | null>(null);
  return (
    <Page<Targets> path="/management/targets">
      {(d, reload) => !d.items.length ? <Empty title="No institution yet" note="Targets appear once schools are in the group." /> : (
        <>
          <Table title={`Institution targets${d.year ? ` ${d.year}` : ""}`} noun="institutions" head={["Institution", "Students", "Fees collected %", "Results", "Surplus %", "Overall"]}
            rows={d.items.map((i) => [
              cell(i.code, <span title={i.name}>{i.code}</span>),
              ...i.cells.map((c) => cell(c.actual, <span className="whitespace-nowrap">{c.met === null ? <span>{num(c.actual)}</span> : <Chip tone={c.met ? "good" : "warn"}>{num(c.actual)}</Chip>}<span className="text-slate-500"> / {c.target === null ? "—" : num(c.target)}</span></span>)),
              cell(i.of ? `${i.met} of ${i.of}` : "", i.of ? <span className="flex items-center gap-2"><Status status={i.met === i.of ? "On track" : "Behind"} /><span className="text-[12.5px]">{i.met} of {i.of}</span></span> : "No targets set"),
            ])}
            actions={can ? d.items.map((i) => <button key={i.name} type="button" className={pillBtn} onClick={() => setEdit(i)}>{i.of ? "Edit targets" : "Set targets"}</button>) : undefined} />
          <Note>Students, fee collection, latest exam pass rate and surplus come from the schools&apos; own records.</Note>
          {edit && <FormDialog title={`Targets · ${edit.name}`} path="/management/targets" extra={{ institution_name: edit.name }} start={Object.fromEntries(edit.cells.map((c) => [c.key, c.target]))} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }}
            inputs={[{ k: "students", label: "Students", type: "number", optional: true }, { k: "fees_pct", label: "Fees collected (%)", type: "number", optional: true }, { k: "result_pct", label: "Results (pass %)", type: "number", optional: true }, { k: "surplus_pct", label: "Surplus (%)", type: "number", optional: true }]} />}
        </>
      )}
    </Page>
  );
}
