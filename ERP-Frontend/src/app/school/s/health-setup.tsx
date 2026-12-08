"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, inputCls, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Field, FormCard, ListPanel, has } from "./fo-pages";
import { day, small } from "./dash-pages";
import { okBox, primaryCls } from "./fee-pages";
import { useFlash } from "@/components/admin/toast";

/** What the Health & Counselling portal reads from the School Admin: the sick room, the school doctor, screening camps. */
const V = "/school/health";
interface Setup { beds: number; hours: string; days: string[]; doctor: { name: string; qualification: string; weekday: number; from: string; to: string; booked: string[] } }

function MedicalRoom() {
  const d = useLoad(() => schoolFetch<Setup>(`${V}/setup`), []);
  const [edited, setEdited] = useState<Setup | null>(null); const [booked, setBooked] = useState<string | null>(null); const [msg, setMsg] = useFlash("");
  const act = useAction(() => { setEdited(null); setBooked(null); d.reload(); });
  const f = edited ?? d.data;
  if (!f) return <ErrorBanner message={d.error} />;
  const set = (patch: Partial<Setup>) => setEdited({ ...f, ...patch });
  const doc = (patch: Partial<Setup["doctor"]>) => set({ doctor: { ...f.doctor, ...patch } });
  const list = booked ?? f.doctor.booked.join("\n");
  const save = async (e: FormEvent) => {
    e.preventDefault(); setMsg("");
    const body = { beds: f.beds, hours: f.hours, doctor: { ...f.doctor, booked: list.split("\n").map((x) => x.trim()).filter(Boolean) } };
    if (await act.run(() => schoolFetch(`${V}/setup`, json("PUT", body)))) setMsg("Saved. The Health & Counselling portal shows it now.");
  };
  return (
    <div>{okBox(msg)}
      <FormCard title="Medical room and school doctor" onSubmit={save} onDiscard={() => { setEdited(null); setBooked(null); setMsg(""); }} busy={act.busy} error={d.error || act.error} cols="lg:grid-cols-3">
        <Field label="Sick room beds"><input type="number" min={1} max={50} required className={inputCls} value={f.beds} onChange={(e) => set({ beds: Number(e.target.value) })} /></Field>
        <Field label="Medical room hours"><input className={inputCls} maxLength={60} placeholder="08:00 – 15:30" value={f.hours} onChange={(e) => set({ hours: e.target.value })} /></Field>
        <Field label="School doctor"><input className={inputCls} maxLength={80} value={f.doctor.name} onChange={(e) => doc({ name: e.target.value })} /></Field>
        <Field label="Qualification"><input className={inputCls} maxLength={60} value={f.doctor.qualification} onChange={(e) => doc({ qualification: e.target.value })} /></Field>
        <Field label="Visiting day"><select className={inputCls} value={f.doctor.weekday} onChange={(e) => doc({ weekday: Number(e.target.value) })}>{f.days.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></Field>
        <Field label="From"><input type="time" className={inputCls} value={f.doctor.from} onChange={(e) => doc({ from: e.target.value })} /></Field>
        <Field label="To"><input type="time" className={inputCls} value={f.doctor.to} onChange={(e) => doc({ to: e.target.value })} /></Field>
        <Field label="Booked to see the doctor (one line each)"><textarea className={`${inputCls} min-h-[6rem]`} value={list} onChange={(e) => setBooked(e.target.value)} /></Field>
      </FormCard>
    </div>
  );
}

interface Camp { id: string; code: string; name: string; camp_date: string; run_by: string; for_classes: string; screened: number | null; referred: number | null }
const blank = { id: "", name: "", camp_date: "", run_by: "", for_classes: "All classes", screened: "", referred: "" };
function Camps() {
  const d = useLoad(() => schoolFetch<{ ready: boolean; items: Camp[] }>(`${V}/camps`), []);
  const [f, setF] = useState<typeof blank | null>(null); const [search, setSearch] = useState("");
  const act = useAction(() => d.reload());
  const rows = (d.data?.items ?? []).filter((c) => has(c, search));
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!f) return;
    const body = { name: f.name, camp_date: f.camp_date, run_by: f.run_by, for_classes: f.for_classes, screened: f.screened === "" ? null : Number(f.screened), referred: f.referred === "" ? null : Number(f.referred) };
    if (await act.run(() => schoolFetch(f.id ? `${V}/camps/${f.id}` : `${V}/camps`, json(f.id ? "PUT" : "POST", body)))) setF(null);
  };
  const edit = (c: Camp) => setF({ id: c.id, name: c.name, camp_date: c.camp_date, run_by: c.run_by, for_classes: c.for_classes, screened: c.screened === null ? "" : String(c.screened), referred: c.referred === null ? "" : String(c.referred) });
  const cells = (c: Camp) => [c.code, c.name, day(c.camp_date), c.run_by || "—", c.for_classes || "—", c.screened ?? "Planned", c.referred ?? "—"];
  return (
    <div className="space-y-5" data-report>
      <ErrorBanner message={d.error || (f ? "" : act.error)} />
      {d.data && !d.data.ready && <ErrorBanner message="Screening camps need a database update (migration 132)." />}
      <ListPanel title="Screening camps" noun="camps" search={search} onSearch={setSearch} exportName="screening-camps" extra={<button type="button" className={primaryCls} disabled={!d.data?.ready} onClick={() => setF({ ...blank })}>Add camp</button>}
        head={["Code", "Camp", "Date", "By", "For", "Screened", "Referred"]} exportRows={rows.map(cells)} tableHead={["Code", "Camp", "Date", "By", "For", "Screened", "Referred", ""]} empty="No camps yet."
        rows={rows.map((c) => [...cells(c), <button key="e" type="button" className={small} onClick={() => edit(c)}>Edit</button>])} />
      <Modal open={!!f} title={f?.id ? "Edit camp" : "Add camp"} onClose={() => setF(null)}>{f && <form onSubmit={save} className="space-y-3">
        <ErrorBanner message={act.error} />
        <Field label="Camp"><input className={inputCls} required minLength={2} maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><WheelDatePicker required className={inputCls} value={f.camp_date} onChange={(e) => setF({ ...f, camp_date: e.target.value })} /></Field>
          <Field label="By"><input className={inputCls} maxLength={80} value={f.run_by} onChange={(e) => setF({ ...f, run_by: e.target.value })} /></Field>
          <Field label="For"><input className={inputCls} maxLength={60} value={f.for_classes} onChange={(e) => setF({ ...f, for_classes: e.target.value })} /></Field>
          <Field label="Screened"><input type="number" min={0} className={inputCls} value={f.screened} onChange={(e) => setF({ ...f, screened: e.target.value })} /></Field>
          <Field label="Referred"><input type="number" min={0} className={inputCls} value={f.referred} onChange={(e) => setF({ ...f, referred: e.target.value })} /></Field>
        </div>
        <div className="flex justify-end gap-2"><button type="button" className={small} onClick={() => setF(null)}>Cancel</button><button type="submit" className={primaryCls} disabled={act.busy}>Save</button></div>
      </form>}</Modal>
    </div>
  );
}

export function HealthSetupPages({ tab }: { tab: "medical-room" | "screening-camps" }) {
  return tab === "screening-camps" ? <Camps /> : <MedicalRoom />;
}
