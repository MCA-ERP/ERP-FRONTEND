"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Head } from "../../teacher/t/head";
import { Empty, Loading, day } from "../../teacher/t/dash-pages";
import { useGate } from "../context";
import { StepStrip } from "./strip";
import { Done, Field, Status, Table, dash, initials, input, name, pill, post, solid } from "./ui";
import { useFlash } from "@/components/admin/toast";

export type EmergencyTab = "contacts" | "student-contacts" | "alerts";

// ═════════════ contacts: the School Admin's emergency numbers ═════════════
interface Contact { id: string; service: string; number: string; distance: string; status: string }
function Contacts() {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Contact[] }>("/gate/records/emergency"), []);
  const act = useAction(reload); const [e, setE] = useState<Contact | null>(null);
  const save = async (ev: FormEvent) => { ev.preventDefault(); if (e && await act.run(() => schoolFetch(`/gate/records/emergency/${e.id}`, json("PATCH", { number: e.number, distance: e.distance, status: e.status })))) setE(null); };
  return (
    <div data-report>
      <Head title="Contacts" subtitle="Numbers to call in an emergency. Call each one and mark it verified." />
      <StepStrip active="emergency" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Emergency contacts" noun="contacts" exportName="emergency-contacts" empty="No contacts." head={["Service", "Number", "Distance", "Status", ""]}
        rows={data.items.map((c) => ({ key: c.id, find: `${c.service} ${c.number} ${c.status}`, out: [c.service, c.number, c.distance, c.status], cells: [name(c.service), <a key="n" href={`tel:${c.number.replace(/[^\d+]/g, "")}`} className="font-medium text-[#026f9b] underline">{c.number}</a>, dash(c.distance), <Status key="s" s={c.status} />, <button key="b" type="button" className={pill} onClick={() => setE(c)}>View details</button>] }))} />}
      <Modal open={!!e} title={e?.service ?? ""} onClose={() => setE(null)}>
        {e && <form onSubmit={save} className="space-y-3">
          <ErrorBanner message={act.error} />
          <Field label="Number"><input className={input} required minLength={3} maxLength={60} value={e.number} onChange={(ev) => setE({ ...e, number: ev.target.value })} /></Field>
          <Field label="Distance"><input className={input} maxLength={20} placeholder="2.1 km" value={e.distance} onChange={(ev) => setE({ ...e, distance: ev.target.value })} /></Field>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="accent-[#0294CE]" checked={e.status === "Verified"} onChange={(ev) => setE({ ...e, status: ev.target.checked ? "Verified" : "Not verified" })} />I have called this number and it is correct</label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={pill} onClick={() => setE(null)}>Close</button><button type="submit" className={solid} disabled={act.busy}>Save</button></div>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ student contacts ═════════════
interface Card { id: string; name: string; class_label: string; admission_no: string; blood_group: string; medical: string; class_teacher: string; transport: string; calls: { name: string; relation: string; phone: string; emergency: boolean }[] }
function StudentCard({ id }: { id: string }) {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Card>(`/gate/emergency/students/${id}`), [id]);
  if (!x || x.id !== id) return <><ErrorBanner message={error} /><Loading on={loading} /></>;
  const lines: [string, string][] = [["Admission no.", x.admission_no], ["Blood group", x.blood_group], ["Medical notes", x.medical], ["Class teacher", x.class_teacher], ["Transport", x.transport]];
  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-[1.6fr_1fr]">
      <Panel title={x.name} sub={x.class_label}>
        <dl className="space-y-1.5 px-4 py-4 text-[13px]">{lines.map(([k, v]) => <div key={k} className="grid grid-cols-[8rem_1fr] gap-3"><dt className="text-slate-500">{k}</dt><dd className={k === "Blood group" ? "font-semibold text-slate-900" : "text-slate-900"}>{dash(v)}</dd></div>)}</dl>
      </Panel>
      <Panel title="Call">
        {x.calls.length ? <ul className="divide-y divide-slate-100">{x.calls.map((c) => (
          <li key={`${c.name}:${c.phone}`} className="flex items-start gap-3 px-4 py-3">
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#d9efe8] text-[11px] font-bold text-[#065740]">{initials(c.name)}</span>
            <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-slate-900">{c.name}</span><span className="block text-[11.5px] text-slate-500">{[c.relation, c.emergency && "emergency contact"].filter(Boolean).join(" · ")}</span></span>
            <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="text-[12.5px] font-medium text-[#026f9b] underline">{c.phone}</a>
          </li>
        ))}</ul> : <Empty text="No phone number is on record. Ask the school office." />}
      </Panel>
    </div>
  );
}
function StudentContacts() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ students: { id: string; name: string; class_label: string }[] }>("/gate/emergency/students"), []);
  const [picked, setPicked] = useState("");
  const id = picked || x?.students[0]?.id || "";
  return (
    <div data-report>
      <Head title="Student Contacts" subtitle="A student's parents, emergency contact, blood group and medical notes in one place." />
      <StepStrip active="emergency" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-3" data-noprint="">
            <label className="inline-flex items-center gap-3 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] px-3 py-1 text-[13px] text-[#026f9b]">Student name
              <SearchSelect className="bg-transparent font-semibold text-slate-900 outline-none" aria-label="Student name" value={id} onChange={(e) => setPicked(e.target.value)}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.class_label}</option>)}</SearchSelect>
            </label>
          </div>
          {id ? <StudentCard key={id} id={id} /> : <Panel title="Student"><Empty text="No students are enrolled this year." /></Panel>}
        </div>
      )}
    </div>
  );
}

// ═════════════ alerts and drills ═════════════
interface Alert { id: string; atype: string; area: string; message: string; drill: boolean; raised_at: string; cleared_at: string | null; note: string }
const AUDIENCE: [string, string][] = [["staff", "All staff (app + SMS)"], ["parents", "Parents"], ["transport", "Transport team"], ["police", "Police control room"]];
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
const date = (iso: string) => day(new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
function Alerts() {
  const { refreshBadges } = useGate();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ types: string[]; areas: string[]; items: Alert[] }>("/gate/alerts"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const [f, setF] = useState({ atype: "", area: "", message: "" }); const [tell, setTell] = useState<string[]>(["staff", "transport"]);
  const [done, setDone] = useFlash(""); const [clear, setClear] = useState<Alert | null>(null); const [note, setNote] = useState("");
  const atype = f.atype || x?.types[0] || ""; const area = f.area || x?.areas[0] || "";
  const raise = async (e: FormEvent) => {
    e.preventDefault(); setDone("");
    let summary = "";
    if (await act.run(async () => { summary = (await post<{ summary: string }>("/gate/alerts", { atype, area, message: f.message, tell })).summary; })) { setF({ atype: "", area: "", message: "" }); setDone(`Alert raised. ${summary}`); }
  };
  const give = async (e: FormEvent) => { e.preventDefault(); if (clear && await act.run(() => post(`/gate/alerts/${clear.id}/all-clear`, { note: note || undefined }))) { setClear(null); setNote(""); setDone(""); } };
  return (
    <div data-report>
      <Head title="Alerts" subtitle="Raise an alert to every staff member's phone and the Parent portal, then give the all clear." />
      <StepStrip active="emergency" />
      <Done text={done} />
      <ErrorBanner message={error || (clear ? "" : act.error)} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <form onSubmit={raise} data-noprint="">
            <Panel title="Raise an alert">
              <div className="space-y-3 px-4 py-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Field label="Type"><select className={input} value={atype} onChange={(e) => setF({ ...f, atype: e.target.value })}>{x.types.map((t) => <option key={t}>{t}</option>)}</select></Field>
                  <Field label="Area"><select className={input} value={area} onChange={(e) => setF({ ...f, area: e.target.value })}>{x.areas.map((t) => <option key={t}>{t}</option>)}</select></Field>
                </div>
                <Field label="Message"><input className={input} required minLength={3} maxLength={200} placeholder="What staff should do · for example, evacuate to assembly points" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
                <fieldset>
                  <legend className="mb-1 text-[12.5px] font-medium text-slate-900">Tell</legend>
                  <div className="flex flex-wrap gap-2">{AUDIENCE.map(([k, label]) => <label key={k} className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-[12.5px] text-slate-900"><input type="checkbox" className="h-4 w-4 accent-[#0294CE]" checked={tell.includes(k)} onChange={(e) => setTell(e.target.checked ? [...tell, k] : tell.filter((t) => t !== k))} />{label}</label>)}</div>
                </fieldset>
              </div>
              <div className="flex justify-end border-t border-slate-100 px-4 py-3"><button type="submit" className="rounded-full bg-[#c62828] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#ac2c28] disabled:opacity-50" disabled={act.busy || !tell.length}>Raise alert</button></div>
            </Panel>
          </form>
          <Table title="Alerts and drills" noun="alerts" exportName="alerts-and-drills" empty="No alerts or drills yet." head={["When", "Type", "Area", "What happened", "Status"]}
            rows={x.items.map((a) => ({ key: a.id, find: `${a.atype} ${a.area} ${a.message}`, out: [`${date(a.raised_at)} ${time(a.raised_at)}`, `${a.atype}${a.drill ? " (drill)" : ""}`, a.area, [a.message, a.note].filter(Boolean).join(" · "), a.cleared_at ? `All clear ${time(a.cleared_at)}` : "Active"],
              cells: [<span key="w">{date(a.raised_at)} <span className="text-slate-500">{time(a.raised_at)}</span></span>, <span key="t" className="flex items-center gap-1.5"><b className="font-semibold text-slate-900">{a.atype}</b>{a.drill && <Status s="Drill" />}</span>, a.area, name(<span className="font-normal">{a.message}</span>, a.note),
                a.cleared_at ? <span key="s" className="flex items-center gap-1.5"><Status s="All clear" /><span className="text-slate-500">{time(a.cleared_at)}</span></span> : <span key="s" className="flex items-center gap-2"><Status s="Active" /><button type="button" className={solid} onClick={() => { setNote(""); setClear(a); }}>All clear</button></span>] }))} />
        </div>
      )}
      <Modal open={!!clear} title={clear ? `All clear · ${clear.atype}` : ""} onClose={() => setClear(null)}>
        {clear && <form onSubmit={give} className="space-y-3">
          <ErrorBanner message={act.error} />
          <p className="text-[13px] text-slate-600">Everyone who got the alert for <b className="text-slate-900">{clear.area}</b> is told it is over.</p>
          <Field label="Note (optional)"><input className={input} maxLength={200} placeholder="For example, everyone out in 4 min 30 s" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={pill} onClick={() => setClear(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Give all clear</button></div>
        </form>}
      </Modal>
    </div>
  );
}

export function EmergencyPage({ tab }: { tab: EmergencyTab }) {
  if (tab === "contacts") return <Contacts />;
  if (tab === "student-contacts") return <StudentContacts />;
  return <Alerts />;
}
