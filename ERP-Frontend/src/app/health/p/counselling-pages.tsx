"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head, redBtn, whiteBtn } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { useHealth } from "../context";
import { Actions, Buttons, Done, Field, Status, StepStrip, Table, Who, day, input, note, pill, post, solid, todayIst, when } from "./ui";
import { useFlash } from "@/components/admin/toast";
import { askConfirm } from "@/components/admin/dialog";

const API = "/health-desk";
const sub = (p: { class_label: string; registration_no: string }) => `${p.class_label} · ${p.registration_no}`;

/** Who is looking, set by the sign-in: it cannot be switched here, so notes stay with the counsellor. */
function ViewingAs({ counsellor }: { counsellor: string }) {
  const { allowed } = useHealth();
  const seg = (label: string, on: boolean) => <span aria-current={on ? "true" : undefined} title={on ? "Signed in as this" : `Sign in as the ${label.toLowerCase()} to see this view`} className={`px-3 py-1 text-[12px] font-semibold ${on ? "bg-[#026f9b] text-white" : "cursor-not-allowed text-slate-500"}`}>{label}</span>;
  return (
    <div data-noprint="" className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
      <span className="text-[12px] text-slate-600">Viewing as</span>
      <span className="inline-flex overflow-hidden rounded-full border border-slate-200">{seg("Nurse", !allowed.counsel)}{seg("Counsellor", allowed.counsel)}</span>
      <span className="ml-auto text-[12px] text-slate-600">Session notes are confidential. Only the counsellor{counsellor ? ` (${counsellor})` : ""} can read them.</span>
    </div>
  );
}

// ═════════════ notes ═════════════
interface Note { id: string; body: string; shared: boolean; at: string; by: string }
function Notes({ session }: { session: string }) {
  const { allowed } = useHealth();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Note[] }>(`${API}/counselling/${session}/notes`), [session]);
  const act = useAction(reload);
  const [body, setBody] = useState(""); const [shared, setShared] = useState(false);
  const add = async (e: FormEvent) => { e.preventDefault(); if (await act.run(() => post(`${API}/counselling/${session}/notes`, { body, shared }))) { setBody(""); setShared(false); } };
  return (
    <div className="space-y-3">
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !data} />
      {data && (data.items.length ? <ul className="space-y-2">{data.items.map((n) => (
        <li key={n.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] text-slate-900">
          <p className="whitespace-pre-wrap break-words">{n.body}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500"><span>{[n.by, when(n.at)].filter(Boolean).join(" · ")}</span>
            {allowed.counsel && <label className="ml-auto flex items-center gap-1.5"><input type="checkbox" className="accent-[#0294CE]" checked={n.shared} disabled={act.busy} onChange={(e) => void act.run(() => post(`${API}/counselling-notes/${n.id}/share`, { shared: e.target.checked }))} />Shared with the school nurse</label>}</p>
        </li>
      ))}</ul> : <p className="text-[13px] text-slate-500">{allowed.counsel ? "No notes for this session yet." : "The counsellor has shared no notes."}</p>)}
      {allowed.counsel && <form onSubmit={add} className="space-y-2">
        <Field label="Add a note"><textarea className={`${input} min-h-[5.5rem]`} required minLength={2} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <div className="flex flex-wrap items-center justify-between gap-2"><label className="flex items-center gap-2 text-[12.5px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={shared} onChange={(e) => setShared(e.target.checked)} />Share with the school nurse</label><button type="submit" className={solid} disabled={act.busy}>Save note</button></div>
      </form>}
    </div>
  );
}

// ═════════════ appointments ═════════════
interface Appointment { id: string; session_at: string; student: string; class_label: string; registration_no: string; referred_by: string; counsellor: string; status: string; about: string | null }
interface Appointments_ { topics: string[]; counsellors: string[]; counsellor: string; students: { id: string; name: string }[]; items: Appointment[] }
const REFERRERS = ["Class teacher", "Parent", "Nurse", "Self", "Incident"];
export function Appointments() {
  const { allowed, refreshBadges } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Appointments_>(`${API}/counselling`), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const blank = () => ({ student_id: "", date: todayIst(), time: "", referred_by: "Class teacher", incident: "", counsellor: "", about: "" });
  const [f, setF] = useState<ReturnType<typeof blank> | null>(null);
  const [rec, setRec] = useState<Appointment | null>(null); const [r, setR] = useState({ note: "", progress: "Improving", next_on: "", shared: false });
  const [done, setDone] = useFlash("");
  const book = async (e: FormEvent) => {
    e.preventDefault(); if (!f) return; setDone("");
    const referred_by = f.referred_by === "Incident" ? `Incident ${f.incident}`.trim() : f.referred_by;
    if (await act.run(() => post(`${API}/counselling`, { student_id: f.student_id || x?.students[0]?.id, session_at: `${f.date}T${f.time}`, referred_by, counsellor: f.counsellor || x?.counsellors[0], ...(f.about ? { about: f.about } : {}) }))) { setF(null); setDone("Appointment booked."); }
  };
  const missed = async (s: Appointment) => { if (!await askConfirm(`Mark ${s.student}'s appointment as missed?`)) return; setDone(""); void act.run(() => post(`${API}/counselling/${s.id}/status`, { status: "Missed" })); };
  const record = async (e: FormEvent) => {
    e.preventDefault(); if (!rec) return; setDone("");
    if (await act.run(() => post(`${API}/counselling/${rec.id}/record`, { note: r.note, progress: r.progress, next_on: r.next_on || null, shared: r.shared }))) { setRec(null); setDone("Session recorded."); }
  };
  return (
    <div data-report className="space-y-4">
      <Head title="Appointments" subtitle={`Counselling appointments with ${x?.counsellor || "the school counsellor"}. Students can be referred by teachers, parents, the nurse or themselves.`} action={<button type="button" className={redBtn} disabled={!x} onClick={() => { setDone(""); setF(blank()); }}>Book appointment</button>} />
      <StepStrip active="counselling" />
      <ViewingAs counsellor={x?.counsellor ?? ""} />
      <Done text={done} />
      <ErrorBanner message={error || (f || rec ? "" : act.error)} />
      <Loading on={loading && !x} />
      {x && <Table title="Appointments" noun="appointments" exportName="counselling-appointments" empty="No appointments yet." filter={["Scheduled", "Done", "Missed"]} head={["When", "Student name", "About", "Referred by", "Status", ""]}
        rows={x.items.map((s) => ({ key: s.id, find: `${s.student} ${sub(s)} ${s.referred_by} ${s.about ?? ""}`, group: [s.status], out: [when(s.session_at), `${s.student} (${sub(s)})`, s.about === null ? "Confidential" : s.about, s.referred_by, s.status],
          cells: [when(s.session_at), <Who key="s" name={s.student} sub={sub(s)} />, s.about === null ? <Status key="a" s="Confidential" /> : s.about || "—", s.referred_by, <Status key="x" s={s.status} />,
            s.status === "Scheduled" ? <Actions key="b">{allowed.counsel && <button type="button" className={solid} disabled={act.busy} onClick={() => { setDone(""); setR({ note: "", progress: "Improving", next_on: "", shared: false }); setRec(s); }}>Record session</button>}<button type="button" className={pill} disabled={act.busy} onClick={() => missed(s)}>Missed</button></Actions> : null] }))} />}
      <Modal open={!!f} title="Book appointment" onClose={() => setF(null)}>{f && x && <form onSubmit={book} className="space-y-3">
        <ErrorBanner message={act.error} />
        <Field label="Student name"><SearchSelect className={input} required value={f.student_id || x.students[0]?.id || ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SearchSelect></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><WheelDatePicker required min={todayIst()} className={input} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Time"><input type="time" required className={input} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
          <Field label="Referred by"><select className={input} value={f.referred_by} onChange={(e) => setF({ ...f, referred_by: e.target.value })}>{REFERRERS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          {f.referred_by === "Incident" && <Field label="Incident reference"><input className={input} required maxLength={20} placeholder="IR-0066" value={f.incident} onChange={(e) => setF({ ...f, incident: e.target.value })} /></Field>}
          <Field label="About (confidential)"><select className={input} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })}><option value="">Not said yet</option>{x.topics.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Counsellor"><SearchSelect className={input} value={f.counsellor || x.counsellors[0] || ""} onChange={(e) => setF({ ...f, counsellor: e.target.value })}>{x.counsellors.map((s) => <option key={s}>{s}</option>)}</SearchSelect></Field>
        </div>
        <Buttons><button type="button" className={pill} onClick={() => setF(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Book appointment</button></Buttons>
      </form>}</Modal>
      <Modal open={!!rec} wide title={rec ? `Record session · ${rec.student}` : ""} onClose={() => setRec(null)}>{rec && <form onSubmit={record} className="space-y-3">
        <ErrorBanner message={act.error} />
        <Field label="Session note (confidential)"><textarea className={`${input} min-h-[7rem]`} required minLength={2} maxLength={4000} value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Progress"><select className={input} value={r.progress} onChange={(e) => setR({ ...r, progress: e.target.value })}>{["Improving", "Steady", "Watch"].map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Next session (optional)"><WheelDatePicker min={todayIst()} className={input} value={r.next_on} onChange={(e) => setR({ ...r, next_on: e.target.value })} /></Field>
        </div>
        <label className="flex items-center gap-2 text-[12.5px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={r.shared} onChange={(e) => setR({ ...r, shared: e.target.checked })} />Share this note with the school nurse</label>
        <Buttons><button type="button" className={pill} onClick={() => setRec(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Save session</button></Buttons>
      </form>}</Modal>
    </div>
  );
}

// ═════════════ session records ═════════════
interface Rec { id: string; case_code: string; student: string; class_label: string; registration_no: string; number: number; session_at: string; next_on: string | null; progress: string; sessions: { id: string; session_at: string; notes: number }[] }
export function SessionRecords() {
  const { allowed } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: Rec[] }>(`${API}/counselling-records`), []);
  const who = useLoad(() => schoolFetch<{ counsellor: string }>(`${API}/counselling`), []);
  const [open, setOpen] = useState<Rec | null>(null); const [picked, setPicked] = useState("");
  // the nurse can open only the sessions that have a note shared with them
  const readable = (r: Rec) => r.sessions.filter((s) => allowed.counsel || s.notes > 0);
  const session = open ? readable(open).find((s) => s.id === picked) ?? readable(open)[0] : undefined;
  const notes = (r: Rec) => (allowed.counsel ? <button key="n" type="button" className={pill} onClick={() => { setPicked(""); setOpen(r); }}>Open notes</button>
    : readable(r).length ? <button key="n" type="button" className={pill} onClick={() => { setPicked(""); setOpen(r); }}>Shared note</button> : <Status key="n" s="Confidential" />);
  const nth = (r: Rec) => `No. ${r.number} · ${day(r.session_at)}`;
  return (
    <div data-report className="space-y-4">
      <Head title="Session Records" subtitle="Session records. Nurses and other staff see only that a student is being supported, not what was said." />
      <StepStrip active="counselling" />
      <ViewingAs counsellor={who.data?.counsellor ?? ""} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Session records" noun="sessions" exportName="session-records" empty="No sessions have been held yet." head={["Case", "Student name", "Session", "Notes", "Next", "Progress"]}
        rows={x.items.map((r) => ({ key: r.id, find: `${r.case_code} ${r.student} ${sub(r)} ${r.progress}`, out: [r.case_code, `${r.student} (${sub(r)})`, nth(r), "Confidential", r.next_on ? day(r.next_on) : "", r.progress],
          cells: [r.case_code || "—", <Who key="s" name={r.student} sub={sub(r)} />, nth(r), notes(r), r.next_on ? day(r.next_on) : "—", r.progress ? <Status key="p" s={r.progress} /> : "—"] }))} />}
      <Modal open={!!open} wide title={open ? `${open.case_code ? `${open.case_code} · ` : ""}${open.student}` : ""} onClose={() => { setOpen(null); reload(); }}>{open && session && <div className="space-y-3">
        <Field label="Session"><select className={input} value={session.id} onChange={(e) => setPicked(e.target.value)}>{readable(open).map((s) => <option key={s.id} value={s.id}>{when(s.session_at)}</option>)}</select></Field>
        <Notes key={session.id} session={session.id} />
        <Buttons><button type="button" className={pill} onClick={() => { setOpen(null); reload(); }}>Close</button></Buttons>
      </div>}</Modal>
    </div>
  );
}

// ═════════════ referrals ═════════════
interface Referral { id: string; code: string; student: string; class_label: string; registration_no: string; referred_to: string; why: string | null; confidential: boolean; opened_on: string; update: string; status: string }
export function Referrals() {
  const { allowed } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ students: { id: string; name: string }[]; items: Referral[] }>(`${API}/referrals`), []);
  const who = useLoad(() => schoolFetch<{ counsellor: string }>(`${API}/counselling`), []);
  const act = useAction(reload);
  const [edit, setEdit] = useState<Referral | null>(null); const [u, setU] = useState({ update: "", close: false });
  const [f, setF] = useState<{ student_id: string; referred_to: string; why: string; confidential: boolean } | null>(null);
  const save = async (e: FormEvent) => { e.preventDefault(); if (edit && await act.run(() => post(`${API}/referrals/${edit.id}`, u))) setEdit(null); };
  const add = async (e: FormEvent) => { e.preventDefault(); if (f && await act.run(() => post(`${API}/referrals`, { ...f, student_id: f.student_id || x?.students[0]?.id }))) setF(null); };
  return (
    <div data-report className="space-y-4">
      <Head title="Referrals" subtitle="Students referred to specialists outside school, and follow-ups due." action={<button type="button" className={whiteBtn} disabled={!x} onClick={() => setF({ student_id: "", referred_to: "", why: "", confidential: allowed.counsel })}>Add referral</button>} />
      <StepStrip active="counselling" />
      <ViewingAs counsellor={who.data?.counsellor ?? ""} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Referrals" noun="referrals" search={false} exportName="referrals" empty="No referrals yet." head={["Ref.", "Student name", "Referred to", "Why", "On", "Update", ""]}
        rows={x.items.map((r) => ({ key: r.id, find: `${r.code} ${r.student} ${r.referred_to}`, out: [r.code, `${r.student} (${sub(r)})`, r.referred_to, r.why === null ? "Confidential" : r.why, day(r.opened_on), [r.update, r.status === "Closed" && "closed"].filter(Boolean).join(" · ")],
          cells: [r.code, <Who key="s" name={r.student} sub={sub(r)} />, r.referred_to, r.why === null ? <Status key="w" s="Confidential" /> : r.why || "—", day(r.opened_on), [r.update, r.status === "Closed" && "closed"].filter(Boolean).join(" · ") || "—",
            r.status === "Open" ? <button key="u" type="button" className={pill} onClick={() => { setU({ update: r.update, close: false }); setEdit(r); }}>Update</button> : null] }))} />}
      <Modal open={!!edit} title={edit ? `Update · ${edit.code} · ${edit.student}` : ""} onClose={() => setEdit(null)}>{edit && <form onSubmit={save} className="space-y-3">
        <ErrorBanner message={act.error} />
        <Field label="What has happened"><input className={input} required minLength={2} maxLength={200} placeholder="Appointment 12 Nov" value={u.update} onChange={(e) => setU({ ...u, update: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-[12.5px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={u.close} onChange={(e) => setU({ ...u, close: e.target.checked })} />Close this referral</label>
        <Buttons><button type="button" className={pill} onClick={() => setEdit(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Save</button></Buttons>
      </form>}</Modal>
      <Modal open={!!f} title="Add referral" onClose={() => setF(null)}>{f && x && <form onSubmit={add} className="space-y-3">
        <ErrorBanner message={act.error} />
        <Field label="Student name"><SearchSelect className={input} required value={f.student_id || x.students[0]?.id || ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SearchSelect></Field>
        <Field label="Referred to"><input className={input} required minLength={2} maxLength={120} value={f.referred_to} onChange={(e) => setF({ ...f, referred_to: e.target.value })} /></Field>
        <Field label="Why"><input className={input} required minLength={2} maxLength={200} value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} /></Field>
        {allowed.counsel && <label className="flex items-center gap-2 text-[12.5px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={f.confidential} onChange={(e) => setF({ ...f, confidential: e.target.checked })} />Keep the reason confidential</label>}
        <Buttons><button type="button" className={pill} onClick={() => setF(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Add referral</button></Buttons>
      </form>}</Modal>
    </div>
  );
}

// ═════════════ parent and student requests ═════════════
interface Ask { id: string; code: string; child: string; class_label: string; parent: string; details: string; sent_on: string; status: string }
export function Requests() {
  const { refreshBadges } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ counsellors: string[]; items: Ask[] }>(`${API}/counselling-requests`), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const [book, setBook] = useState<Ask | null>(null); const [f, setF] = useState({ date: todayIst(), time: "", counsellor: "" }); const [done, setDone] = useFlash("");
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!book) return;
    if (await act.run(() => post(`${API}/counselling-requests/${book.id}`, { action: "book", session_at: `${f.date}T${f.time}`, counsellor: f.counsellor || x?.counsellors[0] }))) { setDone(`${book.code} booked. The parent was told.`); setBook(null); }
  };
  const decline = async (r: Ask) => { if (!await askConfirm(`Decline ${r.code}?`)) return; setDone(""); void act.run(() => post(`${API}/counselling-requests/${r.id}`, { action: "decline" })).then((ok) => ok && setDone(`${r.code} declined. The parent was told.`)); };
  return (
    <div data-report className="space-y-4">
      <Head title="Parent and Student Requests" subtitle="Requests sent from the parent and student apps. Your reply goes straight back to them." />
      <Done text={done} />
      <ErrorBanner message={error || (book ? "" : act.error)} />
      <Loading on={loading && !x} />
      {x && <Table title="Counselling requests" noun="requests" exportName="counselling-requests" empty="No counselling requests." head={["Request", "Child name", "Details", "Sent", "Status", ""]}
        rows={x.items.map((r) => ({ key: r.id, find: `${r.code} ${r.child} ${r.parent} ${r.details} ${r.status}`, out: [r.code, `${r.child} ${r.class_label} (${r.parent})`, r.details, day(r.sent_on), r.status], cells: [r.code, <span key="c"><b className="block font-semibold text-slate-900">{[r.child, r.class_label].filter(Boolean).join(" · ")}</b><span className="block text-[11px] text-[#026f9b]">{r.parent}</span></span>, r.details, day(r.sent_on), <Status key="s" s={r.status} />,
          r.status === "Sent" ? <Actions key="a"><button type="button" className={solid} disabled={act.busy} onClick={() => { setDone(""); setF({ date: todayIst(), time: "", counsellor: "" }); setBook(r); }}>Book</button><button type="button" className={pill} disabled={act.busy} onClick={() => decline(r)}>Decline</button></Actions> : null] }))} />}
      <Modal open={!!book} title={book ? `Book · ${book.code} · ${book.child}` : ""} onClose={() => setBook(null)}>{book && <form onSubmit={save} className="space-y-3">
        <ErrorBanner message={act.error} />
        <p className={note}>{book.details}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><WheelDatePicker required min={todayIst()} className={input} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Time"><input type="time" required className={input} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        </div>
        <Field label="Counsellor"><SearchSelect className={input} value={f.counsellor || x?.counsellors[0] || ""} onChange={(e) => setF({ ...f, counsellor: e.target.value })}>{(x?.counsellors ?? []).map((s) => <option key={s}>{s}</option>)}</SearchSelect></Field>
        <Buttons><button type="button" className={pill} onClick={() => setBook(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Book</button></Buttons>
      </form>}</Modal>
    </div>
  );
}
