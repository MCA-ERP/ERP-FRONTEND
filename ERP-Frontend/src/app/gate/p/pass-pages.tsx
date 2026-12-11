"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Row } from "../../school/s/dash-pages";
import { Head } from "../../teacher/t/head";
import { Loading, day } from "../../teacher/t/dash-pages";
import { useGate } from "../context";
import { goTo } from "./menu-config";
import { StepStrip } from "./strip";
import { Avatar, Done, Field, Status, Table, dash, initials, input, name, pill, post, primary, printCard, solid } from "./ui";
import { useFlash } from "@/components/admin/toast";

export type PassTab = "student-passes" | "staff-passes" | "material-passes" | "pickup-requests";
interface Pass {
  id: string; code: string; for_kind: "Student" | "Staff" | "Material"; name: string; class_dept: string; reason: string; details: string; out_at: string | null; pass_date: string; status: string; picked_up_by: string;
  collector_name: string; collector_relation: string; collector_mobile: string; pickup_via: string; otp_to: string; requested_at: string | null; return_by: string | null; returned_at: string | null; items: string; returnable: boolean; admission_no?: string; quantity: number; going_to: string; vehicle_no: string; back_on: string | null;
}
const shownStatus = (p: Pass) => (p.status === "Left" && (p.for_kind !== "Student" || p.returnable) ? "Out" : p.status);
const dated = (p: Pass) => (p.pass_date === new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) ? "" : day(p.pass_date));

function passRows(p: Pass): [string, string][] {
  return [["Student name", p.name], ["Class", p.class_dept], ["Reason", p.details ? `${p.reason} · ${p.details}` : p.reason], ["Picked up by", p.picked_up_by], ["Collector mobile", p.collector_mobile], ["Check", p.pickup_via === "OTP" ? `Code sent to ${p.otp_to.toLowerCase() || "parent"}` : p.pickup_via], ["Date", day(p.pass_date)], ["Requested", p.requested_at ?? ""], ["Left at", p.status === "Left" ? p.out_at ?? "" : ""], ["Status", p.status]];
}

/** "Pass" opens the pass: print it, and let it out, take it back or cancel it. Approval happens elsewhere. */
function usePassDialog(reload: () => void) {
  const { school, refreshBadges } = useGate();
  const act = useAction(() => { reload(); refreshBadges(); });
  const [view, setView] = useState<Pass | null>(null);
  const move = async (p: Pass, action: "left" | "returned" | "cancel") => { if (await act.run(() => post(`/gate/passes/${p.id}/action`, { action }))) setView(null); };
  const buttons = (p: Pass) => (
    <span className="flex justify-end gap-1.5">
      {p.status !== "Pending approval" && !["Rejected", "Cancelled"].includes(p.status) && <button type="button" className={pill} onClick={() => setView(p)}>Pass</button>}
      {p.status === "Pending approval" && <button type="button" className={pill} disabled={act.busy} onClick={() => void move(p, "cancel")}>Cancel</button>}
    </span>
  );
  const modal: ReactNode = (
    <Modal open={!!view} title={view ? `${view.code} · ${view.name}` : ""} onClose={() => setView(null)}>
      {view && <>
        <ErrorBanner message={act.error} />
        <dl>{passRows(view).filter(([, v]) => v).map(([k, v]) => <Row key={k} k={k} v={v} />)}</dl>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className={pill} onClick={() => printCard(school.name, "Student gate pass", view.code, passRows(view).filter(([, v]) => v))}>Print</button>
          {view.status === "Expected" && <><button type="button" className={pill} disabled={act.busy} onClick={() => void move(view, "cancel")}>Cancel pass</button><button type="button" className={solid} disabled={act.busy} onClick={() => void move(view, "left")}>Mark left</button></>}
          {view.status === "Left" && view.returnable && <button type="button" className={solid} disabled={act.busy} onClick={() => void move(view, "returned")}>Mark back</button>}
        </div>
      </>}
    </Modal>
  );
  return { buttons, modal, error: act.error };
}

// ═════════════ student passes ═════════════
interface Board { reasons: string[]; students: { id: string; name: string; class_label: string; admission_no: string }[]; items: Pass[] }
interface Adult { id: string; name: string; relation: string; mobile: string }
interface Pickup { student: { id: string; first_name: string }; authorised: Adult[]; receivers: { id: string; name: string; relation: string }[]; approver: string }
interface Ask { id: string; student_id: string; student: string; class_label: string; parent: string; date: string; time: string; collector: string; phone: string; note: string; code: string; status: string; due: boolean; raised_on: string }
const digits = (s: string) => s.replace(/\D/g, "").slice(-10);

function Collect({ studentId, request, reasons, onDone }: { studentId: string; request?: Ask; reasons: string[]; onDone: (text: string) => void }) {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Pickup>(`/gate/passes/students/${studentId}/pickup`), [studentId]);
  const act = useAction(() => undefined);
  const [chosen, setChosen] = useState(""); const [reason, setReason] = useState(""); const [details, setDetails] = useState(request ? request.note : "");
  const [other, setOther] = useState({ collector_name: request?.collector ?? "", collector_relation: "", collector_mobile: request?.phone ?? "", guardian_id: "" });
  const [sent, setSent] = useState<{ otp_id: string; sent_to: string; minutes: number } | null>(null); const [code, setCode] = useState("");
  const [warn, setWarn] = useState(false); const [notListed, setNotListed] = useState(false);
  if (!x) return <div className="px-4 pb-4"><ErrorBanner message={error} /><Loading on={loading} /></div>;
  // a pickup request from the parent app pre-selects the listed adult with that mobile, else "someone else"
  const asked = request ? x.authorised.find((a) => digits(a.mobile) === digits(request.phone))?.id ?? "else" : "";
  const pick = chosen || asked || x.authorised[0]?.id || "else";
  const receiver = other.guardian_id || x.receivers[0]?.id || "";
  const change = (k: keyof typeof other) => (e: { target: { value: string } }) => { setOther({ ...other, [k]: e.target.value }); setSent(null); setCode(""); setWarn(false); setNotListed(false); };
  const send = () => void act.run(async () => {
    try { setSent(await post("/gate/passes/students/code", { student_id: studentId, ...other, guardian_id: receiver, not_listed_person: notListed || undefined })); setCode(""); }
    catch (err) { if (err instanceof Error && /possible watch list match/i.test(err.message)) setWarn(true); throw err; }
  });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    let made: { code: string; approver: string } | null = null;
    if (await act.run(async () => { made = await post("/gate/passes/students", { student_id: studentId, reason: reason || reasons[0], details: details || undefined, request_id: request?.id, ...(pick === "else" ? { otp_id: sent?.otp_id, otp_token: code } : { guardian_id: pick }) }); })) {
      const m = made as unknown as { code: string; approver: string };
      onDone(`${m.code} requested. Waiting for ${m.approver} to approve.`);
    }
  };
  const card = (on: boolean) => `flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 ${on ? "border-[#0294CE] bg-[#f3f9fd]" : "border-slate-200 bg-white hover:border-[#41afda]"}`;
  return (
    <form onSubmit={save}>
      <div className="space-y-3 px-4 pb-4">
        <ErrorBanner message={act.error} />
        <fieldset>
          <legend className="mb-1 text-[12.5px] font-medium text-slate-900">Authorised to pick up {x.student.first_name}</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {x.authorised.map((a) => <label key={a.id} className={card(pick === a.id)}><input type="radio" name="collector" className="accent-[#0294CE]" checked={pick === a.id} onChange={() => setChosen(a.id)} /><Avatar text={initials(a.name)} />{name(a.name, `${a.relation}${a.mobile ? ` · ${a.mobile}` : ""}`)}</label>)}
            <label className={card(pick === "else")}><input type="radio" name="collector" className="accent-[#0294CE]" checked={pick === "else"} onChange={() => setChosen("else")} /><Avatar text="?" />{name("Someone else", "Needs an OTP from the parent")}</label>
          </div>
        </fieldset>
        {pick === "else" && (x.receivers.length ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Collector's name"><input className={input} required maxLength={80} value={other.collector_name} onChange={change("collector_name")} /></Field>
              <Field label="Relation"><input className={input} required maxLength={40} placeholder="Aunt, neighbour…" value={other.collector_relation} onChange={change("collector_relation")} /></Field>
              <Field label="Collector's mobile"><input className={input} required type="tel" maxLength={20} placeholder="+91" value={other.collector_mobile} onChange={change("collector_mobile")} /></Field>
              <Field label="Send the OTP to"><select className={input} value={receiver} onChange={change("guardian_id")}>{x.receivers.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.relation}</option>)}</select></Field>
            </div>
            {warn && <label className="flex items-center gap-2 text-[13px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={notListed} onChange={(e) => setNotListed(e.target.checked)} />I checked the ID: this is not the person on the watch list</label>}
            <div className="flex flex-wrap items-end gap-3">
              <button type="button" className={pill} disabled={act.busy || !other.collector_name || !other.collector_relation || !other.collector_mobile} onClick={send}>{sent ? "Send again" : "Send OTP"}</button>
              {sent && <><Field label="OTP from the parent"><input className={`${input} w-40`} required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} /></Field><p className="pb-2 text-[12px] text-slate-600">Sent to {sent.sent_to}. Valid for {sent.minutes} minutes.</p></>}
            </div>
          </div>
        ) : <p className="rounded-xl border border-[#f1d9a6] bg-[#fff8e6] px-3.5 py-2.5 text-[12.5px] text-slate-800">No parent mobile or email is on record, so a code cannot be sent. The school office can add it under Students.</p>)}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Reason"><select className={input} value={reason || reasons[0]} onChange={(e) => setReason(e.target.value)}>{reasons.map((r) => <option key={r}>{r}</option>)}</select></Field>
          <Field label="Details"><input className={input} maxLength={200} placeholder="Optional" value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
        </div>
        {!x.approver && <p className="text-[12px] text-slate-600">This class has no class teacher set, so the School Admin approves.</p>}
      </div>
      <div className="flex justify-end border-t border-slate-100 px-4 py-3"><button type="submit" className={primary} disabled={act.busy || (pick === "else" && (!sent || code.length !== 6))}>Request gate pass</button></div>
    </form>
  );
}

function StudentPasses() {
  const params = useSearchParams(); const router = useRouter();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Board>("/gate/passes/students"), []);
  const requestId = params.get("request");
  const asks = useLoad(() => (requestId ? schoolFetch<{ items: Ask[] }>("/gate/pickup-requests") : Promise.resolve({ items: [] as Ask[] })), [requestId]);
  const dialog = usePassDialog(reload);
  const [picked, setPicked] = useState(""); const [done, setDone] = useFlash(""); const [form, setForm] = useState(0);
  const request = asks.data?.items.find((a) => a.id === requestId && a.status === "Sent");
  const student = picked || request?.student_id || params.get("student") || x?.students[0]?.id || "";
  return (
    <div data-report>
      <Head title="Student Passes" subtitle="A student can leave early only with an authorised adult. Anyone not on the list needs an OTP from the parent. The class teacher approves." />
      <StepStrip active="student" />
      <Done text={done} />
      <ErrorBanner message={error || asks.error || dialog.error} />
      <Loading on={(loading && !x) || (!!requestId && asks.loading)} />
      {x && !(requestId && asks.loading) && (
        <div className="space-y-4">
          <div data-noprint="">
            <Panel title="New student gate pass" sub={request ? `For pickup request ${request.code} from ${request.parent}` : undefined}>
              {x.students.length ? <>
                <div className="px-4 py-3"><Field label="Student name"><SearchSelect className={input} aria-label="Student name" value={student} onChange={(e) => { setPicked(e.target.value); setDone(""); if (requestId) router.replace(goTo("passes", "student-passes")); }}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name} · Class {s.class_label.replace(/^(Grade|Class)\s+/i, "")}</option>)}</SearchSelect></Field></div>
                <Collect key={`${student}:${request?.id ?? ""}:${form}`} studentId={student} request={request && request.student_id === student ? request : undefined} reasons={x.reasons} onDone={(t) => { setDone(t); setForm((n) => n + 1); reload(); if (requestId) router.replace(goTo("passes", "student-passes")); }} />
              </> : <p className="px-4 py-8 text-center text-sm text-slate-400">No students are enrolled this year.</p>}
            </Panel>
          </div>
          <Table title="Student gate passes today" noun="passes" exportName="student-gate-passes" empty="No student gate passes today." head={["Pass", "Student name", "Reason", "Picked up by", "Requested", "Left at", "Status", ""]}
            rows={x.items.map((p) => { const tag = p.pickup_via === "OTP" ? `OTP to ${p.otp_to.toLowerCase() || "parent"}` : p.pickup_via; return { key: p.id, find: `${p.code} ${p.name} ${p.class_dept} ${p.picked_up_by} ${p.status}`, out: [p.code, p.name, p.reason, `${p.picked_up_by} ${tag}`.trim(), p.requested_at, p.status === "Left" ? p.out_at : "", p.status],
              cells: [p.code, name(p.name, [p.class_dept && `Class ${p.class_dept.replace(/^(Grade|Class)\s+/i, "")}`, p.admission_no, dated(p)].filter(Boolean).join(" · ")), p.details || p.reason, <span key="c">{name(p.collector_name || p.picked_up_by || "—", p.collector_relation)}{tag && <span className="mt-0.5 block"><span className="inline-flex items-center rounded-full bg-[#d9efe8] px-2 py-0.5 text-[11px] font-semibold text-[#065740]">{tag}</span></span>}</span>, dash(p.requested_at), p.status === "Left" ? dash(p.out_at) : "—", <Status key="s" s={p.status} />, dialog.buttons(p)] }; })} />
          {dialog.modal}
        </div>
      )}
    </div>
  );
}

// ═════════════ staff passes ═════════════
const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const clock = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
const hourFrom = (n: number) => `${String(Math.min(23, Number(clock().slice(0, 2)) + n)).padStart(2, "0")}:00`;
/** Out past the time they said they would be back. */
const overdue = (p: Pass) => p.status === "Left" && !!p.return_by && (p.pass_date < todayIso() || clock() > p.return_by);

function useMove(reload: () => void) {
  const { refreshBadges } = useGate();
  const act = useAction(() => { reload(); refreshBadges(); });
  const move = (p: Pass, action: "left" | "returned" | "cancel") => void act.run(() => post(`/gate/passes/${p.id}/action`, { action }));
  return { act, move };
}

interface StaffBoard { reasons: string[]; staff: { id: string; name: string; designation: string }[]; items: (Pass & { designation: string; approver: string })[] }
function StaffPasses() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<StaffBoard>("/gate/passes/staff"), []);
  const { act, move } = useMove(reload);
  const [f, setF] = useState(() => ({ staff_id: "", reason: "", out_at: hourFrom(1), return_by: hourFrom(2) })); const [done, setDone] = useFlash("");
  const staff = f.staff_id || x?.staff[0]?.id || ""; const reason = f.reason || x?.reasons[0] || "";
  const save = async (e: FormEvent) => { e.preventDefault(); setDone(""); let code = ""; if (await act.run(async () => { code = (await post<{ code: string }>("/gate/passes/staff", { ...f, staff_id: staff, reason })).code; })) setDone(`${code} requested. Waiting for the Principal or Vice Principal to approve.`); };
  const action = (p: Pass) => (p.status === "Left" ? <button type="button" className={solid} disabled={act.busy} onClick={() => move(p, "returned")}>Mark back</button>
    : p.status === "Expected" ? <button type="button" className={solid} disabled={act.busy} onClick={() => move(p, "left")}>Mark out</button>
    : p.status === "Pending approval" ? <button type="button" className={pill} disabled={act.busy} onClick={() => move(p, "cancel")}>Cancel</button> : null);
  return (
    <div data-report>
      <Head title="Staff Passes" subtitle="Staff leaving campus during school hours need a gate pass approved by the Principal or Vice Principal." />
      <StepStrip active="staff" />
      <Done text={done} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <form onSubmit={save} data-noprint="">
            <Panel title="New staff gate pass">
              <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Staff member"><SearchSelect className={input} aria-label="Staff member" value={staff} onChange={(e) => setF({ ...f, staff_id: e.target.value })}>{x.staff.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.designation}</option>)}</SearchSelect></Field>
                <Field label="Reason"><select className={input} value={reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>{x.reasons.map((r) => <option key={r}>{r}</option>)}</select></Field>
                <Field label="Going out at"><input className={input} type="time" required value={f.out_at} onChange={(e) => setF({ ...f, out_at: e.target.value })} /></Field>
                <Field label="Back by"><input className={input} type="time" required value={f.return_by} onChange={(e) => setF({ ...f, return_by: e.target.value })} /></Field>
              </div>
              <div className="flex justify-end border-t border-slate-100 px-4 py-3"><button type="submit" className={primary} disabled={act.busy || !staff}>Request</button></div>
            </Panel>
          </form>
          <Table title="Staff gate passes today" noun="passes" exportName="staff-gate-passes" empty="No staff gate passes today." head={["Pass", "Staff", "Reason", "Out", "Back by", "Returned", "Status", ""]}
            rows={x.items.map((p) => { const out = p.out_at; return { key: p.id, find: `${p.code} ${p.name} ${p.designation} ${p.reason} ${p.status}`, out: [p.code, p.name, p.reason, out, p.return_by, p.returned_at ?? (overdue(p) ? "Late" : ""), shownStatus(p)],
              cells: [p.code, name(p.name, [p.designation, dated(p)].filter(Boolean).join(" · ")), p.reason, dash(out), dash(p.return_by), overdue(p) ? <Status key="r" s="Late" /> : dash(p.returned_at), <span key="s"><Status s={shownStatus(p)} />{p.approver && <span className="mt-0.5 block text-[11px] text-slate-500">{p.approver}</span>}</span>, <span key="a" className="flex justify-end">{action(p)}</span>] }; })} />
        </div>
      )}
    </div>
  );
}

// ═════════════ material passes ═════════════
function MaterialPasses() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ today: string; items: Pass[] }>("/gate/passes/material"), []);
  const { act, move } = useMove(reload);
  const blank = () => ({ items: "", quantity: "1", type: "Returnable", going_to: "", carried_by: "", vehicle_no: "", back_on: new Date(Date.now() + 7 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) });
  const [f, setF] = useState(blank); const [done, setDone] = useFlash("");
  const returnable = f.type === "Returnable";
  const set = (k: keyof ReturnType<typeof blank>) => (e: { target: { value: string } }) => setF((was) => ({ ...was, [k]: e.target.value }));
  const save = async (e: FormEvent) => {
    e.preventDefault(); setDone(""); let code = "";
    if (await act.run(async () => { code = (await post<{ code: string }>("/gate/passes/material", { items: f.items, quantity: Number(f.quantity), returnable, going_to: f.going_to, carried_by: f.carried_by, vehicle_no: f.vehicle_no || undefined, back_on: returnable ? f.back_on : undefined })).code; })) { setF(blank()); setDone(`${code} issued.`); }
  };
  const state = (p: Pass) => (p.status === "Left" ? (p.returnable ? "Out" : "Done") : p.status);
  return (
    <div data-report>
      <Head title="Material Passes" subtitle="Anything leaving the campus needs a material gate pass: returnable (repairs, loans) or non-returnable (scrap, returns to suppliers)." />
      <StepStrip active="staff" />
      <Done text={done} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <form onSubmit={save} data-noprint="">
            <Panel title="New material gate pass">
              <div className="space-y-3 px-4 py-4">
                <Field label="Items"><input className={input} required minLength={2} maxLength={300} placeholder="For example, 2 printers for repair" value={f.items} onChange={set("items")} /></Field>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Field label="Quantity"><input className={input} required type="number" min={1} max={100000} value={f.quantity} onChange={set("quantity")} /></Field>
                  <Field label="Type"><select className={input} value={f.type} onChange={set("type")}><option>Returnable</option><option>Non-returnable</option></select></Field>
                  <Field label="Going to"><input className={input} required minLength={2} maxLength={80} placeholder="Supplier or place" value={f.going_to} onChange={set("going_to")} /></Field>
                  <Field label="Carried by"><input className={input} required minLength={2} maxLength={80} value={f.carried_by} onChange={set("carried_by")} /></Field>
                  <Field label="Vehicle number"><input className={input} maxLength={20} placeholder="Optional" value={f.vehicle_no} onChange={set("vehicle_no")} /></Field>
                  <div><Field label="Expected back"><input className={input} type="date" required={returnable} disabled={!returnable} min={x.today} value={returnable ? f.back_on : ""} onChange={set("back_on")} /></Field><p className="mt-1 text-[11.5px] text-slate-500">Returnable items only</p></div>
                </div>
              </div>
              <div className="flex justify-end border-t border-slate-100 px-4 py-3"><button type="submit" className={primary} disabled={act.busy}>Issue pass</button></div>
            </Panel>
          </form>
          <Table title="Material gate passes" noun="passes" exportName="material-gate-passes" empty="No material gate passes yet." head={["Pass", "Date", "Items", "Type", "To", "Back by", "Status", ""]}
            rows={x.items.map((p) => { const type = p.returnable ? "Returnable" : "Non-returnable"; const who = [p.name, p.vehicle_no].filter(Boolean).join(" · "); return { key: p.id, find: `${p.code} ${p.items} ${p.going_to} ${p.name} ${p.vehicle_no}`, out: [p.code, day(p.pass_date), `${p.items} × ${p.quantity}`, type, `${p.going_to} · ${who}`, p.back_on ? day(p.back_on) : "", state(p)],
              cells: [p.code, day(p.pass_date), <span key="i"><b className="font-semibold text-slate-900">{p.items}</b> × {p.quantity}</span>, <Status key="t" s={type} />, <span key="to"><span className="block">{p.going_to}</span><span className="block text-[11px] text-slate-500">{who}</span></span>, p.back_on ? day(p.back_on) : "—", <Status key="s" s={state(p)} />, p.status === "Left" && p.returnable ? <span key="a" className="flex justify-end"><button type="button" className={solid} disabled={act.busy} onClick={() => move(p, "returned")}>Returned</button></span> : null] }; })} />
        </div>
      )}
    </div>
  );
}

// ═════════════ pickup requests from the parent app ═════════════
function PickupRequests() {
  const router = useRouter(); const { refreshBadges } = useGate();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: Ask[] }>("/gate/pickup-requests"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const [no, setNo] = useState<Ask | null>(null); const [reason, setReason] = useState("");
  const decline = async (e: FormEvent) => { e.preventDefault(); if (no && await act.run(() => post(`/gate/pickup-requests/${no.id}/decline`, { reason }))) { setNo(null); setReason(""); } };
  const asked = (a: Ask) => [a.date && `${a.date === todayIso() ? "Today" : day(a.date)} ${a.time}`, [a.collector, a.phone].filter(Boolean).join(", "), a.note].filter(Boolean).join(" · ");
  return (
    <div data-report>
      <Head title="Pickup Requests" subtitle="Requests sent from the parent and student apps. Your reply goes straight back to them." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Early pickup requests" noun="requests" exportName="pickup-requests" empty="No pickup requests in the last 30 days." head={["Request", "Child name", "Details", "Sent", "Status", ""]}
        rows={x.items.map((a) => ({ key: a.id, find: `${a.code} ${a.student} ${a.parent} ${a.collector}`, out: [a.code, `${a.student} · ${a.class_label}`, asked(a), day(a.raised_on), a.status], cells: [a.code, name([a.student, a.class_label].filter(Boolean).join(" · "), a.parent), asked(a), day(a.raised_on), <Status key="s" s={a.status} />,
          a.status === "Sent" ? <span key="a" className="flex justify-end gap-1.5">{a.due && a.student_id && <button type="button" className={solid} onClick={() => router.push(`${goTo("passes", "student-passes")}&request=${a.id}`)}>Issue pass</button>}<button type="button" className={pill} onClick={() => { setReason(""); setNo(a); }}>Decline</button></span> : null] }))} />}
      <Modal open={!!no} title={no ? `Decline ${no.code} · ${no.student}` : ""} onClose={() => setNo(null)}>
        {no && <form onSubmit={decline} className="space-y-3">
          <ErrorBanner message={act.error} />
          <Field label="Reason the parent will see"><textarea className={`${input} min-h-[5rem]`} required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={pill} onClick={() => setNo(null)}>Close</button><button type="submit" className={solid} disabled={act.busy}>Decline request</button></div>
        </form>}
      </Modal>
    </div>
  );
}

export function PassPage({ tab }: { tab: PassTab }) {
  if (tab === "student-passes") return <StudentPasses />;
  if (tab === "staff-passes") return <StaffPasses />;
  if (tab === "material-passes") return <MaterialPasses />;
  return <PickupRequests />;
}
