"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, Field, inputCls } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { useCan } from "./form";
import { Note, Page, Status, Table, blueBtn, cell, dmy } from "./ui";

// ═════════════ staff movement ═════════════
interface Move { id: string; staff_name: string; role_title: string; from: string; to: string; move_type: string; from_date: string; status: string }
interface Moves { schools: { id: string; label: string }[]; types: string[]; items: Move[] }
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export function StaffMovementPage() {
  const can = useCan()("moves");
  const [error, setError] = useState("");
  return (
    <Page<Moves> path="/management/staff-moves">
      {(d, reload) => {
        const approve = async (id: string) => {
          setError("");
          try { await schoolFetch(`/management/staff-moves/${id}/approve`, json("POST", {})); reload(); }
          catch (e) { setError(e instanceof Error ? e.message : "That did not work."); }
        };
        return (
          <>
            <ErrorBanner message={error} />
            <Table title="Staff movement" noun="moves" head={["Staff", "From", "To", "Type", "From date", "Status"]}
              rows={d.items.map((m) => [cell(m.staff_name, <span className="block leading-tight">{m.staff_name}<span className="block text-[11.5px] font-normal text-slate-500">{m.role_title}</span></span>), cell(m.from), cell(m.to), cell(m.move_type), cell(m.from_date, dmy(m.from_date)), cell(m.status, <Status status={m.status} />)])}
              actions={d.items.map((m) => (can && m.status === "Requested" ? <button key={m.id} type="button" className={blueBtn} onClick={() => void approve(m.id)}>Approve</button> : null))}
              empty="No staff moves yet." />
            {can && (d.schools.length > 1
              ? <div className="mt-5"><MoveForm key={d.items.length} schools={d.schools} types={d.types} onDone={reload} /></div>
              : <Note>Moving or sharing staff needs at least two schools in the group.</Note>)}
          </>
        );
      }}
    </Page>
  );
}
function MoveForm({ schools, types, onDone }: { schools: Moves["schools"]; types: string[]; onDone: () => void }) {
  const start = { staff_name: "", role_title: "", from: schools[0].id, to: schools[1].id, move_type: types[0], from_date: today() };
  const [v, setV] = useState(start); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const set = (k: keyof typeof start) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const send = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await schoolFetch("/management/staff-moves", json("POST", v)); onDone(); }
    catch (err) { setError(err instanceof Error ? err.message : "That did not work."); setBusy(false); }
  };
  const pick = (label: string, k: "from" | "to") => <Field label={label}><SearchSelect aria-label={label} className={inputCls} value={v[k]} onChange={set(k)}>{schools.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</SearchSelect></Field>;
  return (
    <Panel title="Move or share a staff member">
      <form onSubmit={send}>
        <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Staff"><input className={inputCls} required placeholder="Name" value={v.staff_name} onChange={set("staff_name")} /></Field>
          <Field label="Role"><input className={inputCls} required placeholder="For example, TGT Mathematics" value={v.role_title} onChange={set("role_title")} /></Field>
          {pick("From", "from")}
          {pick("To", "to")}
          <Field label="Type"><SearchSelect aria-label="Type" className={inputCls} value={v.move_type} onChange={set("move_type")}>{types.map((t) => <option key={t} value={t}>{t}</option>)}</SearchSelect></Field>
          <Field label="From date"><input className={inputCls} type="date" required value={v.from_date} onChange={set("from_date")} /></Field>
        </div>
        <div className="px-4"><ErrorBanner message={error} /></div>
        <div className="flex justify-end border-t border-slate-100 p-4"><button type="submit" disabled={busy} className="rounded-full bg-[#026f9b] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#014a67] disabled:opacity-60">{busy ? "Sending…" : "Send for approval"}</button></div>
      </form>
    </Panel>
  );
}

// ═════════════ access by role ═════════════
interface Access { roles: { key: string; role: string; scope: string; options: { value: string; label: string }[]; modules: string; who: string; fixed: boolean }[] }
export function AccessPage() {
  const can = useCan()("access");
  const [error, setError] = useState(""); const [saved, setSaved] = useState("");
  return (
    <Page<Access> path="/management/access">
      {(d, reload) => {
        const change = async (role: Access["roles"][number], scope: string) => {
          setError(""); setSaved("");
          try { await schoolFetch("/management/access", json("POST", { role: role.key, scope })); setSaved(`${role.role} now sees: ${role.options.find((o) => o.value === scope)?.label}.`); reload(); }
          catch (e) { setError(e instanceof Error ? e.message : "That did not work."); }
        };
        return (
          <>
            <ErrorBanner message={error} />
            {saved && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{saved}</p>}
            <Table title="Access by role" noun="roles" head={["Role", "Can see", "Modules", "Who"]}
              rows={d.roles.map((r) => {
                const label = r.options.find((o) => o.value === r.scope)?.label ?? r.options[0]?.label ?? "";
                return [cell(r.role), cell(label,
                  <select aria-label={`What ${r.role} can see`} value={r.scope} disabled={!can || r.fixed} onChange={(e) => void change(r, e.target.value)} className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[12.5px] disabled:bg-slate-50 disabled:text-slate-600">
                    {r.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>), cell(r.modules), cell(r.who)];
              })} />
            <Note>Changes apply straight away. Every change is kept in the audit log in the Super Admin portal. Principals and campus heads always see only their own school.</Note>
          </>
        );
      }}
    </Page>
  );
}
