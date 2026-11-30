"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { SearchSelect } from "@/components/ui/search-select";
import { ErrorBanner, Field, Modal, btnPrimary, inputCls, useLoad } from "@/components/admin/ui";
import { AMBER, BLUE, Empty, GREEN, Grid, Page, Status, Table, Tile, blueBtn, cell, dmy, money, num, pc, pillBtn } from "./ui";

// ═════════════ colleges ═════════════
interface Cert { id: string; school: string; what: string; details: string; valid_until: string | null; status: string; assignee: string }
interface Colleges { colleges: number; students: number; certificates: Cert[] }

const NoColleges = () => <Empty title="No college in this group" note="A member shows here when it is added to the group as a college." />;
export function ProgrammesPage() {
  return (
    <Page<Colleges> path="/management/colleges">
      {(d) => !d.colleges ? <NoColleges /> : (
        <>
          <div className="mb-5"><Grid min={220}><Tile label="College students" value={num(d.students)} sub={`${d.colleges} college${d.colleges === 1 ? "" : "s"}`} bg={BLUE} /></Grid></div>
          <Empty title="Programmes are not recorded yet" note="No portal keeps college programmes, intake or pass rates, so there is nothing to show here." />
        </>
      )}
    </Page>
  );
}
export const ResultsPage = () => <Empty title="College results are not recorded yet" note="No portal keeps semester or Intermediate results or backlogs, so there is nothing to show here." />;
export const PlacementsPage = () => <Empty title="Placements and entrance results are not recorded yet" note="No portal keeps recruiters, offers or entrance exam results, so there is nothing to show here." />;

export function AffiliationPage() {
  const [pick, setPick] = useState<Cert | null>(null);
  return (
    <Page<Colleges> path="/management/colleges">
      {(d, reload) => (
        <>
          <Table title="Affiliation and compliance" noun="certificates" head={["Institution", "What", "Details", "Valid until", "Status"]}
            rows={d.certificates.map((c) => [cell(c.school), cell(c.what), cell(c.details), cell(c.valid_until, c.valid_until ? dmy(c.valid_until) : "—"), cell(c.status, <span className="block"><Status status={c.status} />{c.assignee && <span className="mt-0.5 block text-[11.5px] text-slate-500">With {c.assignee}</span>}</span>)])}
            actions={d.certificates.map((c) => (c.status === "Valid" ? null : <button key={c.id} type="button" className={pillBtn} onClick={() => setPick(c)}>Assign</button>))}
            empty="No certificates are on record. They come from each school's documents." />
          {pick && <Assign key={pick.id} cert={pick} onClose={() => setPick(null)} onDone={() => { setPick(null); reload(); }} />}
        </>
      )}
    </Page>
  );
}
function Assign({ cert, onClose, onDone }: { cert: Cert; onClose: () => void; onDone: () => void }) {
  const people = useLoad(() => schoolFetch<{ items: { id: string; name: string; role: string }[] }>(`/management/certificates/${cert.id}/people`), [cert.id]);
  const [who, setWho] = useState(""); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const send = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await schoolFetch(`/management/certificates/${cert.id}/assign`, json("POST", { assignee_id: who, note })); onDone(); }
    catch (err) { setError(err instanceof Error ? err.message : "That did not work."); setBusy(false); }
  };
  return (
    <Modal open title={`Assign · ${cert.what}, ${cert.school}`} onClose={onClose}>
      <form onSubmit={send} className="space-y-4">
        <ErrorBanner message={error || people.error} />
        <Field label="Person" hint={people.data && !people.data.items.length ? "This school has no School Admin or Principal login yet." : "The school sees this in its help desk."}>
          <SearchSelect aria-label="Person" required value={who} onChange={(e) => setWho(e.target.value)} className={inputCls}>
            <option value="">Choose a person</option>
            {(people.data?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.role}</option>)}
          </SearchSelect>
        </Field>
        <Field label="Note"><input className={inputCls} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end"><button type="submit" disabled={busy || !who} className={btnPrimary}>{busy ? "Assigning…" : "Assign"}</button></div>
      </form>
    </Modal>
  );
}

// ═════════════ group finance ═════════════
interface Money { income: number | null; spending: number | null; surplus: number | null }
interface Finance {
  tiles: Money & { outstanding: number | null; institutions: number };
  entities: (Money & { name: string; runs: string })[];
  institutions: (Money & { name: string; code: string; entity: string; fees_pct: number | null })[];
}
const rs = (n: number | null) => cell(n, money(n));
export function LegalEntityPage() {
  return (
    <Page<Finance> path="/management/finance">
      {(d) => (
        <>
          <Grid min={220}>
            <Tile label="Group income" value={money(d.tiles.income)} sub="Year to date" bg={BLUE} />
            <Tile label="Group spending" value={money(d.tiles.spending)} bg={BLUE} />
            <Tile label="Surplus" value={money(d.tiles.surplus)} bg={GREEN} />
            <Tile label="Fees outstanding" value={money(d.tiles.outstanding)} sub={`Across ${d.tiles.institutions} institution${d.tiles.institutions === 1 ? "" : "s"}`} bg={AMBER} tone="text-[#8a5a0b]" />
          </Grid>
          <div className="mt-5"><Table title="By legal entity" noun="entities" search={false} head={["Entity", "Runs", "Income", "Spending", "Surplus"]} rows={d.entities.map((e) => [cell(e.name), cell(e.runs), rs(e.income), rs(e.spending), rs(e.surplus)])} /></div>
          <div className="mt-5"><Table title="By institution" noun="institutions" head={["Institution", "Entity", "Income", "Spending", "Surplus", "Fees collected"]} rows={d.institutions.map((i) => [cell(i.code, <span title={i.name}>{i.code}</span>), cell(i.entity), rs(i.income), rs(i.spending), rs(i.surplus), cell(i.fees_pct, pc(i.fees_pct))])} /></div>
        </>
      )}
    </Page>
  );
}
// ═════════════ fee rules and policies ═════════════
interface Matrix { schools: { id: string; label: string }[] }
const tick = (x: boolean | null, no = "—") => cell(x === null ? "n/a" : x ? "Yes" : no, x === null ? <span className="text-slate-400">n/a</span> : x ? <span aria-label="Adopted">✓</span> : <span className="text-slate-500">{no}</span>);

/** A change that reaches several schools: say what happens, then do it, then say where it landed. */
function Confirm({ title, text, path, onClose, onDone }: { title: string; text: string; path: string; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const [result, setResult] = useState<{ applied: string[]; skipped?: { school: string; reason: string }[] } | null>(null);
  const go = async () => {
    setBusy(true); setError("");
    try { setResult(await schoolFetch(path, json("POST", {}))); }
    catch (err) { setError(err instanceof Error ? err.message : "That did not work."); }
    setBusy(false);
  };
  const close = result ? onDone : onClose;
  return (
    <Modal open title={title} onClose={close}>
      <ErrorBanner message={error} />
      {result ? (
        <div className="space-y-2 text-[13px] text-slate-900">
          <p>{result.applied.length ? `Done for ${result.applied.join(", ")}. Each School Admin sees it in the help desk.` : "No school was changed."}</p>
          {result.skipped?.map((s) => <p key={s.school} className="text-[#8a5a0b]">{s.school}: {s.reason}</p>)}
        </div>
      ) : <p className="text-[13px] text-slate-700">{text}</p>}
      <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
        {result ? <button type="button" className={btnPrimary} onClick={close}>Close</button> : <button type="button" disabled={busy} className={btnPrimary} onClick={() => void go()}>{busy ? "Working…" : title}</button>}
      </div>
    </Modal>
  );
}

interface Rules extends Matrix { rules: { key: string; rule: string; setting: string; adopted: (boolean | null)[]; can_apply: boolean }[] }
export function FeeRulesPage() {
  const [pick, setPick] = useState<Rules["rules"][number] | null>(null);
  return (
    <Page<Rules> path="/management/fee-rules">
      {(d, reload) => (
        <>
          <Table title="Fee rule templates" noun="rules" head={["Rule", "Setting", ...d.schools.map((s) => s.label)]} rows={d.rules.map((r) => [cell(r.rule), cell(r.setting), ...r.adopted.map((x) => tick(x))])}
            actions={d.rules.map((r) => (r.can_apply ? <button key={r.key} type="button" className={blueBtn} onClick={() => setPick(r)}>Apply to all</button> : null))}
            empty="The group has no fee rules yet. My Class Assist adds them to the group." />
          {pick && <Confirm title="Apply to all" path={`/management/fee-rules/${pick.key}/apply`} onClose={() => setPick(null)} onDone={() => { setPick(null); reload(); }}
            text={pick.key === "cap" ? `Records that every school follows “${pick.rule}: ${pick.setting}”. The portals do not enforce this cap on fee changes.` : `Changes the fee settings of every school that has not adopted “${pick.rule}: ${pick.setting}”.`} />}
        </>
      )}
    </Page>
  );
}

interface Policies extends Matrix { items: { id: string; title: string; note: string; issued_on: string; adopted: boolean[]; can_push: boolean }[] }
export function PoliciesPage() {
  const [pick, setPick] = useState<Policies["items"][number] | null>(null);
  return (
    <Page<Policies> path="/management/policies">
      {(d, reload) => (
        <>
          <Table title="Group policies" noun="policies" head={["Policy", "Issued", ...d.schools.map((s) => s.label), "Adopted"]}
            rows={d.items.map((p) => [cell(p.title, <span title={p.note}>{p.title}</span>), cell(p.issued_on, dmy(p.issued_on)), ...p.adopted.map((x) => tick(x, "Pending")), cell(`${p.adopted.filter(Boolean).length} of ${p.adopted.length}`)])}
            actions={d.items.map((p) => (p.can_push ? <button key={p.id} type="button" className={blueBtn} onClick={() => setPick(p)}>Push to the rest</button> : null))}
            empty="The group has no policies yet. My Class Assist adds them to the group." />
          {pick && <Confirm title="Push to the rest" path={`/management/policies/${pick.id}/push`} onClose={() => setPick(null)} onDone={() => { setPick(null); reload(); }}
            text={`Marks “${pick.title}” as adopted in every school still pending and tells each School Admin through the help desk.${pick.note ? ` ${pick.note}` : ""}`} />}
        </>
      )}
    </Page>
  );
}
