"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Loading } from "../../teacher/t/dash-pages";
import { Buttons, Field, input, post, primary, useDesk } from "./ui";

export interface Bed { id: string; label: string; hostel_id: string; hostel: string; hostel_gender: string; type: string; for_classes: string }
export interface Options {
  students: { id: string; name: string; class_label: string; registration_no: string; gender: string }[];
  beds: Bed[];
  plans: { id: string; name: string; per_month: number | null }[];
}
/** The same rule the server applies: a hostel takes only its own boys or girls. */
export const fits = (hostelGender: string, studentGender: string) => {
  const g = studentGender.trim().toLowerCase();
  return hostelGender === "Boys" ? ["male", "m", "boy"].includes(g) : hostelGender === "Girls" ? ["female", "f", "girl"].includes(g) : false;
};
export const bedLabel = (b: Bed) => [b.label, b.hostel, b.type, b.for_classes].filter(Boolean).join(" · ");
/** What a dialog was opened for: a bed, a hostel or an application; any of them may be left open. */
export interface Ask { bed_id?: string; hostel_id?: string; application?: { student_id: string; code: string; prefers: string; diet: string; note: string; home_town: string } }

function Form({ ask, onDone, reload }: { ask: Ask; onDone: (text: string) => void; reload: () => void }) {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Options>("/hostel/allocation/options"), []);
  const act = useDesk(reload);
  const app = ask.application;
  const [student, setStudent] = useState(app?.student_id ?? ""); const [bed, setBed] = useState(ask.bed_id ?? ""); const [plan, setPlan] = useState<string | null>(null);
  const [diet, setDiet] = useState(app?.note ?? ""); const [town, setTown] = useState(app?.home_town ?? ""); const [away, setAway] = useState(false);
  if (!x) return <><ErrorBanner message={error} /><Loading on={loading} /></>;
  const chosenBed = x.beds.find((b) => b.id === bed);
  const chosen = x.students.find((s) => s.id === student);
  // the room type that was asked for comes first
  const within = x.beds.filter((b) => (!ask.hostel_id || b.hostel_id === ask.hostel_id) && (!chosen || fits(b.hostel_gender, chosen.gender))).sort((a, b) => Number(b.type === app?.prefers) - Number(a.type === app?.prefers));
  const students = x.students.filter((s) => { const h = chosenBed?.hostel_gender ?? x.beds.find((b) => b.hostel_id === ask.hostel_id)?.hostel_gender; return h === undefined || fits(h, s.gender); });
  const wanted = app?.diet ? x.plans.find((p) => p.name.toLowerCase() === app.diet.toLowerCase())?.id : undefined;
  const meal = plan ?? wanted ?? "";
  const unset = x.beds.some((b) => !b.hostel_gender);
  const save = (e: FormEvent) => {
    e.preventDefault();
    void act.say(async () => (await post<{ bed: string }>("/hostel/allocations", { student_id: student, bed_id: bed, meal_plan_id: meal || null, diet_note: diet, home_town: town, out_of_state: away })).bed).then((ok) => { if (ok) onDone(`${chosen?.name ?? "The student"} has bed ${chosenBed?.label ?? ""}. Parents have been told.`); });
  };
  return (
    <form onSubmit={save} className="space-y-3">
      <ErrorBanner message={act.error} />
      {app && <p className="text-[13px] text-slate-600">Application {app.code}{app.prefers ? ` · prefers ${app.prefers}` : ""}</p>}
      <Field label="Student name"><SearchSelect className={input} required value={student} disabled={!!app} onChange={(e) => setStudent(e.target.value)}><option value="">Choose the student</option>{(app ? x.students : students).map((s) => <option key={s.id} value={s.id}>{`${s.name} · ${s.class_label} · ${s.registration_no}`}</option>)}</SearchSelect></Field>
      <Field label="Bed"><SearchSelect className={input} required value={bed} onChange={(e) => setBed(e.target.value)}><option value="">Choose a free bed</option>{within.map((b) => <option key={b.id} value={b.id}>{bedLabel(b)}</option>)}</SearchSelect></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Meal plan"><select className={input} value={meal} onChange={(e) => setPlan(e.target.value)}><option value="">No plan yet</option>{x.plans.map((p) => <option key={p.id} value={p.id}>{p.name}{p.per_month ? ` · ₹${p.per_month.toLocaleString("en-IN")} a month` : ""}</option>)}</select></Field>
        <Field label="Diet note (optional)"><input className={input} maxLength={80} value={diet} onChange={(e) => setDiet(e.target.value)} /></Field>
        <Field label="Home town"><input className={input} maxLength={60} value={town} onChange={(e) => setTown(e.target.value)} /></Field>
        <label className="flex items-center gap-2 self-end pb-2 text-[13px] text-slate-800"><input type="checkbox" className="h-4 w-4 accent-[#0294CE]" checked={away} onChange={(e) => setAway(e.target.checked)} />Home is out of state or abroad</label>
      </div>
      {!within.length && <p className="text-[12px] text-[#ac2c28]">{chosen ? `No free bed in a hostel for this student${chosen.gender ? "" : " (the student's gender is not on record)"}.` : "No free beds."}{unset ? " A hostel without a boys or girls setting takes nobody; the School Admin sets it under Hostel Setup." : ""}</p>}
      <p className="text-[11.5px] text-slate-500">The room type&apos;s yearly fee is put on the student&apos;s Fee &amp; Finance plan.</p>
      <Buttons><button type="submit" className={primary} disabled={act.busy || !student || !bed}>Allocate bed</button></Buttons>
    </form>
  );
}

export function AllocateDialog({ ask, onClose, onDone, reload }: { ask: Ask | null; onClose: () => void; onDone: (text: string) => void; reload: () => void }) {
  return (
    <Modal open={!!ask} title="Allocate a bed" onClose={onClose}>
      {ask && <Form key={`${ask.bed_id}-${ask.application?.code}-${ask.hostel_id}`} ask={ask} reload={reload} onDone={(t) => { onDone(t); onClose(); }} />}
    </Modal>
  );
}
