"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { Toggle } from "@/components/admin/toggle";
import { ErrorBanner, Modal } from "@/components/admin/ui";
import { Row } from "../../school/s/dash-pages";
import { AddButton, FormDialog, useCan } from "./form";
import { BLUE, BarRows, Grid, Note, Page, Status, Table, Tile, cell, dmy, num, pc, pillBtn } from "./ui";

// ═════════════ branch profiles ═════════════
interface Profile { id: string; label: string; area: string; since: number | null; students: number; capacity: number; staff: number; classes: string; head: string; routes: string[]; hostels: string[] }
interface Profiles { items: Profile[]; strength: { year: string; total: number; split: { label: string; students: number }[] }[] }
export function ProfilesPage() {
  return (
    <Page<Profiles> path="/management/branches">
      {(d) => {
        const top = Math.max(1, ...d.strength.map((y) => y.total));
        return (
          <>
            <div className="grid gap-5 lg:grid-cols-2">
              {d.items.map((b) => (
                <Panel key={b.id} title={b.label} sub={[b.area, b.since ? `since ${b.since}` : ""].filter(Boolean).join(" · ")}>
                  <div className="p-3">
                    <Grid min={130}>
                      <Tile label="Students" value={num(b.students)} sub={b.capacity ? `Capacity ${num(b.capacity)}` : undefined} bg={BLUE} />
                      <Tile label="Staff" value={num(b.staff)} bg={BLUE} />
                      <Tile label="Classes" value={<span className="whitespace-normal">{b.classes || "—"}</span>} bg={BLUE} />
                    </Grid>
                    <p className="mt-3 text-[12.5px] text-slate-600">Principal: <b className="text-slate-900">{b.head || "—"}</b>{b.routes.length > 0 && ` · Bus routes: ${b.routes.join(", ")}`}{b.hostels.length > 0 && ` · Hostels: ${b.hostels.join(", ")}`}</p>
                  </div>
                </Panel>
              ))}
            </div>
            <div className="mt-5">
              <Panel title="Student strength by year" sub={d.items.length === 2 ? "Both branches" : "All branches"}>
                {d.strength.length ? <div className="space-y-4 px-4 py-4">{d.strength.map((y) => (
                  <div key={y.year}>
                    <BarRowsLine label={y.year} value={y.total} max={top} />
                    {y.split.length > 1 && <p className="mt-0.5 pl-[7.75rem] text-[11.5px] text-slate-500">{y.split.map((s) => `${s.label} ${num(s.students)}`).join(" · ")}</p>}
                  </div>
                ))}</div> : <BarRows rows={[]} />}
              </Panel>
            </div>
          </>
        );
      }}
    </Page>
  );
}
const BarRowsLine = ({ label, value, max }: { label: string; value: number; max: number }) => (
  <div className="flex items-center gap-3 text-[12.5px]"><span className="w-28 shrink-0 text-slate-900">{label}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sky-50 ring-1 ring-sky-100"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${(value / max) * 100}%` }} /></span><span className="w-16 shrink-0 text-right tabular-nums text-slate-700">{num(value)}</span></div>
);

// ═════════════ scorecard ═════════════
interface Score { targets: { target_fee_pct: number | null; target_attendance_pct: number | null; target_average_pct: number | null; targets_set_on: string | null }; exam: string; items: { id: string; label: string; fee: number | null; attendance: number | null; average: number | null; capacity: number | null; applications: number | null; overall: string | null }[] }
export function ScorecardPage() {
  const can = useCan()("targets");
  const [open, setOpen] = useState(false);
  return (
    <Page<Score> path="/management/scorecard">
      {(d, reload) => {
        const t = d.targets; const head = (name: string, v: number | null) => (v === null ? name : `${name} (target ${v}%)`);
        return (
          <>
            {can && <AddButton label={t.targets_set_on ? "Edit targets" : "Set targets"} onClick={() => setOpen(true)} />}
            <Table title="Branch scorecard" noun="branches" head={["Branch", "Overall", head("Fee collection", t.target_fee_pct), head("Attendance", t.target_attendance_pct), head(`${d.exam} average`, t.target_average_pct), "Capacity used", "Applications"]}
              rows={d.items.map((b) => [cell(b.label), cell(b.overall ?? "", b.overall ? <Status status={b.overall} /> : "—"), cell(b.fee, pc(b.fee)), cell(b.attendance, pc(b.attendance)), cell(b.average, pc(b.average)), cell(b.capacity, pc(b.capacity)), cell(b.applications, b.applications === null ? "—" : `${b.applications} application${b.applications === 1 ? "" : "s"}`)])} />
            <Note>{t.targets_set_on ? `Targets were set on ${dmy(t.targets_set_on)}.` : "No targets have been set yet."}</Note>
            {open && <FormDialog title="Branch targets" path="/management/branch-targets" start={{ ...t }} onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }}
              inputs={[{ k: "target_fee_pct", label: "Fee collection (%)", type: "number", optional: true }, { k: "target_attendance_pct", label: "Attendance (%)", type: "number", optional: true }, { k: "target_average_pct", label: "Exam average (%)", type: "number", optional: true }]} />}
          </>
        );
      }}
    </Page>
  );
}

// ═════════════ branch transfers ═════════════
interface Transfer { id: string; school: string; student: string; from: string; to: string; reason: string; requested: string; status: string }
export function TransfersPage() {
  const [view, setView] = useState<Transfer | null>(null);
  return (
    <Page<{ items: Transfer[] }> path="/management/transfers">
      {(d) => (
        <>
          <Table title="Transfers between branches" noun="transfers" head={["Student", "From", "To", "Type", "Reason", "Requested", "Status"]}
            rows={d.items.map((x) => [cell(x.student, <span className="text-[#026f9b]">{x.student}</span>), cell(x.from), cell(x.to), cell("Campus transfer"), cell(x.reason), cell(x.requested, dmy(x.requested)), cell(x.status, <Status status={x.status} />)])}
            actions={d.items.map((x) => <button key={x.id} type="button" className={pillBtn} onClick={() => setView(x)}>View details</button>)}
            empty="No campus transfers yet. The School Admin records them under Students > Student Transfer." />
          <Modal open={!!view} title={view?.student ?? ""} onClose={() => setView(null)}>
            {view && <dl><Row k="School" v={view.school} /><Row k="From" v={view.from || "—"} /><Row k="To" v={view.to || "—"} /><Row k="Type" v="Campus transfer" /><Row k="Reason" v={view.reason} /><Row k="Requested" v={dmy(view.requested)} /><Row k="Status" v={view.status} /></dl>}
          </Modal>
        </>
      )}
    </Page>
  );
}

// ═════════════ branch settings ═════════════
interface Campus { id: string; campus: string; area: string; classes: string; students: number | null; head: string; status: string; school: string }
type Config = Record<string, boolean>;
interface Settings { campuses: Campus[]; config: Config; mixed: string[]; schools: string[] }
export function BranchDetailsPage() {
  const [view, setView] = useState<Campus | null>(null);
  return (
    <Page<Settings> path="/management/branch-settings">
      {(d) => (
        <>
          <Table title="Campuses" noun="campuses" head={["Campus", "Area", "Classes", "Students", "Head"]}
            rows={d.campuses.map((c) => [cell(c.campus), cell(c.area), cell(c.classes), cell(c.students), cell(c.head)])}
            actions={d.campuses.map((c) => <button key={c.id} type="button" className={pillBtn} onClick={() => setView(c)}>View details</button>)} />
          <Modal open={!!view} title={view?.campus ?? ""} onClose={() => setView(null)}>
            {view && <dl><Row k="School" v={view.school} /><Row k="Area" v={view.area || "—"} /><Row k="Classes" v={view.classes || "—"} /><Row k="Students" v={num(view.students)} /><Row k="Head" v={view.head || "—"} /><Row k="Status" v={view.status} /></dl>}
          </Modal>
        </>
      )}
    </Page>
  );
}
const SWITCHES: [string, string, string?][] = [["share_fee", "Share fee structure across campuses"], ["share_timetable", "Share timetable periods"], ["separate_receipts", "Separate receipt numbers per campus"], ["transfer_between", "Transfer students between campuses", "Needs principal approval"]];
export function BranchConfigPage() {
  return <Page<Settings> path="/management/branch-settings">{(d, reload) => <ConfigForm d={d} reload={reload} />}</Page>;
}
function ConfigForm({ d, reload }: { d: Settings; reload: () => void }) {
  const can = useCan()("branch-config");
  const [v, setV] = useState<Config>(d.config); const [touched, setTouched] = useState<string[]>([]);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [done, setDone] = useState("");
  const save = async () => {
    setBusy(true); setError(""); setDone("");
    try { const r = await schoolFetch<{ applied: string[] }>("/management/branch-settings", json("POST", Object.fromEntries(touched.map((k) => [k, v[k]])))); setDone(`Saved to ${r.applied.join(", ") || "no school"}.`); setTouched([]); reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "That did not work."); }
    setBusy(false);
  };
  return (
    <>
      <ErrorBanner message={error} />
      {done && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</p>}
      <Panel title="Campus configuration">
        <ul>
          {SWITCHES.map(([k, label, hint]) => (
            <li key={k} className="flex items-center gap-4 border-b border-slate-100 px-4 py-3.5 text-[13.5px] text-slate-900">
              <span className="flex-1">{label}{hint && <span className="block text-[11.5px] text-[#026f9b]">{hint}</span>}{d.mixed.includes(k) && !touched.includes(k) && <span className="block text-[11.5px] text-[#8a5a0b]">The schools differ on this</span>}</span>
              <Toggle label={label} disabled={!can} checked={v[k]} onChange={(n) => { setV({ ...v, [k]: n }); setTouched((t) => [...new Set([...t, k])]); }} />
            </li>
          ))}
        </ul>
        {can && <div className="flex justify-end gap-2 p-4"><button type="button" disabled={busy || !touched.length} className="rounded-full border border-slate-200 bg-white px-5 py-2 text-[13px] font-semibold text-slate-900 hover:border-slate-400 disabled:opacity-50" onClick={() => { setV(d.config); setTouched([]); }}>Discard</button><button type="button" disabled={busy || !touched.length} className="rounded-full bg-[#026f9b] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#014a67] disabled:opacity-50" onClick={() => void save()}>{busy ? "Saving…" : "Save"}</button></div>}
      </Panel>
      <Note>Saved to the campus settings of {d.schools.join(", ")}, where each School Admin sees them.</Note>
    </>
  );
}
