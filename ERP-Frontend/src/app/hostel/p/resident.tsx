"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Loading } from "../../teacher/t/dash-pages";
import { useHostel } from "../context";
import { Buttons, Done, Field, Info, Status, dash, day, input, pill, post, primary, solid, useDesk } from "./ui";

interface Outing { id: string; att_date: string; kind: string; out_time: string | null; in_time: string | null; back_on: string | null; back_by: string; status: string; collector: string; consent_by: string; gate_pass_id: string | null }
interface Resident {
  date: string; student_id: string; name: string; class_label: string; registration_no: string; bed: string; hostel: string; type: string; from: string; status: string; meal_plan: string; diet_note: string; home_town: string; out_of_state: boolean; allocation_id: string;
  parents: { id: string; relation: string; name: string; mobile: string }[]; alert: { alert: string; what_to_do: string; severe: boolean } | null;
  outings: Outing[]; complaints: { id: string; code: string; issue: string; status: string }[];
}

/** An outing or home leave, recorded with the consent a parent gave the warden. */
function Record({ x, reload, onDone }: { x: Resident; reload: () => void; onDone: (text: string) => void }) {
  const act = useDesk(reload);
  const rules = useLoad(() => schoolFetch<{ outing_days: string; outing_from: string; outing_to: string }>("/hostel/rules"), []);
  const [f, setF] = useState({ kind: "Home leave", from: x.date, out: "10:00", back_on: x.date, back: "17:00", reason: "", collector: "", guardian_id: x.parents[0]?.id ?? "" }); const [consent, setConsent] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = (e: FormEvent) => {
    e.preventDefault();
    let pass = "";
    void act.say(async () => { pass = (await post<{ pass: string }>("/hostel/outings", { student_id: x.student_id, ...f, back_on: f.kind === "Outing" ? f.from : f.back_on, consent })).pass; return pass; }).then((ok) => { if (ok) onDone(`${f.kind} approved.${pass ? ` Gate pass ${pass} is with security.` : ""}`); });
  };
  return (
    <form onSubmit={save} className="space-y-3 rounded-xl border border-slate-200 p-3">
      <ErrorBanner message={act.error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type"><select className={input} value={f.kind} onChange={set("kind")}><option>Home leave</option><option>Outing</option></select></Field>
        <Field label="Who takes the student"><input className={input} required minLength={2} maxLength={80} value={f.collector} onChange={set("collector")} /></Field>
        <Field label="Leaves on"><WheelDatePicker required className={input} value={f.from} onChange={set("from")} /></Field>
        <Field label="Time out"><input type="time" required className={input} value={f.out} onChange={set("out")} /></Field>
        {f.kind === "Home leave" && <Field label="Back on"><WheelDatePicker required className={input} value={f.back_on} onChange={set("back_on")} /></Field>}
        <Field label="Back by"><input type="time" required className={input} value={f.back} onChange={set("back")} /></Field>
      </div>
      {f.kind === "Outing" && rules.data && <p className="text-[11.5px] text-slate-500">Outings: {rules.data.outing_days.toLowerCase()}, {rules.data.outing_from} – {rules.data.outing_to}.</p>}
      <Field label="Reason"><input className={input} required minLength={2} maxLength={80} value={f.reason} onChange={set("reason")} /></Field>
      <Field label="Parent who agreed"><select className={input} required value={f.guardian_id} onChange={set("guardian_id")}><option value="">Choose the parent</option>{x.parents.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.relation}</option>)}</select></Field>
      {!x.parents.length && <p className="text-[12px] text-[#ac2c28]">No parent is linked to this student, so consent can&apos;t be recorded.</p>}
      <label className="flex items-start gap-2 text-[13px] text-slate-800"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#0294CE]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />This parent has agreed to the dates and the person taking the student.</label>
      <Buttons><button type="submit" className={primary} disabled={act.busy || !consent || !f.guardian_id}>Approve leave</button></Buttons>
    </form>
  );
}

function Body({ id, reload }: { id: string; reload: () => void }) {
  const { hasModule } = useHostel();
  const { data: x, error, loading, reload: again } = useLoad(() => schoolFetch<Resident>(`/hostel/residents/${id}`), [id]);
  const both = () => { reload(); again(); };
  const act = useDesk(both);
  const [record, setRecord] = useState(false); const [done, setDone] = useState("");
  const [notes, setNotes] = useState<{ diet_note: string; home_town: string; out_of_state: boolean } | null>(null);
  if (!x) return <><ErrorBanner message={error} /><Loading on={loading} /></>;
  const move = (o: Outing, action: "out" | "returned" | "cancel") => { setDone(""); void act.say(async () => { await post(`/hostel/outings/${o.id}/action`, { action }); return action === "out" ? "Marked out." : action === "returned" ? "Marked back." : "Cancelled."; }); };
  const remind = () => { setDone(""); void act.say(async () => { await post(`/hostel/residents/${id}/remind`); return "A return reminder has gone to the parents."; }); };
  const saveNotes = (e: FormEvent) => { e.preventDefault(); void act.say(async () => { await schoolFetch(`/hostel/allocations/${x.allocation_id}/notes`, json("PUT", notes)); return "Saved."; }).then((ok) => ok && setNotes(null)); };
  const away = x.outings.some((o) => o.status === "Out");
  return (
    <div className="space-y-3">
      <ErrorBanner message={act.error} />
      {(done || act.done) && <Done text={done || act.done} />}
      <dl>
        <Info k="Class" v={`${x.class_label} · ${x.registration_no}`} /><Info k="Bed" v={`${x.bed} · ${x.hostel}`} /><Info k="Room type" v={x.type} /><Info k="Since" v={day(x.from)} /><Info k="Mess plan" v={dash(x.meal_plan)} />
        <Info k="Parents" v={x.parents.length ? x.parents.map((p) => <span key={p.id} className="block">{p.name} · {p.relation}{p.mobile ? ` · ${p.mobile}` : ""}</span>) : "—"} />
        {x.alert && <Info k="Health alert" v={<span><b className={x.alert.severe ? "text-[#ac2c28]" : ""}>{x.alert.alert}</b><span className="block text-[12px] text-slate-600">What to do: {x.alert.what_to_do}</span></span>} />}
        <Info k="Diet note" v={dash(x.diet_note)} /><Info k="Home" v={dash([x.home_town, x.out_of_state ? "out of state" : ""].filter(Boolean).join(" · "))} />
        <Info k="Complaints" v={x.complaints.length ? x.complaints.map((c) => <span key={c.id} className="block">{c.code} · {c.issue} · {c.status}</span>) : "—"} />
      </dl>
      {notes ? (
        <form onSubmit={saveNotes} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
          <Field label="Diet note"><input className={input} maxLength={80} value={notes.diet_note} onChange={(e) => setNotes({ ...notes, diet_note: e.target.value })} /></Field>
          <Field label="Home town"><input className={input} maxLength={60} value={notes.home_town} onChange={(e) => setNotes({ ...notes, home_town: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="h-4 w-4 accent-[#0294CE]" checked={notes.out_of_state} onChange={(e) => setNotes({ ...notes, out_of_state: e.target.checked })} />Out of state or abroad</label>
          <span className="flex justify-end gap-2"><button type="button" className={pill} onClick={() => setNotes(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Save</button></span>
        </form>
      ) : <button type="button" className={pill} onClick={() => setNotes({ diet_note: x.diet_note, home_town: x.home_town, out_of_state: x.out_of_state })}>Edit diet and home</button>}
      <div className="border-t border-slate-100 pt-3">
        <p className="mb-1.5 text-[13px] font-semibold text-slate-900">Outings and home leave</p>
        {x.outings.length ? <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{x.outings.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-[12.5px]">
            <span className="min-w-0 flex-1"><b>{o.kind}</b> · {day(o.att_date)}{o.out_time ? ` ${o.out_time}` : ""}{o.back_on ? ` · back ${day(o.back_on)} ${o.back_by}` : ""}<span className="block text-[11.5px] text-slate-500">{[o.collector && `with ${o.collector}`, o.consent_by && `consent: ${o.consent_by}`, o.gate_pass_id && "gate pass raised"].filter(Boolean).join(" · ")}</span></span>
            <Status s={o.status} />
            {o.status === "Approved" && <><button type="button" className={pill} disabled={act.busy} onClick={() => move(o, "cancel")}>Cancel</button><button type="button" className={solid} disabled={act.busy || o.att_date > x.date} onClick={() => move(o, "out")}>Mark out</button></>}
            {o.status === "Out" && <button type="button" className={solid} disabled={act.busy} onClick={() => move(o, "returned")}>Mark returned</button>}
          </li>
        ))}</ul> : <p className="text-[12.5px] text-slate-500">None yet.</p>}
        {hasModule("visitors") && <p className="mt-1.5 text-[11.5px] text-slate-500">Security lets the student out and back in on the gate pass; this list follows.</p>}
      </div>
      {record ? <Record x={x} reload={both} onDone={(t) => { setRecord(false); setDone(t); }} /> : (
        <Buttons>{away && <button type="button" className={pill} disabled={act.busy} onClick={remind}>Remind parents to return</button>}<button type="button" className={solid} onClick={() => { setDone(""); act.clear(); setRecord(true); }}>Record leave</button></Buttons>
      )}
    </div>
  );
}

/** One resident: bed, parents, health alert and what to do, diet and home, outings and home leave, complaints. */
export function ResidentDialog({ id, onClose, reload }: { id: string; onClose: () => void; reload: () => void; onDone?: (text: string) => void }) {
  return (
    <Modal open={!!id} title="Resident" onClose={onClose}>
      {id && <Body key={id} id={id} reload={reload} />}
    </Modal>
  );
}
