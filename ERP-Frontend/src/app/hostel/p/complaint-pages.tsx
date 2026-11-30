"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Head, redBtn } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Buttons, Done, Field, Info, Status, StepStrip, Table, Tile, Tiles, dash, input, name, num, pill, post, primary, solid, useDesk, useFind } from "./ui";

interface Complaint { id: string; code: string; student: string; bed: string; issue: string; category: string; urgent: boolean; assigned_to: string; status: string; raised_at: string; due_at: string; resolved_on: string | null; resolution: string; parent: string; overdue: boolean }
interface Data { categories: string[]; hours: { urgent: number; other: number }; students: { id: string; name: string; bed: string }[]; staff: string[]; counts: { open: number; being_fixed: number; overdue: number; resolved_week: number }; items: Complaint[] }
const when = (iso: string) => `${new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })} ${new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}`;

function NewComplaint({ x, reload, onDone }: { x: Data; reload: () => void; onDone: (text: string) => void }) {
  const act = useDesk(reload);
  const [f, setF] = useState({ student_id: "", category: x.categories[0]!, issue: "", urgent: false, assigned_to: "" });
  const save = (e: FormEvent) => {
    e.preventDefault();
    let code = "";
    void act.say(async () => { code = (await post<{ code: string }>("/hostel/complaints", { ...f, assigned_to: f.assigned_to || undefined })).code; return code; }).then((ok) => { if (ok) onDone(`${code} saved.`); });
  };
  return (
    <form onSubmit={save} className="space-y-3">
      <ErrorBanner message={act.error} />
      <Field label="From"><SearchSelect className={input} required value={f.student_id} onChange={(e) => setF({ ...f, student_id: e.target.value })}><option value="">Choose the resident</option>{x.students.map((s) => <option key={s.id} value={s.id}>{`${s.name} · ${s.bed}`}</option>)}</SearchSelect></Field>
      <Field label="Category"><select className={input} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{x.categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Problem"><input className={input} required minLength={3} maxLength={160} value={f.issue} onChange={(e) => setF({ ...f, issue: e.target.value })} /></Field>
      <Field label="With (optional)"><SearchSelect className={input} value={f.assigned_to} onChange={(e) => setF({ ...f, assigned_to: e.target.value })}><option value="">Not assigned yet</option>{x.staff.map((s) => <option key={s}>{s}</option>)}</SearchSelect></Field>
      <label className="flex items-center gap-2 text-[13px] text-slate-800"><input type="checkbox" className="h-4 w-4 accent-[#0294CE]" checked={f.urgent} onChange={(e) => setF({ ...f, urgent: e.target.checked })} />Urgent · to be fixed within {x.hours.urgent} hours (others {x.hours.other})</label>
      <Buttons><button type="submit" className={primary} disabled={act.busy || !f.student_id}>Save complaint</button></Buttons>
    </form>
  );
}

/** A complaint: its details and the next step (assign, start, resolve). */
function Dialog({ c, x, reload, onDone, onClose }: { c: Complaint; x: Data; reload: () => void; onDone: (text: string) => void; onClose: () => void }) {
  const act = useDesk(reload);
  const [who, setWho] = useState(c.assigned_to); const [how, setHow] = useState("");
  const call = (body: object, text: string) => void act.say(async () => { await post(`/hostel/complaints/${c.id}/action`, body); return text; }).then((ok) => { if (ok) { onDone(text); onClose(); } });
  return (
    <Modal open title={`${c.code} · ${c.category}`} onClose={onClose}>
      <div className="space-y-3">
        <ErrorBanner message={act.error} />
        <dl><Info k="From" v={`${dash(c.student)}${c.bed ? ` · ${c.bed}` : ""}`} /><Info k="Problem" v={c.issue} /><Info k="Raised" v={when(c.raised_at)} /><Info k="To be fixed by" v={when(c.due_at)} />{c.parent && <Info k="Raised by parent" v={c.parent} />}<Info k="With" v={dash(c.assigned_to)} /><Info k="Status" v={<Status s={c.status} />} />{c.resolution && <Info k="Resolution" v={c.resolution} />}</dl>
        {c.status !== "Resolved" && <>
          <div className="flex items-end gap-2"><Field label="Assign to" className="min-w-0 flex-1"><SearchSelect className={input} value={who} onChange={(e) => setWho(e.target.value)}><option value="">Choose a staff member</option>{x.staff.map((s) => <option key={s}>{s}</option>)}</SearchSelect></Field><button type="button" className={c.status === "Open" ? solid : pill} disabled={act.busy || !who || who === c.assigned_to} onClick={() => call({ action: "assign", assigned_to: who }, `${c.code} is with ${who}.`)}>Assign</button></div>
          {c.status !== "Open" && <Field label="What was done (optional)"><input className={input} maxLength={200} value={how} onChange={(e) => setHow(e.target.value)} /></Field>}
          <Buttons>
            {c.status === "Assigned" && <button type="button" className={pill} disabled={act.busy} onClick={() => call({ action: "start" }, `${c.code} is in progress.`)}>Start work</button>}
            <button type="button" className={c.status === "Open" ? pill : solid} disabled={act.busy} onClick={() => call({ action: "resolve", resolution: how || undefined }, `${c.code} is resolved.`)}>Mark resolved</button>
          </Buttons>
        </>}
      </div>
    </Modal>
  );
}

export function Complaints() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Data>("/hostel/complaints"), []);
  const act = useDesk(reload);
  const [add, setAdd] = useState(false); const [open, setOpen] = useState(""); const [done, setDone] = useState(""); const find = useFind();
  const chosen = x?.items.find((c) => c.id === open);
  const start = (c: Complaint) => { setDone(""); void act.say(async () => { await post(`/hostel/complaints/${c.id}/action`, { action: "start" }); return `${c.code} is in progress.`; }); };
  const action = (c: Complaint) => {
    const show = () => { setDone(""); act.clear(); setOpen(c.id); };
    if (c.status === "Assigned") return <button type="button" className={pill} disabled={act.busy} onClick={() => start(c)}>Start</button>;
    return <button type="button" className={c.status === "Resolved" ? pill : solid} onClick={show}>{c.status === "Open" ? "Assign" : c.status === "In progress" ? "Resolve" : "Open"}</button>;
  };
  return (
    <div data-report>
      <Head title="Complaints" subtitle={`Complaints from residents. Urgent ones should be fixed within ${x?.hours.urgent ?? 12} hours, others within ${x?.hours.other ?? 48}.`} action={<button type="button" className={redBtn} disabled={!x} onClick={() => { setDone(""); setAdd(true); }}>New complaint</button>} />
      <StepStrip active="complaints" />
      <ErrorBanner message={error || (chosen ? "" : act.error)} />
      {(done || act.done) && <Done text={done || act.done} />}
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Open" value={num(x.counts.open)} sub="Not yet assigned" />
            <Tile label="Being fixed" value={num(x.counts.being_fixed)} />
            <Tile tone="red" label="Overdue" value={num(x.counts.overdue)} sub={`Past ${x.hours.urgent} / ${x.hours.other} hours`} />
            <Tile tone="green" label="Resolved this week" value={num(x.counts.resolved_week)} />
          </Tiles>
          <Table key={find} title="Complaints" noun="complaints" exportName="hostel-complaints" initialSearch={find} empty="No complaints yet." head={["Ref.", "From", "Category", "Problem", "Raised", "With", "Status", ""]}
            filters={[{ all: "All", options: ["Open", "Assigned", "In progress", "Resolved", "Overdue"] }]}
            rows={x.items.map((c) => ({ key: c.id, find: `${c.code} ${c.student} ${c.bed} ${c.category} ${c.issue} ${c.assigned_to}`, tags: [c.status, ...(c.overdue ? ["Overdue"] : [])], out: [c.code, `${c.student} ${c.bed}`, c.category, c.issue, when(c.raised_at), c.assigned_to, `${c.status}${c.urgent ? " · Urgent" : ""}${c.overdue ? " · Overdue" : ""}`],
              cells: [c.code, name(dash(c.student), c.bed), c.category, c.issue, <span key="r" className="flex flex-wrap items-center gap-1.5">{when(c.raised_at)}{c.overdue && <Status s="Overdue" />}</span>, dash(c.assigned_to), <span key="s" className="flex flex-wrap gap-1.5"><Status s={c.status} />{c.urgent && c.status !== "Resolved" && <Status s="Urgent" />}</span>,
                <span key="b" className="flex justify-end">{action(c)}</span>] }))} />
        </div>
      )}
      <Modal open={add} title="New complaint" onClose={() => setAdd(false)}>{x && add && <NewComplaint x={x} reload={reload} onDone={(t) => { setDone(t); setAdd(false); }} />}</Modal>
      {chosen && x && <Dialog key={chosen.id} c={chosen} x={x} reload={reload} onDone={setDone} onClose={() => setOpen("")} />}
    </div>
  );
}
