"use client";
import { schoolFetch } from "@/lib/school-api";
import { inputCls, useLoad } from "@/components/admin/ui";

/** Type or pick an admission number; the student's details come up with it. */
export interface Pupil { id: string; name: string; class_name: string; section: string; admission_no: string; roll_no: string; gender: string; status: string; hosteler: boolean }
interface Summary extends Pupil { guardians: { relation: string; name: string; phone: string }[] }

export const usePupils = () => useLoad(() => schoolFetch<{ items: Pupil[] }>("/school/front-office/students"), []);
export const findPupil = (items: Pupil[], admission: string) => items.find((p) => p.admission_no.toLowerCase() === admission.trim().toLowerCase());

export function AdmissionInput({ value, onChange, items, required }: { value: string; onChange: (v: string) => void; items: Pupil[]; required?: boolean }) {
  return (
    <>
      <input className={inputCls} list="admission-numbers" required={required} maxLength={40} placeholder="Type the admission number" value={value} onChange={(e) => onChange(e.target.value)} />
      <datalist id="admission-numbers">{items.map((p) => <option key={p.id} value={p.admission_no}>{p.name}</option>)}</datalist>
    </>
  );
}

export function StudentCard({ id }: { id: string | undefined }) {
  const d = useLoad(() => (id ? schoolFetch<Summary>(`/school/front-office/students/${id}`) : Promise.resolve(null)), [id]);
  const s = d.data;
  if (!id || !s || s.id !== id) return null;
  const facts: [string, string][] = [["Name", s.name], ["Class", s.class_name], ["Section", s.section], ["Admission no.", s.admission_no], ["Roll no.", s.roll_no], ["Gender", s.gender], ["Status", s.status], ...s.guardians.map((g): [string, string] => [g.relation, [g.name, g.phone].filter(Boolean).join(" · ")])];
  return (
    <dl className="grid gap-x-4 gap-y-1 rounded-xl border border-[#c0e4f3] bg-[#f3f9fd] p-3 text-[13px] sm:grid-cols-2">
      {facts.map(([k, v], i) => <div key={`${k}${i}`} className="flex gap-2"><dt className="w-24 shrink-0 text-slate-500">{k}</dt><dd className="font-medium text-slate-900">{v || "—"}</dd></div>)}
    </dl>
  );
}
