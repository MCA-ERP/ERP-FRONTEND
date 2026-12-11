"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { useHealth } from "../context";
import { Actions, Buttons, Done, Field, Lines, Status, StepStrip, Table, Tile, Tiles, Who, day, input, note, num, pill, post, solid, todayIst, useFind } from "./ui";
import { useFlash } from "@/components/admin/toast";
import { askConfirm } from "@/components/admin/dialog";

const API = "/health-desk";
type Go = (tab: string, extra?: Record<string, string>) => void;
const nurseOnly = <p className={note}>Only the school nurse records this.</p>;
const hospital = "rounded-full bg-[#c62828] px-3.5 py-1 text-[12px] font-semibold text-white hover:bg-[#a31f1f] disabled:opacity-50";
const sub = (p: { class_label: string; registration_no: string }) => `${p.class_label} · ${p.registration_no}`;
const Foot = ({ children }: { children: React.ReactNode }) => <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{children}</div>;

// ═════════════ sick room now ═════════════
interface Resting { id: string; student: string; class_label: string; complaint: string; treatment: string; in_time: string; visit_date: string; bed: number | null; temperature: number | null; pulse: number | null; spo2: number | null; notes: string; allergy: string }
const vitals = (r: Resting) => [r.complaint, r.in_time && `in ${r.in_time}`, r.visit_date !== todayIst() && day(r.visit_date), r.temperature !== null && `${r.temperature}°F`, r.pulse !== null && `pulse ${r.pulse}`, r.spo2 !== null && `SpO₂ ${r.spo2}%`].filter(Boolean).join(" · ");
export function SickRoom({ go }: { go: Go }) {
  const { allowed, refreshBadges } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ beds: number; free: number[]; resting: Resting[] }>(`${API}/sick-room`), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const leave = async (r: Resting, status: string) => { if (status !== "Back to class" && !await askConfirm(`${status === "Hospital" ? "Send to hospital" : "Send home"}: ${r.student}? The parents are told.`)) return; void act.run(() => post(`${API}/visits/${r.id}/status`, { status })); };
  const beds = Array.from({ length: x?.beds ?? 0 }, (_, i) => i + 1);
  // anyone resting without a bed number still gets a card
  const cards = x ? [...beds.map((n) => ({ bed: n as number | null, who: x.resting.find((r) => r.bed === n) })), ...x.resting.filter((r) => r.bed === null || r.bed > x.beds).map((r) => ({ bed: r.bed, who: r }))] : [];
  return (
    <div>
      <Head title="Sick Room Now" subtitle="Who is in the sick room right now. Send each student back to class, home with a parent, or to hospital." />
      <StepStrip active="infirmary" />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && <div className="grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ bed, who: r }, i) => (r ? (
          <section key={r.id} aria-label={bed ? `Bed ${bed}` : "No bed"} className="rounded-2xl border border-[#f2c879] bg-[#fffaf0] p-3">
            <div className="flex items-center justify-between gap-2"><h2 className="text-[13px] font-semibold text-slate-900">{bed ? `Bed ${bed}` : "No bed"}</h2><Status s="Resting" /></div>
            <p className="mt-1.5 text-[12.5px] text-slate-900"><b>{r.student}</b> · {r.class_label}</p>
            <p className="mt-1.5 text-[12px] text-slate-600">{vitals(r)}</p>
            <p className="mt-1.5 text-[12px] text-slate-900">{r.treatment}</p>
            {r.notes && <p className="mt-1.5 text-[12px] text-slate-600">{r.notes}</p>}
            {r.allergy && <p className="mt-1.5 text-[12px] font-semibold text-[#b03a0f]">⚠ {r.allergy}</p>}
            {allowed.clinical && <div className="mt-2.5 flex flex-wrap gap-2"><button type="button" className={solid} disabled={act.busy} onClick={() => leave(r, "Back to class")}>Back to class</button><button type="button" className={pill} disabled={act.busy} onClick={() => leave(r, "Sent home")}>Sent home</button><button type="button" className={hospital} disabled={act.busy} onClick={() => leave(r, "Hospital")}>Hospital</button></div>}
          </section>
        ) : (
          <section key={`free-${bed}-${i}`} aria-label={`Bed ${bed}, free`} className="rounded-2xl border border-dashed border-slate-300 p-3">
            <div className="flex items-center justify-between"><h2 className="text-[13px] font-semibold text-slate-900">Bed {bed}</h2><span className="text-[12px] text-slate-500">Free</span></div>
            {allowed.clinical && <button type="button" className={`${pill} mt-2 w-full !text-left`} onClick={() => go("check-in", { bed: String(bed) })}>Check in a student</button>}
          </section>
        )))}
      </div>}
    </div>
  );
}

// ═════════════ check in ═════════════
interface Options { date: string; complaints: string[]; free: number[]; can_record_vitals: boolean; students: { id: string; name: string; alert: string; consented: string[] }[] }
export function CheckIn({ go }: { go: Go }) {
  const { allowed, refreshBadges } = useHealth();
  const asked = useSearchParams().get("bed") ?? "";
  const { data: x, error, loading } = useLoad(() => (allowed.clinical ? schoolFetch<Options>(`${API}/check-in`) : Promise.resolve(null)), [allowed.clinical]);
  const act = useAction(refreshBadges);
  const [f, setF] = useState({ student_id: "", complaint: "Fever", temperature: "", pulse: "", spo2: "", treatment: "", bed: asked, notes: "" });
  const pick = x?.students.find((s) => s.id === f.student_id) ?? x?.students[0];
  const bed = x?.free.includes(Number(f.bed)) ? f.bed : String(x?.free[0] ?? "");
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!x || !pick) return;
    const body = { student_id: pick.id, complaint: f.complaint, treatment: f.treatment, bed: Number(bed) || null, ...(f.temperature ? { temperature: Number(f.temperature) } : {}), ...(f.pulse ? { pulse: Number(f.pulse) } : {}), ...(f.spo2 ? { spo2: Number(f.spo2) } : {}), ...(f.notes.trim() ? { notes: f.notes.trim() } : {}) };
    if (await act.run(() => post(`${API}/check-in`, body))) go("sick-room");
  };
  const watch = pick && (pick.alert || pick.consented.length > 0);
  return (
    <div>
      <Head title="Check In" subtitle="Record a student coming to the sick room: what's wrong, vital signs and what you gave. Allergies and conditions show up as you pick the student." />
      <StepStrip active="infirmary" />
      {!allowed.clinical && nurseOnly}
      <ErrorBanner message={error} />
      <Loading on={allowed.clinical && loading && !x} />
      {x && <Panel title="Infirmary check-in" sub={day(x.date)}>
        <form onSubmit={save}>
          <div className="space-y-3 px-5 py-4">
            <ErrorBanner message={act.error} />
            <Field label="Student name"><SearchSelect className={input} required value={pick?.id ?? ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SearchSelect></Field>
            {watch && <p role="status" className="rounded-xl border border-[#f1d9a6] bg-[#fff8e6] px-3.5 py-2.5 text-[12.5px] text-slate-900">{pick.alert && <b>⚠ {pick.alert}</b>}{pick.alert && pick.consented.length > 0 && " · "}{pick.consented.length > 0 && `consent on file for ${pick.consented.join(", ")}`}</p>}
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Complaint"><select className={input} value={f.complaint} onChange={(e) => setF({ ...f, complaint: e.target.value })}>{x.complaints.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Temperature (°F)"><input type="number" step="0.1" min={90} max={110} placeholder="98.6" disabled={!x.can_record_vitals} className={input} value={f.temperature} onChange={(e) => setF({ ...f, temperature: e.target.value })} /></Field>
              <Field label="Pulse"><input type="number" min={30} max={240} placeholder="84" disabled={!x.can_record_vitals} className={input} value={f.pulse} onChange={(e) => setF({ ...f, pulse: e.target.value })} /></Field>
              <Field label="SpO₂ (%)"><input type="number" min={50} max={100} placeholder="99" disabled={!x.can_record_vitals} className={input} value={f.spo2} onChange={(e) => setF({ ...f, spo2: e.target.value })} /></Field>
            </div>
            <Field label="Treatment given"><input className={input} required minLength={2} maxLength={120} placeholder="For example, rest, ORS, paracetamol 250 mg (consent on file)" value={f.treatment} onChange={(e) => setF({ ...f, treatment: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Bed"><select className={input} disabled={!x.free.length} value={bed} onChange={(e) => setF({ ...f, bed: e.target.value })}>{x.free.length ? x.free.map((b) => <option key={b} value={b}>Bed {b}</option>) : <option value="">No free bed</option>}</select></Field>
              <Field label="Notes"><input className={input} maxLength={200} placeholder="Parent called, teacher told…" disabled={!x.can_record_vitals} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
            </div>
          </div>
          <Foot><button type="submit" className={solid} disabled={act.busy || !pick}>Check in</button></Foot>
        </form>
      </Panel>}
    </div>
  );
}

// ═════════════ infirmary register ═════════════
interface Visit { id: string; visit_date: string; in_time: string; out_time: string; student: string; class_label: string; registration_no: string; complaint: string; treatment: string; status: string; seen_by: string }
const outcome = (s: string) => (s === "In clinic" ? "Resting" : s);
export function InfirmaryRegister() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ items: Visit[] }>(`${API}/register`), []);
  return (
    <div data-report>
      <Head title="Infirmary Register" subtitle="Every sick-room visit, newest first." />
      <StepStrip active="infirmary" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Infirmary register" noun="visits" exportName="infirmary-register" empty="No sick-room visits yet." filter={["Resting", "Back to class", "Sent home", "Hospital"]} head={["Date", "In", "Student name", "Complaint", "Treatment", "Out", "Outcome", "Seen by"]}
        rows={x.items.map((v) => ({ key: v.id, find: `${v.student} ${sub(v)} ${v.complaint} ${v.treatment} ${v.seen_by}`, group: [outcome(v.status)], out: [day(v.visit_date), v.in_time, `${v.student} (${sub(v)})`, v.complaint, v.treatment, v.out_time, outcome(v.status), v.seen_by], cells: [day(v.visit_date), v.in_time || "—", <Who key="s" name={v.student} sub={sub(v)} />, v.complaint, v.treatment, v.out_time || "—", <Status key="o" s={outcome(v.status)} />, v.seen_by] }))} />}
    </div>
  );
}

// ═════════════ visit log ═════════════
interface Log { date: string; days: { date: string; count: number }[]; reasons: { label: string; count: number }[]; doctor: { name: string; qualification: string; day: string; from: string; to: string; next: string; booked: string[] } | null }
const short = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export function VisitLog() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Log>(`${API}/visit-log`), []);
  const top = Math.max(3, Math.ceil(Math.max(0, ...(x?.days.map((d) => d.count) ?? [])) / 3) * 3);
  const most = Math.max(1, ...(x?.reasons.map((r) => r.count) ?? []));
  const doc = x?.doctor; const hours = doc ? [doc.from, doc.to].filter(Boolean).join("–") : "";
  return (
    <div data-report>
      <Head title="Visit Log" subtitle="Sick-room visits over two weeks and the most common reasons." />
      <StepStrip active="visits" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <div className="space-y-4">
        <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Panel title="Visits a day" sub="Last 2 weeks">
            <div className="px-4 pb-3 pt-5">
              <div className="flex gap-3">
                <div className="flex h-48 flex-col justify-between text-right text-[11px] tabular-nums text-slate-500" aria-hidden="true"><span>{top}</span><span>{top / 2 === Math.round(top / 2) ? top / 2 : ""}</span><span>0</span></div>
                <ul className="flex min-w-0 flex-1 items-end gap-2 border-b border-slate-100">{x.days.map((d) => (
                  <li key={d.date} className="flex h-48 flex-1 flex-col items-center justify-end" title={`${short(d.date)}: ${d.count} visit${d.count === 1 ? "" : "s"}`}>
                    <span className="w-full max-w-9 rounded-t-md bg-[#80cae7]" style={{ height: `${(d.count / top) * 100}%` }} /><span className="sr-only">{short(d.date)}: {d.count}</span>
                  </li>
                ))}</ul>
              </div>
              <div className="ml-6 flex gap-2 pt-1.5" aria-hidden="true">{x.days.map((d) => <span key={d.date} className="flex-1 whitespace-nowrap text-center text-[10px] text-slate-500">{short(d.date)}</span>)}</div>
              <p className="mt-2 text-[11.5px] text-slate-500">Today so far.</p>
            </div>
          </Panel>
          <Panel title="Why students came">
            {x.reasons.length ? <ul className="space-y-2.5 px-4 py-4">{x.reasons.map((r) => (
              <li key={r.label} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2 text-[12px] text-slate-800">
                <span>{r.label}</span><span className="h-1.5 overflow-hidden rounded-full bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${(r.count / most) * 100}%` }} /></span><span className="text-right tabular-nums">{num(r.count)}</span>
              </li>
            ))}</ul> : <Empty text="No visits in the last two weeks." />}
          </Panel>
        </div>
        <Panel title="School doctor" sub={doc ? `School doctor · ${doc.day}s ${hours}` : undefined}>
          {doc ? <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 px-5 py-4 text-[13px]">
            <dt className="text-slate-500">Doctor</dt><dd className="text-slate-900"><b>{doc.name}</b>{doc.qualification && ` · ${doc.qualification}`}</dd>
            <dt className="text-slate-500">Next visit</dt><dd className="text-slate-900">{`${doc.day} ${day(doc.next)}${hours ? ` · ${hours}` : ""}`}</dd>
            <dt className="text-slate-500">Booked to see the doctor</dt><dd className="text-slate-900">{doc.booked.length ? doc.booked.map((b, i) => <span key={i} className="block">{b}</span>) : "Nobody yet"}</dd>
          </dl> : <Empty text="The School Admin has not added a school doctor yet." />}
        </Panel>
      </div>}
    </div>
  );
}

// ═════════════ screening ═════════════
interface Camp { id: string; code: string; name: string; camp_date: string; run_by: string; for_classes: string; screened: number | null; referred: number | null }
interface Latest { id: string; student: string; class_label: string; registration_no: string; height_cm: number | null; weight_kg: number | null; bmi: number | null; band: string; vision: string }
export function Screening() {
  const { allowed } = useHealth();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ students: { id: string; name: string }[]; dental: string[]; camps: Camp[]; latest: Latest[] }>(`${API}/screening`), []);
  const act = useAction(reload);
  const blank = { student_id: "", height_cm: "", weight_kg: "", vision: "", dental: "Normal" };
  const [f, setF] = useState(blank); const [done, setDone] = useFlash("");
  const save = async (e: FormEvent) => {
    e.preventDefault(); setDone("");
    const body = { student_id: f.student_id || x?.students[0]?.id, height_cm: f.height_cm ? Number(f.height_cm) : null, weight_kg: f.weight_kg ? Number(f.weight_kg) : null, vision: f.vision, dental: f.dental };
    let said = "";
    if (await act.run(async () => { const r = await post<{ bmi: number | null; band: string; status: string; told: number }>(`${API}/screening`, body); said = [r.bmi !== null && `BMI ${r.bmi} (${r.band}).`, r.status === "Referred" ? `Referred to a doctor.${r.told ? " The parents were told." : " No parent is linked to tell."}` : "Saved."].filter(Boolean).join(" "); })) { setF(blank); setDone(said); }
  };
  return (
    <div data-report className="space-y-4">
      <Head title="Screening" subtitle="Health screening camps and each student's measurements. Students who need a doctor are referred and parents are told." />
      <StepStrip active="visits" />
      <Done text={done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <>
        <Table title="Screening camps" noun="camps" search={false} exportName="screening-camps" empty="No screening camps yet. The School Admin adds them." head={["Camp", "Date", "By", "For", "Screened", "Referred"]}
          rows={x.camps.map((c) => ({ key: c.id, find: c.name, out: [`${c.name} (${c.code})`, day(c.camp_date), c.run_by, c.for_classes, c.screened ?? "Planned", c.referred], cells: [<span key="c"><b className="block font-semibold text-slate-900">{c.name}</b><span className="block text-[11px] text-slate-500">{c.code}</span></span>, day(c.camp_date), c.run_by || "—", c.for_classes || "—", c.screened === null ? <span key="s" className="text-slate-500">Planned</span> : num(c.screened), c.referred === null ? "—" : <Chip key="r" tone="warn">{`${num(c.referred)} referred`}</Chip>] }))} />
        {allowed.clinical && <Panel title="Record a measurement">
          <form onSubmit={save}>
            <div className="space-y-3 px-5 py-4">
              <ErrorBanner message={act.error} />
              <Field label="Student name"><SearchSelect className={input} required value={f.student_id || x.students[0]?.id || ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SearchSelect></Field>
              <div className="grid gap-3 sm:grid-cols-5">
                <Field label="Height (cm)"><input type="number" min={30} max={250} className={input} value={f.height_cm} onChange={(e) => setF({ ...f, height_cm: e.target.value })} /></Field>
                <Field label="Weight (kg)"><input type="number" min={3} max={250} step="0.1" className={input} value={f.weight_kg} onChange={(e) => setF({ ...f, weight_kg: e.target.value })} /></Field>
                <Field label="Vision"><input maxLength={60} placeholder="6/6" className={input} value={f.vision} onChange={(e) => setF({ ...f, vision: e.target.value })} /></Field>
                <Field label="Dental"><select className={input} value={f.dental} onChange={(e) => setF({ ...f, dental: e.target.value })}>{x.dental.map((d) => <option key={d}>{d}</option>)}</select></Field>
              </div>
            </div>
            <Foot><button type="submit" className={solid} disabled={act.busy}>Save and work out BMI</button></Foot>
          </form>
        </Panel>}
        <Table title="Latest measurements" noun="students" exportName="latest-measurements" empty="No measurements recorded." head={["Student name", "Height", "Weight", "BMI", "Vision"]}
          rows={x.latest.map((l) => ({ key: l.id, find: `${l.student} ${sub(l)} ${l.vision}`, out: [`${l.student} (${sub(l)})`, l.height_cm, l.weight_kg, l.bmi, l.vision], cells: [<Who key="s" name={l.student} sub={sub(l)} />, l.height_cm === null ? "—" : `${l.height_cm} cm`, l.weight_kg === null ? "—" : `${l.weight_kg} kg`, l.bmi === null ? "—" : <span key="b" className="inline-flex items-center gap-1.5">{l.bmi.toFixed(1)}<Status s={l.band} /></span>, l.vision || "—"] }))} />
      </>}
    </div>
  );
}

// ═════════════ incident reports ═════════════
interface Incident { id: string; code: string; student: string; class_label: string; what: string; place: string; severity: string; parent_told: string; incident_date: string; incident_time?: string; first_aid_given?: string; witnesses?: string; status: string }
interface Incidents { date: string; counts: { open: number; month: number; serious: number }; students: { id: string; name: string }[]; items: Incident[] }
const stamp = (i: Incident) => [day(i.incident_date), i.incident_time].filter(Boolean).join(" ");
export function IncidentReports() {
  const find = useFind();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Incidents>(`${API}/incidents`), []);
  const act = useAction(reload);
  const [view, setView] = useState<Incident | null>(null);
  const set = async (i: Incident, status: string) => { if (status === "Closed" && !await askConfirm(`Close ${i.code}?`)) return; void act.run(() => post(`${API}/incidents/${i.id}/status`, { status })).then((ok) => ok && setView(null)); };
  return (
    <div data-report className="space-y-4">
      <Head title="Incident Reports" subtitle="Injuries, medical events and behaviour incidents, with first aid, when parents were told and the follow-up." />
      <StepStrip active="incidents" />
      <ErrorBanner message={error || (view ? "" : act.error)} />
      <Loading on={loading && !x} />
      {x && <>
        <Tiles>
          <Tile tone="amber" label="Open" value={num(x.counts.open)} sub="Need follow-up" />
          <Tile label="This month" value={num(x.counts.month)} sub={new Date(`${x.date}T00:00:00`).toLocaleDateString("en-IN", { month: "long" })} />
          <Tile label="Serious" value={num(x.counts.serious)} sub="This year" />
        </Tiles>
        <Table key={find} initialSearch={find} title="Incident reports" noun="incidents" exportName="incident-reports" empty="No incidents recorded." filter={["Open", "Follow-up", "Closed", "Minor", "Moderate", "Serious"]} head={["Ref.", "When", "Who", "What", "Severity", "Parent told", "Status", ""]}
          rows={x.items.map((i) => ({ key: i.id, find: `${i.code} ${i.student} ${i.class_label} ${i.what} ${i.place}`, group: [i.status, i.severity], out: [i.code, stamp(i), `${i.student} (${i.class_label})`, [i.what, i.place].filter(Boolean).join(" · "), i.severity, i.parent_told, i.status],
            cells: [i.code, stamp(i), <b key="w" className="font-semibold text-slate-900">{i.student} · {i.class_label}</b>, <Who key="x" name={i.what} sub={i.place} />, <Status key="v" s={i.severity} />, i.parent_told || "—", <Status key="s" s={i.status} />,
              <Actions key="a"><button type="button" className={pill} onClick={() => setView(i)}>Open</button>{i.status !== "Closed" ? <button type="button" className={solid} disabled={act.busy} onClick={() => set(i, "Closed")}>Close</button> : <span className="w-[58px]" aria-hidden="true" />}</Actions>] }))} />
      </>}
      <Modal open={!!view} title={view ? `${view.code} · ${view.student}` : ""} onClose={() => setView(null)}>{view && <div className="space-y-3">
        <ErrorBanner message={act.error} />
        <Lines rows={[["Class", view.class_label], ["When", stamp(view)], ["What happened", view.what], ["Where", view.place], ["Severity", view.severity], ["First aid given", view.first_aid_given], ["Parent told", view.parent_told], ["Witnesses", view.witnesses], ["Status", view.status]]} />
        <Buttons><button type="button" className={pill} onClick={() => setView(null)}>Close window</button>
          {view.status === "Open" && <button type="button" className={pill} disabled={act.busy} onClick={() => set(view, "Follow-up")}>Needs follow-up</button>}
          {view.status !== "Closed" && <button type="button" className={solid} disabled={act.busy} onClick={() => set(view, "Closed")}>Close incident</button>}
        </Buttons>
      </div>}</Modal>
    </div>
  );
}

const HAPPENED = ["Fall on playground", "Sports injury", "Cut or graze", "Fainting", "Head injury", "Burn", "Allergic reaction", "Fight", "Bullying reported", "Other"];
const nowHm = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
export function ReportIncident({ go }: { go: Go }) {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Incidents>(`${API}/incidents`), []);
  const act = useAction(() => undefined);
  const [f, setF] = useState(() => ({ student_id: "", what: HAPPENED[0]!, other: "", place: "", incident_date: todayIst(), incident_time: nowHm(), severity: "Minor", first_aid_given: "", parent_told: "By phone", witnesses: "" }));
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const body = { student_id: f.student_id || x?.students[0]?.id, what: f.what === "Other" ? f.other : f.what, severity: f.severity, incident_date: f.incident_date, parent_told: f.parent_told, ...(f.place.trim() ? { place: f.place.trim() } : {}), ...(f.incident_time ? { incident_time: f.incident_time } : {}), ...(f.first_aid_given.trim() ? { first_aid_given: f.first_aid_given.trim() } : {}), ...(f.witnesses.trim() ? { witnesses: f.witnesses.trim() } : {}) };
    if (await act.run(() => post(`${API}/incidents`, body))) go("register");
  };
  return (
    <div>
      <Head title="Report Incident" subtitle="Report an incident as soon as it happens. Serious incidents go to the Principal straight away." />
      <StepStrip active="incidents" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Panel title="New incident report">
        <form onSubmit={save}>
          <div className="space-y-3 px-5 py-4">
            <ErrorBanner message={act.error} />
            <Field label="Who was involved"><SearchSelect className={input} required value={f.student_id || x.students[0]?.id || ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SearchSelect></Field>
            <div className="grid gap-3 sm:grid-cols-5">
              <Field label="What happened"><select className={input} value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })}>{HAPPENED.map((h) => <option key={h}>{h}</option>)}</select></Field>
              <Field label="Where"><input className={input} maxLength={60} placeholder="For example, primary playground" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field>
              <Field label="Date"><WheelDatePicker required max={todayIst()} className={input} value={f.incident_date} onChange={(e) => setF({ ...f, incident_date: e.target.value })} /></Field>
              <Field label="Time"><input type="time" className={input} value={f.incident_time} onChange={(e) => setF({ ...f, incident_time: e.target.value })} /></Field>
              <Field label="Severity"><select className={input} value={f.severity} onChange={(e) => setF({ ...f, severity: e.target.value })}>{["Minor", "Moderate", "Serious"].map((s) => <option key={s}>{s}</option>)}</select></Field>
            </div>
            {f.what === "Other" && <Field label="Describe what happened"><input className={input} required minLength={3} maxLength={160} value={f.other} onChange={(e) => setF({ ...f, other: e.target.value })} /></Field>}
            <Field label="First aid given"><input className={input} maxLength={200} value={f.first_aid_given} onChange={(e) => setF({ ...f, first_aid_given: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-5">
              <Field label="Parent told"><select className={input} value={f.parent_told} onChange={(e) => setF({ ...f, parent_told: e.target.value })}>{["By phone", "In person", "Note in diary", "Parent app message", "Not yet"].map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Witnesses"><input className={input} maxLength={160} value={f.witnesses} onChange={(e) => setF({ ...f, witnesses: e.target.value })} /></Field>
            </div>
          </div>
          <Foot><button type="submit" className={solid} disabled={act.busy || !x.students.length}>Submit report</button></Foot>
        </form>
      </Panel>}
    </div>
  );
}
