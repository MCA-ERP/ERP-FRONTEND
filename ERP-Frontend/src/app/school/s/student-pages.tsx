"use client";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { json, qs } from "@/lib/admin-api";
import { downloadCsv } from "@/components/admin/csv";
import { useRoster } from "./student-pages2";
import { BulkUpload, isoDate, type BulkField, type BulkLine, type BulkRow } from "@/components/admin/bulk-upload";
import { schoolFetch } from "@/lib/school-api";
import { Panel, SimpleTable, useAction } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner, Modal, btnGhost, btnPrimary, inputCls, useDebounced, useLoad } from "@/components/admin/ui";
import { Field, FormCard, ListPanel } from "./fo-pages";
import { Row, day, small } from "./dash-pages";
import { useGoTab } from "./tab-context";
import { SearchSelect } from "@/components/ui/search-select";


const Foot = ({ close }: { close: () => void }) => <div className="mt-4 flex justify-end border-t border-slate-100 pt-3"><button type="button" className={`${btnPrimary} !px-4 !py-1.5 text-[13px]`} onClick={close}>Close</button></div>;
const mask = (m: string) => { const d = (m ?? "").replace(/\D/g, ""); return d.length >= 10 ? `+91 ${d.slice(-10, -5)} ${d.slice(-5)}` : m || "—"; };

interface Stu { id: string; name: string; registration_no: string; class_section: string; class_id: string | null; gender: string; father: string; mobile: string; status: string; category: string; admission_date: string; raw_status: string }
interface StuData { year: { name: string } | null; list: Stu[]; grades: { id: string; name: string }[] }

// ═════════════ Student directory ═════════════
export type DirTab = "all-students" | "active-students" | "inactive-students" | "new-admissions";
const TITLE: Record<DirTab, string> = { "all-students": "All students", "active-students": "Active students", "inactive-students": "Inactive students", "new-admissions": "New admissions" };
const API_TAB: Record<DirTab, string> = { "all-students": "total", "active-students": "active", "inactive-students": "inactive", "new-admissions": "new" };

export function StudentDirectoryPages({ tab }: { tab: DirTab }) {
  const [search, setSearch] = useState("");
  const [grade, setGrade] = useState("");
  const [gender, setGender] = useState("");
  const [view, setView] = useState<Stu | null>(null);
  const q = useDebounced(search);
  const { data, error, loading } = useLoad(() => schoolFetch<StuData>(`/school/dashboard/students${qs({ tab: API_TAB[tab], search: q, grade, gender })}`), [tab, q, grade, gender]);
  const rows = data?.list ?? [];
  const status = (s: Stu) => (s.raw_status === "Active" ? "Active" : s.raw_status === "Left" ? "Withdrawn" : s.status);
  return (
    <div className="space-y-5" data-report>
      <ErrorBanner message={error} />
      <Panel title={TITLE[tab]} sub={`${rows.length} students`}>
        <div className="flex flex-wrap gap-2.5 border-b border-slate-100 p-4">
          <input className={`${inputCls} max-w-xs`} placeholder={`Search ${TITLE[tab].toLowerCase()}`} aria-label="Search students" value={search} onChange={(e) => setSearch(e.target.value)} />
          <SearchSelect className={`${inputCls} max-w-[10rem]`} aria-label="Class" value={grade} onChange={(e) => setGrade(e.target.value)}><option value="">All classes</option>{(data?.grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</SearchSelect>
          <select className={`${inputCls} max-w-[10rem]`} aria-label="Gender" value={gender} onChange={(e) => setGender(e.target.value)}><option value="">All genders</option><option value="male">Male</option><option value="female">Female</option></select>
        <button type="button" className={small} onClick={() => downloadCsv(`students-${tab}`, ["Student name", "Admission no.", "Class", "Gender", "Father", "Mobile", "Status"], rows.map((r) => [r.name, r.registration_no, r.class_section, r.gender, r.father, r.mobile, status(r)]))}>Export</button></div>
        <SimpleTable head={["Student name", "Class", "Gender", "Father", "Mobile", "Attendance", "Fee due", "Status", ""].map((h) => ({ h }))} empty={loading ? "Loading…" : "No students."}
          rows={rows.map((r) => [<Link key="n" href={`/school/students/student-profile?studentId=${r.id}`} className="block group"><p className="font-semibold text-[#026f9b] group-hover:underline">{r.name}</p><p className="text-xs text-slate-400 group-hover:text-[#026f9b]">{r.registration_no}</p></Link>, r.class_section, r.gender, r.father, mask(r.mobile), "—", "—", <Chip key="s" tone={r.raw_status === "Active" ? "good" : "mute"}>{status(r)}</Chip>,
            <span key="a" className="flex gap-1.5"><Link href={`/school/students/student-profile?studentId=${r.id}`} className={small}>Profile</Link><button type="button" className={small} onClick={() => setView(r)}>View details</button></span>])} />
      </Panel>
      <Modal open={!!view} title={view?.name ?? ""} onClose={() => setView(null)}>{view && <><dl><Row k="Admission no." v={view.registration_no} /><Row k="Class" v={view.class_section} /><Row k="Gender" v={view.gender} /><Row k="Category" v={view.category} /><Row k="Father" v={view.father} /><Row k="Mobile" v={view.mobile} /><Row k="Admitted" v={day(view.admission_date)} /><Row k="Status" v={status(view)} /></dl><Foot close={() => setView(null)} /></>}</Modal>
    </div>
  );
}

// ═════════════ Student registration ═════════════
export type RegTab = "add-student" | "bulk-import" | "registration-list";
export function StudentRegistrationPages({ tab }: { tab: RegTab }) {
  return tab === "add-student" ? <AddStudent /> : tab === "bulk-import" ? <BulkImport /> : <RegistrationList />;
}

interface Section { id: string; grade_id: string; name: string }
interface Setup { grades: { id: string; name: string }[]; sections: Section[] }
const useSetup = () => useLoad(async (): Promise<Setup> => {
  const [years, grades] = await Promise.all([schoolFetch<{ years: { id: string; is_current: boolean }[] }>("/school/years"), schoolFetch<{ grades: { id: string; name: string; is_active: boolean }[] }>("/school/grades")]);
  const cur = years.years.find((y) => y.is_current);
  const sections = cur ? (await schoolFetch<{ sections: Section[] }>(`/school/sections?academic_year_id=${cur.id}`)).sections : [];
  return { grades: grades.grades.filter((g) => g.is_active), sections };
}, []);

function AddStudent() {
  const go = useGoTab();
  const setup = useSetup();
  const act = useAction(() => undefined);
  const blank = { first_name: "", last_name: "", date_of_birth: "", gender: "Female", grade_id: "", section: "", guardian_name: "", guardian_phone: "", previous_school: "", address: "" };
  const [f, setF] = useState(blank);
  const G = setup.data?.grades ?? [];
  const gradeId = f.grade_id || G[0]?.id || "";
  const secs = (setup.data?.sections ?? []).filter((s) => s.grade_id === gradeId);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const grade = G.find((g) => g.id === gradeId);
    if (!grade) return;
    const { grade_id: _g, ...rest } = f;
    void _g;
    if (await act.run(() => schoolFetch("/sis/students", json("POST", { ...rest, section: f.section || secs[0]?.name || "", grade: grade.name, guardian_relation: "Father" })))) { setF(blank); go("registration-list"); }
  };
  return (
    <FormCard title="New student" onSubmit={submit} onDiscard={() => setF(blank)} busy={act.busy} error={act.error || setup.error}>
      <Field label="First name *"><input className={inputCls} required maxLength={100} value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} /></Field>
      <Field label="Last name *"><input className={inputCls} required maxLength={100} value={f.last_name} onChange={(e) => setF({ ...f, last_name: e.target.value })} /></Field>
      <Field label="Date of birth *"><WheelDatePicker required className={inputCls} value={f.date_of_birth} onChange={(e) => setF({ ...f, date_of_birth: e.target.value })} /></Field>
      <Field label="Gender"><select className={inputCls} value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })}><option>Female</option><option>Male</option><option>Other</option></select></Field>
      <Field label="Class *"><SearchSelect className={inputCls} value={gradeId} onChange={(e) => setF({ ...f, grade_id: e.target.value, section: "" })}>{G.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</SearchSelect></Field>
      <Field label={secs.length ? "Section *" : "Section"}><SearchSelect className={inputCls} value={f.section || secs[0]?.name || ""} onChange={(e) => setF({ ...f, section: e.target.value })}>{!secs.length && <option value="">No section</option>}{secs.map((s) => <option key={s.id}>{s.name}</option>)}</SearchSelect></Field>
      <Field label="Father's name *"><input className={inputCls} required maxLength={200} value={f.guardian_name} onChange={(e) => setF({ ...f, guardian_name: e.target.value })} /></Field>
      <Field label="Parent mobile *"><input className={inputCls} required minLength={10} maxLength={30} inputMode="tel" placeholder="+91" value={f.guardian_phone} onChange={(e) => setF({ ...f, guardian_phone: e.target.value })} /></Field>
      <Field label="Previous school"><input className={inputCls} maxLength={150} placeholder="Empty if this is the first school" value={f.previous_school} onChange={(e) => setF({ ...f, previous_school: e.target.value })} /></Field>
      <div className="sm:col-span-2 lg:col-span-5"><Field label="Address"><textarea className={`${inputCls} min-h-[5rem]`} maxLength={500} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field></div>
    </FormCard>
  );
}

const STUDENT_FIELDS: BulkField[] = [
  { key: "name", label: "Name", required: true, format: "First and last name", example: "Riya Shah" },
  { key: "cls", label: "Class", required: true, format: "Must match a class name of the school", example: "Class 1" },
  { key: "section", label: "Section", required: true, format: "A section that exists in that class", example: "A" },
  { key: "dob", label: "Date of birth", required: true, date: true, format: "DD/MM/YYYY, or an Excel date", example: "12/04/2019" },
  { key: "father", label: "Father", required: true, format: "Father's name", example: "Kiran Shah" },
  { key: "mobile", label: "Mobile", required: true, format: "At least 10 digits", example: "9848012311" },
];
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function BulkImport() {
  const setup = useSetup();
  const roster = useRoster();
  const G = setup.data?.grades ?? [];
  const check = (rows: BulkRow[]) => {
    const here = new Set((roster.data?.items ?? []).map((r) => `${r.name}|${r.class_label}`.toLowerCase()));
    const seen = new Set<string>();
    return rows.map((r) => {
      const problems: string[] = [];
      const grade = G.find((g) => same(g.name, r.cls));
      const own = (setup.data?.sections ?? []).filter((x) => x.grade_id === grade?.id);
      if (!r.name.includes(" ")) problems.push("name (first and last)");
      if (!grade) problems.push("class");
      if (grade && (own.length ? !own.some((x) => same(x.name, r.section)) : !!r.section)) problems.push("section");
      if (!isoDate(r.dob)) problems.push("date of birth");
      if (!r.father) problems.push("father's name");
      if (/e\+/i.test(r.mobile) || r.mobile.replace(/\D/g, "").length < 10) problems.push("mobile");
      if (problems.length) return `Check ${problems.join(", ")}`;
      // the same child twice would be enrolled twice, so a second upload of the same file adds nobody
      const key = `${r.name}|${grade!.name} ${r.section}`.toLowerCase();
      if (here.has(key)) return "Duplicate: already in this section";
      const again = `${r.name}|${r.dob}|${r.mobile.replace(/\D/g, "").slice(-10)}`.toLowerCase();
      if (seen.has(again)) return "Duplicate: same name, date of birth and mobile as an earlier row";
      seen.add(again);
      return "";
    });
  };
  const upload = async (lines: BulkLine[], progress: (n: number) => void, stopped: () => boolean) => {
    let done = 0, tried = 0;
    const failed: { line: number; message: string }[] = [];
    const one = async ({ values: v }: BulkLine) => {
      const [first, ...rest] = v.name.split(/\s+/);
      const grade = G.find((g) => same(g.name, v.cls))!;
      const section = (setup.data?.sections ?? []).find((x) => x.grade_id === grade.id && same(x.name, v.section))?.name ?? v.section;
      const body = { first_name: first, last_name: rest.join(" "), grade: grade.name, section, date_of_birth: isoDate(v.dob), guardian_name: v.father, guardian_phone: v.mobile, guardian_relation: "Father" };
      for (let attempt = 0; ; attempt++) {
        try { await schoolFetch("/sis/students", json("POST", body)); return; }
        catch (e) {
          // a refusal for going too fast is safe to repeat: nothing was saved
          if (attempt < 4 && e instanceof Error && /too many requests/i.test(e.message)) { await wait(20_000); continue; }
          throw e;
        }
      }
    };
    // one section at a time keeps roll numbers in order; different sections go side by side
    const groups = [...lines.reduce((m, l) => m.set(`${l.values.cls}|${l.values.section}`.toLowerCase(), [...(m.get(`${l.values.cls}|${l.values.section}`.toLowerCase()) ?? []), l]), new Map<string, BulkLine[]>()).values()];
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let group = groups.shift(); group; group = groups.shift()) {
        for (const l of group) {
          if (stopped()) return;
          try { await one(l); done++; } catch (e) { failed.push({ line: l.line, message: e instanceof Error ? e.message : "failed" }); }
          progress(++tried);
        }
      }
    }));
    roster.reload();
    return { done, failed: failed.sort((a, b) => a.line - b.line) };
  };
  return (
    <div className="space-y-5">
      <ErrorBanner message={setup.error || roster.error} />
      <BulkUpload noun="students" templateName="student-upload-template" openHref="/school/students/student-directory" openLabel="Open student directory" fields={STUDENT_FIELDS} ready={!!setup.data && !!roster.data} check={check} upload={upload} />
    </div>
  );
}

function RegistrationList() {
  const { data, error, loading } = useLoad(() => schoolFetch<StuData>("/school/dashboard/students?tab=new"), []);
  const [search, setSearch] = useState("");
  const all = data?.list ?? [];
  const rows = all.filter((r) => !search.trim() || JSON.stringify(Object.values(r)).toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <ListPanel title="Registrations" noun="students" search={search} onSearch={setSearch} exportName="registrations" head={["Student name", "Admission no.", "Class", "Father", "Mobile", "Registered"]}
        exportRows={rows.map((r) => [r.name, r.registration_no, r.class_section, r.father, r.mobile, day(r.admission_date)])}
        tableHead={["Student name", "Admission no.", "Class", "Father", "Mobile", "Registered"]} empty={loading ? "Loading…" : "Nobody registered this year yet."}
        rows={rows.map((r) => [<Link key="n" href={`/school/students/student-profile?studentId=${r.id}`} className="font-semibold text-[#026f9b] hover:underline">{r.name}</Link>, <Link key="id" href={`/school/students/student-profile?studentId=${r.id}`} className="font-medium text-[#026f9b] hover:underline">{r.registration_no}</Link>, r.class_section, r.father, mask(r.mobile), day(r.admission_date)])} />
    </div>
  );
}

void btnGhost;
