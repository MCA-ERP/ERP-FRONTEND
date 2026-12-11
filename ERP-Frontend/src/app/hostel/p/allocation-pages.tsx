"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { OtherReason, isOther, withReason } from "@/components/admin/other-reason";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { AllocateDialog, bedLabel, fits, type Ask, type Options } from "./allocate";
import { ResidentDialog } from "./resident";
import { Buttons, Done, Field, Status, StepStrip, Table, Tile, Tiles, dash, day, input, name, num, pill, post, primary, solid, useDesk, useFind } from "./ui";

/** A short form that asks why, before something is turned down. */
function Why({ title, button, busy, error, onClose, onSend }: { title: string; button: string; busy: boolean; error: string; onClose: () => void; onSend: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <Modal open title={title} onClose={onClose}>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSend(reason); }} className="space-y-3">
        <ErrorBanner message={error} />
        <Field label="Tell the parent why"><textarea className={input} rows={3} required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Buttons><button type="submit" className={primary} disabled={busy}>{button}</button></Buttons>
      </form>
    </Modal>
  );
}

// ═════════════ applications ═════════════
interface Application { id: string; code: string; student_id: string; student: string; class_label: string; gender: string; home_town: string; prefers: string; diet: string; diet_note: string; note: string; parent: string; mobile: string; applied_on: string; status: string }
const child = (gender: string) => (/^(male|m|boy)$/i.test(gender) ? "Boy" : /^(female|f|girl)$/i.test(gender) ? "Girl" : "");
export function Applications() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: Application[] }>("/hostel/applications"), []);
  const act = useDesk(reload);
  const [ask, setAsk] = useState<Ask | null>(null); const [no, setNo] = useState<Application | null>(null); const [done, setDone] = useState(""); const find = useFind();
  const reject = (reason: string) => { setDone(""); void act.say(async () => { await post(`/hostel/applications/${no!.id}/reject`, { reason }); return `${no!.code} rejected. The parent has been told.`; }).then((ok) => ok && setNo(null)); };
  return (
    <div data-report>
      <Head title="Applications" subtitle="Students who have applied to stay in the hostel. Allocate a bed in the right hostel for their gender and class." />
      <StepStrip active="allocate" />
      <ErrorBanner message={error || (no ? "" : act.error)} />
      {(done || act.done) && <Done text={done || act.done} />}
      <Loading on={loading && !x} />
      {x && <Table key={find} title="Hostel applications" noun="applications" exportName="hostel-applications" initialSearch={find} empty="No applications are waiting. Approve one under Parent App Applications and it appears here." head={["Application", "Student name", "Prefers", "Mess", "Parent", "Applied", "Status", ""]}
        rows={x.items.map((a) => { const who = [a.class_label && `Class ${a.class_label}`, child(a.gender), a.home_town && `from ${a.home_town}`].filter(Boolean).join(" · "); return { key: a.id, find: `${a.code} ${a.student} ${a.parent} ${a.home_town}`, out: [a.code, `${a.student} · ${who}`, a.prefers, [a.diet, a.diet_note].filter(Boolean).join(" · "), `${a.parent} ${a.mobile}`, day(a.applied_on), a.status],
          cells: [a.code, name(a.student, who), dash(a.prefers), <span key="m">{a.diet ? <Status s={a.diet} /> : "—"}{a.diet_note && <span className="block text-[11px] text-slate-500">{a.diet_note}</span>}</span>, <span key="p">{dash(a.parent)}<span className="block text-[11px] text-slate-500">{a.mobile}</span></span>, day(a.applied_on), <Status key="s" s={a.status} />,
            <span key="b" className="flex justify-end gap-1.5"><button type="button" className={solid} onClick={() => { setDone(""); act.clear(); setAsk({ application: { student_id: a.student_id, code: a.code, prefers: a.prefers, diet: a.diet, note: a.note, home_town: a.home_town } }); }}>Allocate bed</button><button type="button" className={pill} onClick={() => { setDone(""); act.clear(); setNo(a); }}>Reject</button></span>] }; })} />}
      <AllocateDialog ask={ask} onClose={() => setAsk(null)} onDone={setDone} reload={reload} />
      {no && <Why title={`Reject ${no.code}`} button="Reject application" busy={act.busy} error={act.error} onClose={() => setNo(null)} onSend={reject} />}
    </div>
  );
}

// ═════════════ residents ═════════════
interface Resident { id: string; student_id: string; student: string; class_label: string; registration_no: string; gender: string; hostel: string; bed: string; from: string; meal_plan: string; diet: string; home_town: string; out_of_state: boolean; parent: string; mobile: string; now: string }
interface ResidentList { counts: { residents: number; boys: number; girls: number; on_leave: number; special: number; out_of_state: number }; items: Resident[] }
const residentsList = () => schoolFetch<ResidentList>("/hostel/residents");

function ChangeRoom({ r, reload, onDone, onClose }: { r: Resident; reload: () => void; onDone: (text: string) => void; onClose: () => void }) {
  const o = useLoad(() => schoolFetch<Options>("/hostel/allocation/options"), []);
  const act = useDesk(reload);
  const [bed, setBed] = useState("");
  const free = (o.data?.beds ?? []).filter((b) => fits(b.hostel_gender, r.gender));
  const save = (e: FormEvent) => { e.preventDefault(); let to = ""; void act.say(async () => { to = (await post<{ bed: string }>(`/hostel/allocations/${r.id}/move`, { bed_id: bed })).bed; return to; }).then((ok) => { if (ok) { onDone(`${r.student} has moved to ${to}. Parents have been told.`); onClose(); } }); };
  return (
    <Modal open title={`Change room · ${r.student}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <ErrorBanner message={o.error || act.error} />
        <p className="text-[13px] text-slate-600">Now in {r.bed} · {r.hostel}</p>
        <Field label="New bed"><SearchSelect className={input} required value={bed} onChange={(e) => setBed(e.target.value)}><option value="">Choose a free bed</option>{free.map((b) => <option key={b.id} value={b.id}>{bedLabel(b)}</option>)}</SearchSelect></Field>
        {o.data && !free.length && <p className="text-[12px] text-[#ac2c28]">No free bed in a hostel for this student.</p>}
        <Buttons><button type="submit" className={primary} disabled={act.busy || !bed}>Move</button></Buttons>
      </form>
    </Modal>
  );
}

export function Residents() {
  const { data: x, error, loading, reload } = useLoad(residentsList, []);
  const [open, setOpen] = useState(""); const [change, setChange] = useState<Resident | null>(null); const [done, setDone] = useState(""); const find = useFind();
  const items = x?.items ?? [];
  return (
    <div data-report>
      <Head title="Residents" subtitle="Everyone living in the hostels, with room, bed, mess plan and diet." />
      <StepStrip active="allocate" />
      <ErrorBanner message={error} />
      {done && <Done text={done} />}
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Residents" value={num(x.counts.residents)} sub={`${x.counts.boys} boys · ${x.counts.girls} girls`} />
            <Tile label="On home leave" value={num(x.counts.on_leave)} sub="Away now" />
            <Tile label="Special diets" value={num(x.counts.special)} sub="Told to the mess" />
            <Tile label="Out-of-state" value={num(x.counts.out_of_state)} sub="Incl. abroad" />
          </Tiles>
          <Table key={find} title="Residents" noun="residents" exportName="hostel-residents" initialSearch={find} empty="Nobody is allocated yet." head={["Student name", "Hostel", "Bed", "Mess", "Home", "Parent", "Now", ""]}
            filters={[{ all: "Both hostels", options: [...new Set(items.map((r) => r.hostel))] }]}
            rows={items.map((r) => { const who = [r.class_label && `Class ${r.class_label}`, r.registration_no].filter(Boolean).join(" · "); return { key: r.id, find: `${r.student} ${who} ${r.bed} ${r.hostel} ${r.home_town} ${r.parent}`, tags: [r.hostel], out: [`${r.student} · ${who}`, r.hostel, r.bed, [r.meal_plan, r.diet].filter(Boolean).join(" · "), r.home_town, `${r.parent} ${r.mobile}`, r.now],
              cells: [<span key="n">{r.student}<span className="block text-[11px] text-slate-500">{who}</span></span>, r.hostel, r.bed, <span key="m">{r.meal_plan ? <Status s={r.meal_plan} /> : "—"}{r.diet && <span className="block text-[11px] text-slate-500">{r.diet}</span>}</span>, dash(r.home_town), <span key="p">{dash(r.parent)}<span className="block text-[11px] text-slate-500">{r.mobile}</span></span>, <Status key="s" s={r.now} />,
                <span key="b" className="flex justify-end gap-1.5"><button type="button" className={pill} onClick={() => { setDone(""); setOpen(r.student_id); }}>Open</button><button type="button" className={pill} onClick={() => { setDone(""); setChange(r); }}>Change room</button></span>] }; })} />
        </div>
      )}
      <ResidentDialog id={open} onClose={() => setOpen("")} reload={reload} />
      {change && <ChangeRoom r={change} reload={reload} onDone={setDone} onClose={() => setChange(null)} />}
    </div>
  );
}

// ═════════════ room changes and vacating ═════════════
interface Change { id: string; code: string; student_id: string; student: string; class_label: string; registration_no: string; now_in: string; reason: string; asked_on: string | null; status: string; to_bed_id: string }
const REASONS = ["Becoming a day scholar", "Leaving the school", "End of the year", "Parent's request", "Disciplinary", "Other"];
const CHECKS = [["inspected", "Room inspected, no damage"], ["keys", "Keys and locker returned"], ["dues", "Hostel and mess dues cleared"]] as const;

function MoveDialog({ r, residents, reload, onDone, onClose }: { r: Change; residents: Resident[]; reload: () => void; onDone: (text: string) => void; onClose: () => void }) {
  const o = useLoad(() => schoolFetch<Options>("/hostel/allocation/options"), []);
  const act = useDesk(reload);
  const [bed, setBed] = useState("");
  const gender = residents.find((x) => x.student_id === r.student_id)?.gender ?? "";
  const free = (o.data?.beds ?? []).filter((b) => fits(b.hostel_gender, gender));
  const save = (e: FormEvent) => { e.preventDefault(); void act.say(async () => { await post(`/hostel/room-changes/${r.id}`, { action: "move", bed_id: bed || undefined }); return ""; }).then((ok) => { if (ok) { onDone(`${r.student} has been moved. Parents have been told.`); onClose(); } }); };
  return (
    <Modal open title={`Move ${r.student}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <ErrorBanner message={o.error || act.error} />
        <p className="text-[13px] text-slate-600">Now in {r.now_in} · {r.reason}</p>
        {!r.to_bed_id && <Field label="New bed"><SearchSelect className={input} required value={bed} onChange={(e) => setBed(e.target.value)}><option value="">Choose a free bed</option>{free.map((b) => <option key={b.id} value={b.id}>{bedLabel(b)}</option>)}</SearchSelect></Field>}
        <Buttons><button type="submit" className={primary} disabled={act.busy || (!r.to_bed_id && !bed)}>Move</button></Buttons>
      </form>
    </Modal>
  );
}

export function RoomChanges() {
  const asks = useLoad(() => schoolFetch<{ items: Change[] }>("/hostel/room-changes"), []);
  const list = useLoad(residentsList, []);
  const reload = () => { asks.reload(); list.reload(); };
  const act = useDesk(reload);
  const [move, setMove] = useState<Change | null>(null); const [no, setNo] = useState<Change | null>(null); const [done, setDone] = useState("");
  const [f, setF] = useState(() => ({ student_id: "", left_on: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }), reason: REASONS[0]!, inspected: false, keys: false, dues: false }));
  const [why, setWhy] = useState("");
  const residents = list.data?.items ?? [];
  const reject = (reason: string) => { setDone(""); void act.say(async () => { await post(`/hostel/room-changes/${no!.id}`, { action: "reject", reason }); return `${no!.code} rejected.`; }).then((ok) => ok && setNo(null)); };
  const vacate = (e: FormEvent) => {
    e.preventDefault(); setDone("");
    const student = f.student_id || residents[0]!.student_id; const who = residents.find((r) => r.student_id === student)?.student;
    void act.say(async () => { const r = await post<{ bed: string }>("/hostel/vacate", { ...f, student_id: student, other: isOther(f.reason) ? why.trim() : undefined }); return `Bed ${r.bed} is vacated. ${who}'s parents have been told.`; }).then((ok) => ok && setF({ ...f, student_id: "", inspected: false, keys: false, dues: false }));
  };
  return (
    <div data-report>
      <Head title="Room Changes & Vacating" subtitle="Room change and vacating requests. Vacating needs room inspection, keys and dues cleared." />
      <StepStrip active="allocate" />
      <ErrorBanner message={asks.error || list.error || (no ? "" : act.error)} />
      {(done || act.done) && <Done text={done || act.done} />}
      <Loading on={(asks.loading && !asks.data) || (list.loading && !list.data)} />
      {asks.data && list.data && (
        <div className="space-y-4">
          <Table title="Room change requests" noun="requests" exportName="hostel-room-changes" empty="No room change requests. Parents ask from the parent app." head={["Request", "Student name", "Now in", "Reason", "Asked", "Status", ""]}
            rows={asks.data.items.map((r) => { const who = [r.class_label && `Class ${r.class_label}`, r.registration_no].filter(Boolean).join(" · "); return { key: r.id, find: `${r.code} ${r.student} ${r.now_in} ${r.reason}`, out: [r.code, `${r.student} · ${who}`, r.now_in, r.reason, r.asked_on ? day(r.asked_on) : "", r.status],
              cells: [r.code, <span key="n">{r.student}<span className="block text-[11px] text-slate-500">{who}</span></span>, r.now_in, r.reason, r.asked_on ? day(r.asked_on) : "—", <Status key="s" s={r.status} />,
                <span key="b" className="flex justify-end gap-1.5"><button type="button" className={solid} disabled={act.busy} onClick={() => { setDone(""); act.clear(); setMove(r); }}>Move</button><button type="button" className={pill} disabled={act.busy} onClick={() => { setDone(""); act.clear(); if (r.to_bed_id) void act.say(async () => { await post(`/hostel/room-changes/${r.id}`, { action: "reject" }); return "Transfer cancelled."; }); else setNo(r); }}>Reject</button></span>] }; })} />
          <Panel title="Vacate a bed" sub="Student leaving the hostel">
            {residents.length ? (
              <form onSubmit={vacate} className="p-4">
                <div className="space-y-3">
                  <Field label="Resident"><SearchSelect className={input} value={f.student_id || residents[0]!.student_id} onChange={(e) => setF({ ...f, student_id: e.target.value, inspected: false, keys: false, dues: false })}>{residents.map((r) => <option key={r.student_id} value={r.student_id}>{`${r.student} · ${r.bed}`}</option>)}</SearchSelect></Field>
                  <div className="grid gap-3 sm:grid-cols-[13rem_13rem]">
                    <Field label="Leaving on"><WheelDatePicker required className={input} value={f.left_on} onChange={(e) => setF({ ...f, left_on: e.target.value })} /></Field>
                    <Field label="Reason"><select className={input} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
                    <OtherReason show={isOther(f.reason)} value={why} onChange={setWhy} max={50} />
                  </div>
                  <fieldset><legend className="mb-1 text-[12.5px] font-medium text-slate-900">Clearance</legend><div className="flex flex-wrap gap-2">{CHECKS.map(([k, label]) => <label key={k} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[12.5px] text-slate-800"><input type="checkbox" className="h-4 w-4 accent-[#0294CE]" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />{label}</label>)}</div></fieldset>
                </div>
                <Buttons><button type="submit" className={primary} disabled={act.busy || !(f.inspected && f.keys && f.dues)}>Vacate bed</button></Buttons>
              </form>
            ) : <p className="px-5 py-8 text-center text-sm text-slate-400">Nobody is allocated yet.</p>}
          </Panel>
        </div>
      )}
      {move && <MoveDialog r={move} residents={residents} reload={reload} onDone={setDone} onClose={() => setMove(null)} />}
      {no && <Why title={`Reject ${no.code}`} button="Reject request" busy={act.busy} error={act.error} onClose={() => setNo(null)} onSend={reject} />}
    </div>
  );
}

// ═════════════ requests from the parent app ═════════════
interface Ask2 { id: string; code: string; type: string; student: string; class_label: string; parent: string; details: string; sent_on: string; status: string }
export function ParentApplications() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: Ask2[] }>("/hostel/parent-requests"), []);
  const act = useDesk(reload);
  const [no, setNo] = useState<Ask2 | null>(null);
  const approve = (r: Ask2) => void act.say(async () => { const res = await post<{ application?: string; pass?: string }>(`/hostel/parent-requests/${r.id}`, { action: "approve" }); return res.application ? `${r.code} approved. It is now application ${res.application}, waiting for a bed.` : `${r.code} approved.${res.pass ? ` Gate pass ${res.pass} is with security.` : ""}`; });
  const decline = (reason: string) => void act.say(async () => { await post(`/hostel/parent-requests/${no!.id}`, { action: "decline", reason }); return `${no!.code} declined. The parent has been told.`; }).then((ok) => ok && setNo(null));
  return (
    <div data-report>
      <Head title="Parent App Applications" subtitle="Requests sent from the parent and student apps. Your reply goes straight back to them." />
      <ErrorBanner message={error || (no ? "" : act.error)} />
      {act.done && <Done text={act.done} />}
      <Loading on={loading && !x} />
      {x && <Table title="Hostel applications from the parent app" noun="requests" exportName="hostel-parent-app" empty="No requests are waiting." head={["Request", "Child name", "Details", "Sent", "Status", ""]}
        rows={x.items.map((r) => ({ key: r.id, find: `${r.code} ${r.student} ${r.parent} ${r.details}`, out: [r.code, `${r.student} · ${r.class_label} · ${r.parent}`, r.details, day(r.sent_on), r.status],
          cells: [r.code, name(`${r.student}${r.class_label ? ` · ${r.class_label}` : ""}`, r.parent), r.details, day(r.sent_on), <Status key="s" s={r.status} />,
            <span key="b" className="flex justify-end gap-1.5"><button type="button" className={solid} disabled={act.busy} onClick={() => approve(r)}>Approve</button><button type="button" className={pill} disabled={act.busy} onClick={() => { act.clear(); setNo(r); }}>Decline</button></span>] }))} />}
      {no && <Why title={`Decline ${no.code}`} button="Decline request" busy={act.busy} error={act.error} onClose={() => setNo(null)} onSend={decline} />}
    </div>
  );
}
