"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head, whiteBtn } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { useHealth } from "../context";
import { Actions, Buttons, Done, Field, Lines, Status, StepStrip, Table, Tile, Tiles, Who, clock, day, input, num, pill, plusDays, post, solid, todayIst, useFind } from "./ui";
import { useFlash } from "@/components/admin/toast";
import { askConfirm } from "@/components/admin/dialog";

const API = "/health-desk";
const sub = (p: { class_label: string; registration_no: string }) => `${p.class_label} · ${p.registration_no}`;
/** Opens a short-lived link to a parent's document. */
const openDoc = (path: string, run: (fn: () => Promise<unknown>) => Promise<boolean>) => void run(async () => { const r = await schoolFetch<{ url: string }>(path); window.open(r.url, "_blank", "noopener,noreferrer"); });

// ═════════════ health profiles ═════════════
interface Profile {
  id: string; name: string; class_label: string; registration_no: string; has_profile: boolean; blood_group: string; allergies: string; severe_allergy: boolean; conditions: string;
  doctor_name: string; doctor_phone: string; insurance: string; care_note: string; contact1_name: string; contact1_mobile: string; contact2_name: string; contact2_mobile: string; updated_on: string | null;
}
interface Full {
  profile: Profile; vaccines: { vaccine: string; status: string }[]; visits: { visit_date: string; complaint: string; treatment: string; status: string }[];
  incidents: { code: string; incident_date: string; what: string; severity: string; status: string }[];
  screenings: { screened_on: string; height_cm: number | null; weight_kg: number | null; vision: string; checkup: string; status: string }[];
  medicines: { medicine: string; dose_when: string; until: string; consent: boolean; status: string }[];
}
const doctor = (p: Profile) => [p.doctor_name, p.doctor_phone].filter(Boolean).join(" · ");
const History = ({ title, rows }: { title: string; rows: string[] }) => (
  <div><p className="text-[12px] font-semibold uppercase tracking-wide text-slate-500">{title}</p>{rows.length ? <ul className="mt-1 space-y-0.5 text-[13px] text-slate-900">{rows.map((r, i) => <li key={i}>{r}</li>)}</ul> : <p className="mt-1 text-[13px] text-slate-500">None recorded.</p>}</div>
);
function ProfileDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error } = useLoad(() => schoolFetch<Full>(`${API}/profiles/${id}`), [id]);
  const p = data?.profile;
  return (
    <Modal open wide title={p ? `${p.name} · ${p.class_label}` : "Health profile"} onClose={onClose}>
      <ErrorBanner message={error} />
      <Loading on={!data && !error} />
      {data && p && <div className="space-y-4">
        <Lines rows={[["Blood group", p.blood_group], ["Allergies", p.allergies ? `${p.severe_allergy ? "Severe: " : ""}${p.allergies}` : "None"], ["Conditions", p.conditions || "None"], ["What to do", p.care_note], ["Family doctor", doctor(p)], ["Insurance", p.insurance], ["First contact", [p.contact1_name, p.contact1_mobile].filter(Boolean).join(" · ")], ["Second contact", [p.contact2_name, p.contact2_mobile].filter(Boolean).join(" · ")], ["Updated", p.updated_on ? day(p.updated_on) : "—"]]} />
        <History title="Vaccinations" rows={data.vaccines.map((v) => `${v.vaccine}: ${v.status}`)} />
        <History title="Medicines" rows={data.medicines.map((m) => `${m.medicine} · ${m.dose_when} · until ${day(m.until)} · consent ${m.consent ? "signed" : "not signed"} · ${m.status}`)} />
        <History title="Medical room visits" rows={data.visits.map((v) => `${day(v.visit_date)} · ${v.complaint} · ${v.treatment} · ${v.status}`)} />
        <History title="Incidents" rows={data.incidents.map((i) => `${i.code} · ${day(i.incident_date)} · ${i.what} · ${i.severity} · ${i.status}`)} />
        <History title="Screenings" rows={data.screenings.map((s) => [day(s.screened_on), s.height_cm && `${s.height_cm} cm`, s.weight_kg && `${s.weight_kg} kg`, s.vision && `vision ${s.vision}`, s.checkup, s.status].filter(Boolean).join(" · "))} />
        <Buttons><button type="button" className={pill} onClick={onClose}>Close</button></Buttons>
      </div>}
    </Modal>
  );
}

export function HealthProfiles() {
  const { allowed } = useHealth(); const find = useFind();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ can_add_details: boolean; counts: { students: number; allergies: number; severe: number; conditions: number; stale: number }; items: Profile[] }>(`${API}/profiles`), []);
  const act = useAction(reload);
  const [open, setOpen] = useState(""); const [edit, setEdit] = useState<Profile | null>(null); const [done, setDone] = useFlash("");
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!edit || !x) return;
    const body = { blood_group: edit.blood_group, allergies: edit.allergies, conditions: edit.conditions, contact1_name: edit.contact1_name, contact1_mobile: edit.contact1_mobile, contact2_name: edit.contact2_name, contact2_mobile: edit.contact2_mobile,
      ...(x.can_add_details ? { severe_allergy: edit.severe_allergy, doctor_name: edit.doctor_name, doctor_phone: edit.doctor_phone, insurance: edit.insurance, care_note: edit.care_note } : {}) };
    if (await act.run(() => schoolFetch(`${API}/profiles/${edit.id}`, json("PUT", body)))) { setDone(`${edit.name}'s health profile was saved.`); setEdit(null); }
  };
  const text = (k: keyof Profile, label: string, max: number, extra = false) => edit && (!extra || x?.can_add_details) && <Field label={label}><input className={input} maxLength={max} value={String(edit[k] ?? "")} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></Field>;
  return (
    <div data-report className="space-y-4">
      <Head title="Health Profiles" subtitle="Every student's health profile: allergies, conditions, blood group, family doctor and insurance. Teachers see the alerts on their class lists." />
      <StepStrip active="records" />
      <Done text={done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <>
        <Tiles>
          <Tile label="Students" value={num(x.counts.students)} sub="With a health profile" />
          <Tile label="Allergies" value={num(x.counts.allergies)} sub={`${x.counts.severe} severe`} />
          <Tile label="Conditions" value={num(x.counts.conditions)} sub="Asthma, diabetes, epilepsy and more" />
          <Tile label="Not updated this year" value={num(x.counts.stale)} sub="Ask parents to update" />
        </Tiles>
        <Table key={find} initialSearch={find} title="Health profiles" noun="students" exportName="health-profiles" empty="No students are enrolled this year." filter={["With allergies", "Severe allergies", "With conditions", "No profile"]} head={["Student name", "Blood", "Allergies", "Condition", "Family doctor", "Updated", ""]}
          rows={x.items.map((p) => ({
            key: p.id, find: `${p.name} ${sub(p)} ${p.allergies} ${p.conditions} ${p.doctor_name}`,
            group: [p.allergies && "With allergies", p.severe_allergy && "Severe allergies", p.conditions && "With conditions", !p.has_profile && "No profile"].filter(Boolean) as string[],
            out: [`${p.name} (${sub(p)})`, p.blood_group, p.allergies || "None", p.conditions || "None", doctor(p), p.updated_on ? day(p.updated_on) : ""],
            cells: [<Who key="s" name={p.name} sub={sub(p)} />, <b key="b">{p.blood_group || "—"}</b>, p.allergies ? <Chip key="a" tone={p.severe_allergy ? "bad" : "warn"}>{p.allergies}</Chip> : <span key="a" className="text-slate-500">None</span>, p.conditions || <span key="c" className="text-slate-500">None</span>, doctor(p) || "—", p.updated_on ? day(p.updated_on) : "—",
              <Actions key="x"><button type="button" className={pill} onClick={() => setOpen(p.id)}>Open</button>{allowed.clinical && <button type="button" className={pill} onClick={() => { setDone(""); setEdit({ ...p }); }}>Update</button>}</Actions>],
          }))} />
      </>}
      {open && <ProfileDialog id={open} onClose={() => setOpen("")} />}
      <Modal open={!!edit} wide title={edit ? `Update · ${edit.name} · ${edit.class_label}` : ""} onClose={() => setEdit(null)}>
        {edit && <form onSubmit={save} className="space-y-3">
          <ErrorBanner message={act.error} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Blood group"><select className={input} value={edit.blood_group} onChange={(e) => setEdit({ ...edit, blood_group: e.target.value })}>{["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => <option key={g} value={g}>{g || "—"}</option>)}</select></Field>
            {text("allergies", "Allergies", 160)}{text("conditions", "Conditions", 160)}
          </div>
          {x?.can_add_details && <label className="flex items-center gap-2 text-[13px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={edit.severe_allergy} onChange={(e) => setEdit({ ...edit, severe_allergy: e.target.checked })} />The allergy is severe</label>}
          {text("care_note", "What staff should do (teachers see this)", 200, true)}
          <div className="grid gap-3 sm:grid-cols-3">{text("doctor_name", "Family doctor", 80, true)}{text("doctor_phone", "Doctor's phone", 20, true)}{text("insurance", "Insurance", 120, true)}</div>
          <div className="grid gap-3 sm:grid-cols-2">{text("contact1_name", "First contact", 80)}{text("contact1_mobile", "Mobile", 20)}{text("contact2_name", "Second contact", 80)}{text("contact2_mobile", "Mobile", 20)}</div>
          <Buttons><button type="button" className={pill} onClick={() => setEdit(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Save</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ alerts ═════════════
interface Alert { id: string; name: string; class_label: string; registration_no: string; alert: string; what_to_do: string; severe: boolean; parent: string; mobile: string }
export function Alerts() {
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Alert[] }>(`${API}/alerts`), []);
  return (
    <div data-report className="space-y-4">
      <Head title="Alerts" subtitle="Students who need extra care. Print the list for class teachers, the canteen, the transport team and trip leaders." action={<button type="button" className={whiteBtn} disabled={!data?.items.length} onClick={() => window.dispatchEvent(new CustomEvent("school-print"))}>Print alert list</button>} />
      <StepStrip active="records" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Allergy and condition alerts" noun="students" exportName="health-alerts" empty="No student has an allergy or condition on record." head={["Student name", "Alert", "What to do", "Parent"]}
        rows={data.items.map((a) => ({ key: a.id, find: `${a.name} ${sub(a)} ${a.alert} ${a.parent}`, out: [`${a.name} (${sub(a)})`, a.alert, a.what_to_do, [a.parent, a.mobile].filter(Boolean).join(" · ")], cells: [<Who key="s" name={a.name} sub={sub(a)} />, <b key="a" className="font-semibold text-slate-900">{a.alert}</b>, a.what_to_do, a.parent ? <Who key="p" name={a.parent} sub={a.mobile} /> : "—"] }))} />}
    </div>
  );
}

// ═════════════ vaccinations ═════════════
const COLUMN: Record<string, string> = { "Hepatitis B": "Hepatitis B (3 doses)", MMR: "MMR (2 doses)", HPV: "HPV (girls 9–14)" };
interface Vax { id: string; name: string; class_label: string; registration_no: string; vax: Record<string, string> }
export function Vaccinations() {
  const { allowed } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ vaccines: string[]; counts: { students: number; typhoid: number; td: number }; items: Vax[] }>(`${API}/vaccinations`), []);
  const act = useAction(reload);
  const [done, setDone] = useFlash(""); const [give, setGive] = useState<Vax | null>(null); const [picked, setPicked] = useState<string[]>([]);
  const dueOf = (v: Vax) => (x?.vaccines ?? []).filter((n) => v.vax[n] === "Due");
  const remind = (v: Vax) => { setDone(""); void act.run(async () => { await post(`${API}/vaccinations/${v.id}/remind`); setDone(`${v.name}'s parents were reminded.`); }); };
  const save = async (e: FormEvent) => { e.preventDefault(); if (give && await act.run(() => post(`${API}/vaccinations/${give.id}/given`, { vaccines: picked }))) { setDone(`Marked given for ${give.name}.`); setGive(null); } };
  const mark = (s: string) => (s === "Given" ? <span className="font-semibold text-[#1a7f4b]" aria-label="Given">✓</span> : s === "Due" ? <Status s="Due" /> : <span className="text-slate-400" aria-label="Not due">—</span>);
  return (
    <div data-report className="space-y-4">
      <Head title="Vaccinations" subtitle="Vaccination record from parents' cards. Remind parents when a dose is due." />
      <StepStrip active="records" />
      <Done text={done} />
      <ErrorBanner message={error || (give ? "" : act.error)} />
      <Loading on={loading && !x} />
      {x && <>
        <Tiles>
          <Tile tone="amber" label="Students with a dose due" value={num(x.counts.students)} sub="Remind parents" />
          <Tile tone="amber" label="Typhoid due" value={num(x.counts.typhoid)} sub="Every 3 years" />
          <Tile tone="amber" label="Td due" value={num(x.counts.td)} sub="At 10 and 16" />
        </Tiles>
        <Table title="Vaccinations" noun="students" exportName="vaccinations" empty="No students are enrolled this year." head={["Student name", ...x.vaccines.map((n) => COLUMN[n] ?? n), ""]}
          rows={x.items.map((v) => ({
            key: v.id, find: `${v.name} ${sub(v)}`, out: [`${v.name} (${sub(v)})`, ...x.vaccines.map((n) => v.vax[n])],
            cells: [<Who key="s" name={v.name} sub={sub(v)} />, ...x.vaccines.map((n) => <span key={n}>{mark(v.vax[n]!)}</span>),
              allowed.clinical && dueOf(v).length ? <Actions key="x"><button type="button" className={pill} disabled={act.busy} onClick={() => remind(v)}>Remind</button><button type="button" className={solid} disabled={act.busy} onClick={() => { setDone(""); setPicked(dueOf(v)); setGive(v); }}>Mark given</button></Actions> : null],
          }))} />
      </>}
      <Modal open={!!give} title={give ? `Mark given · ${give.name}` : ""} onClose={() => setGive(null)}>
        {give && <form onSubmit={save} className="space-y-3">
          <ErrorBanner message={act.error} />
          <div className="space-y-2">{dueOf(give).map((n) => <label key={n} className="flex items-center gap-2 text-[13px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={picked.includes(n)} onChange={(e) => setPicked(e.target.checked ? [...picked, n] : picked.filter((p) => p !== n))} />{COLUMN[n] ?? n}</label>)}</div>
          <Buttons><button type="button" className={pill} onClick={() => setGive(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy || !picked.length}>Mark given</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ medication and consent ═════════════
interface Med { id: string; student: string; class_label: string; registration_no: string; medicine: string; dose: string; dose_when: string; until: string; consent: boolean; consent_by: string; given: { at: string; by: string }[]; blocked: string | null }
export function MedicationConsent() {
  const { allowed, refreshBadges } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ date: string; students: { id: string; name: string }[]; items: Med[] }>(`${API}/medication`), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const blank = () => ({ student_id: "", medicine: "", dose: "", dose_when: "12:30 daily", until: plusDays(7), consent: "no" });
  const [f, setF] = useState(blank); const [done, setDone] = useFlash("");
  const run = (fn: () => Promise<unknown>, text: string) => { setDone(""); void act.run(fn).then((ok) => ok && setDone(text)); };
  const add = async (e: FormEvent) => {
    e.preventDefault(); setDone("");
    const body = { student_id: f.student_id || x?.students[0]?.id, medicine: f.medicine, dose_when: f.dose_when, until: f.until, consent: f.consent === "yes", ...(f.dose.trim() ? { dose: f.dose.trim() } : {}) };
    if (await act.run(() => post(`${API}/medication`, body))) { setF(blank()); setDone("Added to the register."); }
  };
  const action = (m: Med) => {
    if (!allowed.clinical) return null;
    if (!m.consent) return <button type="button" className={pill} disabled={act.busy} onClick={() => run(() => post(`${API}/medication/${m.id}/ask-consent`), `${m.student}'s parents were asked for consent.`)}>Ask for consent</button>;
    if (m.blocked) return null;
    return <button type="button" className={solid} disabled={act.busy} onClick={async () => { if (await askConfirm(`Mark ${m.medicine} as given to ${m.student} now?`)) run(() => post(`${API}/medication/${m.id}/dose`), `Dose recorded for ${m.student}.`); }}>Mark given</button>;
  };
  const today = (m: Med) => (m.given.length ? m.given.map((g) => `Given ${clock(g.at)}`).join(", ") : "—");
  return (
    <div data-report className="space-y-4">
      <Head title="Medication & Consent" subtitle="Medicines given in school, only with a parent's signed consent. Tick each dose as it's given." />
      <StepStrip active="records" />
      <Done text={done} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && <>
        <Table title={`Medication register · ${day(x.date)}`} noun="medicines" exportName="medication-register" empty="No medicine is on the register today." head={["Student name", "Medicine", "When", "Until", "Parent consent", "Today", ""]}
          rows={x.items.map((m) => ({
            key: m.id, find: `${m.student} ${sub(m)} ${m.medicine}`, out: [`${m.student} (${sub(m)})`, [m.medicine, m.dose].filter(Boolean).join(" · "), m.dose_when, day(m.until), m.consent ? "Signed" : "Not signed", today(m)],
            cells: [<Who key="s" name={m.student} sub={sub(m)} />, <span key="m"><b className="block font-semibold text-slate-900">{m.medicine}</b>{m.dose && <span className="block text-[11px] text-[#8a5a0b]">{m.dose}</span>}</span>, m.dose_when, day(m.until), <span key="c" title={m.consent && m.consent_by ? `Recorded: ${m.consent_by}` : undefined}><Status s={m.consent ? "Signed" : "Not signed"} /></span>, today(m), <Actions key="a">{action(m)}</Actions>],
          }))} />
        {allowed.clinical && <Panel title="Add a medicine">
          <form onSubmit={add}>
            <div className="space-y-3 px-5 py-4">
              <Field label="Student name"><SearchSelect className={input} required value={f.student_id || x.students[0]?.id || ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SearchSelect></Field>
              <div className="grid gap-3 sm:grid-cols-5">
                <Field label="Medicine and strength"><input className={input} required minLength={2} maxLength={80} value={f.medicine} onChange={(e) => setF({ ...f, medicine: e.target.value })} /></Field>
                <Field label="Dose"><input className={input} maxLength={80} value={f.dose} onChange={(e) => setF({ ...f, dose: e.target.value })} /></Field>
                <Field label="When"><input className={input} required minLength={2} maxLength={60} value={f.dose_when} onChange={(e) => setF({ ...f, dose_when: e.target.value })} /></Field>
                <Field label="Until"><WheelDatePicker required min={todayIst()} className={input} value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} /></Field>
                <Field label="Parent consent"><select className={input} value={f.consent} onChange={(e) => setF({ ...f, consent: e.target.value })}><option value="no">Not signed</option><option value="yes">Signed</option></select></Field>
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-100 px-5 py-3"><button type="submit" className={solid} disabled={act.busy}>Add to register</button></div>
          </form>
        </Panel>}
      </>}
    </div>
  );
}

// ═════════════ parent consents and updates ═════════════
interface Consent { id: string; code: string; child: string; class_label: string; parent: string; details: string; sent_on: string; status: string; document: string }
interface Update { id: string; code: string; child: string; class_label: string; parent: string; kind: string; details: string; document: string; sent_on: string; status: string }
export function ParentConsents() {
  const { allowed, refreshBadges } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: Consent[]; updates: Update[] }>(`${API}/consents`), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const [done, setDone] = useFlash("");
  const decide = (path: string, action: string, text: string) => { setDone(""); void act.run(() => post(path, { action })).then((ok) => ok && setDone(text)); };
  const child = (r: { child: string; class_label: string; parent: string }) => <span><b className="block font-semibold text-slate-900">{[r.child, r.class_label].filter(Boolean).join(" · ")}</b><span className="block text-[11px] text-[#026f9b]">{r.parent}</span></span>;
  const file = (name: string, path: string) => name && <button type="button" className="block text-[11.5px] font-semibold text-[#026f9b] hover:underline" onClick={() => openDoc(path, act.run)}>View {name}</button>;
  return (
    <div data-report className="space-y-4">
      <Head title="Parent Consents" subtitle="Requests sent from the parent and student apps. Your reply goes straight back to them." />
      <Done text={done} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && <>
        <Table title="Medication consents from parents" noun="requests" exportName="medication-consents" empty="No medication consents from parents." head={["Request", "Child name", "Details", "Sent", "Status", ""]}
          rows={x.items.map((r) => ({
            key: r.id, find: `${r.code} ${r.child} ${r.parent} ${r.details} ${r.status}`, out: [r.code, `${r.child} ${r.class_label} (${r.parent})`, r.details, day(r.sent_on), r.status],
            cells: [r.code, child(r), <span key="d">{r.details}{file(r.document, `${API}/consents/${r.id}/document`)}</span>, day(r.sent_on), <Status key="s" s={r.status} />,
              allowed.clinical && r.status === "Sent" ? <Actions key="a"><button type="button" className={solid} disabled={act.busy} onClick={() => decide(`${API}/consents/${r.id}`, "approve", `${r.code} approved and added to the register.`)}>Approve</button><button type="button" className={pill} disabled={act.busy} onClick={async () => { if (await askConfirm(`Decline ${r.code}?`)) decide(`${API}/consents/${r.id}`, "decline", `${r.code} declined.`); }}>Decline</button></Actions> : null],
          }))} />
        {x.updates.length > 0 && <Table title="Health updates from parents" noun="updates" exportName="parent-health-updates" empty="No health updates from parents." head={["Request", "Child name", "Details", "Sent", "Status", ""]}
          rows={x.updates.map((u) => ({
            key: u.id, find: `${u.code} ${u.child} ${u.parent} ${u.kind} ${u.details} ${u.status}`, out: [u.code, `${u.child} ${u.class_label} (${u.parent})`, `${u.kind}: ${u.details}`, day(u.sent_on), u.status],
            cells: [u.code, child(u), <span key="d">{u.kind} · {u.details}{file(u.document, `${API}/updates/${u.id}/document`)}</span>, day(u.sent_on), <Status key="s" s={u.status} />,
              allowed.clinical && u.status === "Pending" ? <Actions key="a"><button type="button" className={solid} disabled={act.busy} onClick={() => decide(`${API}/updates/${u.id}`, "accept", `${u.code} accepted. Update the child's record if it changed.`)}>Accept</button><button type="button" className={pill} disabled={act.busy} onClick={() => decide(`${API}/updates/${u.id}`, "return", `${u.code} returned to the parent.`)}>Return</button></Actions> : null],
          }))} />}
      </>}
    </div>
  );
}
