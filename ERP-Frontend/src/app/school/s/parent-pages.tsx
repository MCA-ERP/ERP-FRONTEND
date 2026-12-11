"use client";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";

import { BulkUpload, inBatches, type BulkField, type BulkLine, type BulkRow } from "@/components/admin/bulk-upload";
import { useAction } from "@/components/admin/dash";
import { Chip, Tiles } from "@/components/admin/dash-ui";
import { Toggle } from "@/components/admin/toggle";
import { ErrorBanner, Modal, btnGhost, btnPrimary, inputCls, useLoad } from "@/components/admin/ui";
import { Field, FormCard, ListPanel, has, pct } from "./fo-pages";
import { Row, day, small } from "./dash-pages";
import { useRoster } from "./student-pages2";
import { SearchSelect } from "@/components/ui/search-select";
import { Toast, useFlash } from "@/components/admin/toast";

const PM = "/school/parents-mgmt";
const primaryCls = "rounded-full bg-[#026f9b] px-3 py-1 text-xs font-semibold text-white hover:bg-[#014a67] disabled:opacity-50";
const quietCls = "rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#ac2c28] hover:border-slate-400 disabled:opacity-50";
const Foot = ({ close, left }: { close: () => void; left?: ReactNode }) => <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><span className="flex gap-1.5">{left}</span><button type="button" className={`${btnPrimary} !px-4 !py-1.5 text-[13px]`} onClick={close}>Close</button></div>;
const Note = ({ children }: { children: ReactNode }) => <p className="px-5 pb-4 text-[13px] text-slate-600 sm:col-span-2 lg:col-span-5">{children}</p>;
const todayIso = () => new Date().toISOString().slice(0, 10);

interface Kid { id: string; name: string; class_label: string }
export interface Parent { id: string; name: string; relation: string; mobile: string; email: string; parent_code: string; login: "Not installed" | "Active" | "Inactive"; app: "Installed" | "Not installed"; students: Kid[]; spouse: { id: string; name: string; occupation: string } | null; can_pick_up: boolean }
interface Full extends Parent { qualification: string; occupation: string; whatsapp: string; language: string; emergency_name: string; emergency_phone: string; address: string; city: string; pincode: string; income_band: string }
export const useParents = () => useLoad(() => schoolFetch<{ items: Parent[] }>(PM), []);
const tone = (s: string): "good" | "mute" | "warn" => (s === "Active" || s === "Installed" || s === "Approved" ? "good" : s === "Inactive" || s === "Not installed" ? "mute" : "warn");
const loginLabel = (p: Parent) => (p.login === "Not installed" ? "No login" : p.login);
const kidLinks = (ks: Kid[], long = true) => ks.length ? ks.map((k, i) => <span key={k.id}>{i > 0 && ", "}<Link href="/school/students/student-profile" className="font-semibold text-[#026f9b] hover:underline">{long ? k.name : k.name.split(" ")[0]}</Link>{long && <span className="text-slate-500"> {k.class_label}</span>}</span>) : <span className="text-slate-400">—</span>;
const NameCell = ({ p }: { p: Parent }) => <div><p className="font-semibold text-slate-900">{p.name}</p>{p.spouse && <p className="text-xs text-slate-400">{p.spouse.name}</p>}</div>;

function ParentModal({ p, close, left }: { p: Parent | null; close: () => void; left?: ReactNode }) {
  return <Modal open={!!p} title={p?.name ?? ""} onClose={close}>{p && <>
    <dl><Row k="Parent ID" v={p.parent_code || "—"} /><Row k="Relation" v={p.relation} />{p.spouse && <Row k="Other parent" v={p.spouse.name} />}<Row k="Children" v={p.students.map((k) => `${k.name} (${k.class_label})`).join(", ") || "—"} /><Row k="Mobile" v={p.mobile || "—"} /><Row k="Email" v={p.email || "—"} /><Row k="Parent app" v={p.app} /><Row k="Login" v={loginLabel(p)} /></dl>
    <Foot close={close} left={left} /></>}</Modal>;
}

// ═════════════ directory ═════════════
export type DirTab = "all-parents" | "active-parents" | "inactive-parents";
export function ParentDirectoryPages({ tab, heading }: { tab: DirTab; heading?: string }) {
  const { data, error, loading } = useParents();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<Parent | null>(null);
  const all = data?.items ?? [];
  const list = tab === "active-parents" ? all.filter((p) => p.login !== "Inactive") : tab === "inactive-parents" ? all.filter((p) => p.login === "Inactive") : all;
  const rows = list.filter((p) => has({ n: p.name, s: p.students.map((k) => k.name), m: p.mobile, c: p.parent_code }, search));
  const title = heading ?? { "all-parents": "All Parents", "active-parents": "Active Parents", "inactive-parents": "Inactive Parents" }[tab];
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <ListPanel title={title} noun="parents" search={search} onSearch={setSearch} exportName={tab} head={["Parent", "Other parent", "Student name", "Mobile", "Parent app", "Login"]}
        exportRows={rows.map((p) => [p.name, p.spouse?.name ?? "", p.students.map((k) => `${k.name} ${k.class_label}`).join("; "), p.mobile, p.app, loginLabel(p)])}
        tableHead={["Parent", "Student name", "Mobile", "Parent app", "Login", ""]} empty={loading ? "Loading…" : "No parents yet."}
        rows={rows.map((p) => [<NameCell key="n" p={p} />, kidLinks(p.students), p.mobile || "—", <Chip key="a" tone={tone(p.app)}>{p.app}</Chip>, <Chip key="l" tone={tone(p.login)}>{loginLabel(p)}</Chip>, <button key="v" type="button" className={small} onClick={() => setView(p)}>View details</button>])} />
      <ParentModal p={view} close={() => setView(null)} />
    </div>
  );
}

// ═════════════ registration ═════════════
const RELATIONS = ["Father", "Mother", "Guardian"];
function AddParent() {
  const roster = useRoster();
  const act = useAction(() => undefined);
  const blank = { full_name: "", relation: "Father", phone: "", email: "", occupation: "", student_id: "", address: "", create_login: true };
  const [f, setF] = useState(blank);
  const [done, setDone] = useFlash("");
  const kids = roster.data?.items ?? [];
  const sid = f.student_id || kids[0]?.id || "";
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setDone("");
    const ok = await act.run(() => schoolFetch(PM, json("POST", { ...f, student_id: sid })));
    if (ok) { setDone(`${f.full_name} added.`); setF(blank); }
  };
  return (
    <div className="space-y-4">
      <ErrorBanner message={roster.error} />
      {done && <Toast>{done}</Toast>}
      <FormCard title="New parent" onSubmit={submit} onDiscard={() => { setF(blank); setDone(""); }} busy={act.busy} error={act.error}>
        <Field label="Full name"><input className={inputCls} required minLength={2} maxLength={200} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
        <Field label="Relation"><SearchSelect className={inputCls} value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value })}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</SearchSelect></Field>
        <Field label="Mobile"><input className={inputCls} required inputMode="tel" placeholder="+91" maxLength={30} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Email"><input type="email" className={inputCls} maxLength={255} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Occupation"><input className={inputCls} maxLength={100} value={f.occupation} onChange={(e) => setF({ ...f, occupation: e.target.value })} /></Field>
        <div className="sm:col-span-2 lg:col-span-5"><Field label="Link to student"><SearchSelect className={`${inputCls} max-w-xs`} required value={sid} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{!kids.length && <option value="">No students</option>}{kids.map((r) => <option key={r.id} value={r.id} data-status={r.status}>{r.name} · {r.class_label}</option>)}</SearchSelect></Field></div>
        <div className="sm:col-span-2 lg:col-span-5"><Field label="Address"><textarea className={`${inputCls} min-h-20`} maxLength={400} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field></div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-4 sm:col-span-2 lg:col-span-5"><div><p className="text-[13px] font-medium text-slate-900">Create a parent app login</p><p className="text-[11px] text-slate-500">The one-time password goes out when SMS is connected.</p></div><Toggle checked={f.create_login} onChange={(v) => setF({ ...f, create_login: v })} label="Create a parent app login" /></div>
      </FormCard>
    </div>
  );
}

function BulkParents() {
  const roster = useRoster();
  const first = roster.data?.items[0]?.registration_no ?? "ADM001";
  const fields: BulkField[] = [
    { key: "name", label: "Parent", required: true, format: "Parent's full name", example: "Kiran Shah" },
    { key: "relation", label: "Relation", required: false, format: "Father, Mother or Guardian", example: "Father" },
    { key: "mobile", label: "Mobile", required: true, format: "At least 8 characters", example: "+91 98480 12311" },
    { key: "email", label: "Email", required: false, format: "An email address", example: "kiran@example.com" },
    { key: "adm", label: "Student admission no.", required: true, format: "Must match a student of the school", example: first },
  ];
  const check = (rows: BulkRow[]) => {
    const known = new Set((roster.data?.items ?? []).map((r) => r.registration_no.toLowerCase()));
    const seen = new Set<string>();
    return rows.map((r) => {
      const problems: string[] = [];
      if (r.name.length < 2) problems.push("name");
      if (/e\+/i.test(r.mobile) || r.mobile.length < 8) problems.push("mobile");
      if (!known.has(r.adm.toLowerCase())) problems.push("student admission no.");
      if (problems.length) return `Check ${problems.join(", ")}`;
      const key = `${r.adm}|${r.mobile.replace(/\D/g, "").slice(-10)}`.toLowerCase();
      const mail = r.email ? `${r.adm}|${r.email}`.toLowerCase() : "";
      if (seen.has(key) || (mail && seen.has(mail))) return "Duplicate: same mobile or email for this student as an earlier row";
      seen.add(key); if (mail) seen.add(mail);
      return "";
    });
  };
  const upload = async (lines: BulkLine[], progress: (n: number) => void, stopped: () => boolean) => {
    let added = 0; const problems: { line: number; message: string }[] = [];
    await inBatches(lines, 500, async (part, from) => {
      if (stopped()) return;
      const r = await bulkOf(part);
      added += r.added; problems.push(...r.problems.map((p) => ({ line: part[p.row - 2]?.line ?? p.row, message: p.message })));
      progress(from + part.length);
    });
    return { done: added, failed: problems };
  };
  const bulkOf = async (lines: BulkLine[]) => {
    const r = await schoolFetch<{ added: number; problems: { row: number; message: string }[] }>(`${PM}/bulk`, json("POST", { rows: lines.map((l) => ({ full_name: l.values.name, relation: l.values.relation, phone: l.values.mobile, email: l.values.email, student_admission_no: l.values.adm })) }));
    return r;
  };
  return (
    <div className="space-y-5">
      <ErrorBanner message={roster.error} />
      <BulkUpload noun="parents" templateName="parent-upload-template" openHref="/school/students/parent-guardian" openLabel="Open parents" fields={fields} ready={!!roster.data} check={check} upload={upload} />
    </div>
  );
}

export function ParentRegistrationPages({ tab }: { tab: "add-parent" | "bulk-import" }) { return tab === "add-parent" ? <AddParent /> : <BulkParents />; }

// ═════════════ profile ═════════════
export type ProfTab = "personal-details" | "contact-details" | "address";
const BANDS = ["Below ₹5 lakh", "₹5–10 lakh", "₹10–20 lakh", "Above ₹20 lakh"];
/** Chooses the parent on the profile pages: a search box, narrowed by the class and section of their children. */
function ParentPicker({ parents, value, onPick }: { parents: Parent[]; value: Parent | null; onPick: (id: string) => void }) {
  const roster = useRoster().data?.items ?? [];
  const [query, setQuery] = useState(""); const [grade, setGrade] = useState(""); const [section, setSection] = useState(""); const [open, setOpen] = useState(false);
  const byId = new Map(roster.map((r) => [r.id, r]));
  const grades = [...new Map([...roster].sort((a, b) => a.sort - b.sort).map((r) => [r.grade_id, r.class_name])).entries()].filter(([id]) => id);
  const sections = [...new Set(roster.filter((r) => !grade || r.grade_id === grade).map((r) => r.section).filter(Boolean))].sort();
  // one child has to be in both the chosen class and the chosen section
  const inClass = (g: string, s: string) => parents.filter((p) => (!g && !s) || p.students.some((k) => { const r = byId.get(k.id); return !!r && (!g || r.grade_id === g) && (!s || r.section === s); }));
  const needle = query.trim().toLowerCase();
  const found = inClass(grade, section).filter((p) => !needle || [p.name, p.spouse?.name, p.mobile, p.parent_code, ...p.students.flatMap((k) => [k.name, byId.get(k.id)?.registration_no])].join(" ").toLowerCase().includes(needle));
  const choose = (id: string) => { onPick(id); setQuery(""); setOpen(false); };
  // changing the class or section moves to the first parent in it
  const narrow = (g: string, s: string) => { setGrade(g); setSection(s); onPick(inClass(g, s)[0]?.id ?? "none"); };
  const pill = "inline-flex items-center gap-2 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] py-0.5 pl-3.5 pr-2 text-[13px] text-[#026f9b]";
  const select = "cursor-pointer bg-transparent py-1.5 font-semibold text-slate-900 outline-none";
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
      <div className="relative w-full sm:w-80" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
        <input type="search" aria-label="Search parent" placeholder="Search parent by name, child, mobile or ID…" className={`${inputCls} !py-1.5 text-[13px]`} value={query}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if (e.key === "Enter" && found[0]) { e.preventDefault(); choose(found[0].id); } }} />
        {open && (
          <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
            {!found.length && <li className="px-3 py-2 text-[13px] text-slate-500">No parent matches.</li>}
            {found.slice(0, 50).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => choose(p.id)} className={`block w-full px-3 py-1.5 text-left hover:bg-slate-50 ${p.id === value?.id ? "bg-[#f3f9fd]" : ""}`}>
                  <span className="block text-[13px] font-semibold text-slate-900">{p.name}</span>
                  <span className="block text-xs text-slate-500">{[p.students.map((k) => `${k.name} (${k.class_label || "—"})`).join(", "), p.mobile, p.parent_code].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
            {found.length > 50 && <li className="px-3 py-2 text-xs text-slate-500">Showing 50 of {found.length}. Type to narrow the list.</li>}
          </ul>
        )}
      </div>
      <label className={pill}>Class<SearchSelect aria-label="Class" value={grade} onChange={(e) => narrow(e.target.value, "")} className={select}><option value="">All classes</option>{grades.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</SearchSelect></label>
      <label className={pill}>Section<SearchSelect aria-label="Section" value={section} onChange={(e) => narrow(grade, e.target.value)} className={select}><option value="">All sections</option>{sections.map((x) => <option key={x} value={x}>{x}</option>)}</SearchSelect></label>
      {value && <span className="ml-auto flex flex-wrap items-center gap-2 text-[13px]"><span className="font-semibold text-slate-900">{value.name}</span>{value.students[0] && <span className="text-slate-500">parent of {value.students[0].name}</span>}<Chip tone={tone(value.login)}>{loginLabel(value)}</Chip></span>}
    </div>
  );
}

export function ParentProfilePages({ tab }: { tab: ProfTab }) {
  const list = useParents();
  const [pick, setPick] = useState("");
  const parents = list.data?.items ?? [];
  const id = pick === "none" ? "" : pick || parents[0]?.id || "";
  const one = useLoad(() => (id ? schoolFetch<Full>(`${PM}/${id}`) : Promise.resolve(null)), [id]);
  const act = useAction(() => { one.reload(); list.reload(); });
  const [f, setF] = useState<Record<string, string>>({});
  const [saved, setSaved] = useFlash(false);
  // while the next parent loads, the last one's details are not shown under the new name
  const p = one.data?.id === id ? one.data : null;
  const v = (k: string, d = "") => f[k] ?? ((p as unknown as Record<string, string> | null)?.[k] || d);
  const set = (k: string, x: string) => { setF((o) => ({ ...o, [k]: x })); setSaved(false); };
  const inp = (k: string, label: string, o: { max?: number; type?: string; ro?: boolean; value?: string } = {}) => <Field label={label}><input type={o.type ?? "text"} className={inputCls} maxLength={o.max ?? 150} readOnly={o.ro} disabled={o.ro} value={o.value ?? v(k)} onChange={(e) => set(k, e.target.value)} /></Field>;
  const submit = async (e: FormEvent) => { e.preventDefault(); setSaved(false); const body: Record<string, string> = { ...f }; if (await act.run(() => schoolFetch(`${PM}/${id}`, json("PUT", body)))) { setF({}); setSaved(true); } };
  const cur = parents.find((x) => x.id === id);
  const title = { "personal-details": "Personal details", "contact-details": "Contact details", address: "Address" }[tab];
  const sp = p?.relation === "Mother" ? "Father" : "Mother";
  return (
    <div>
      <ErrorBanner message={list.error || one.error} />
      <ParentPicker parents={parents} value={cur ?? null} onPick={(next) => { setPick(next); setF({}); setSaved(false); }} />
      {p && <FormCard title={title} onSubmit={submit} onDiscard={() => { setF({}); setSaved(false); }} busy={act.busy} error={act.error}>
        {tab === "personal-details" && <>
          {inp("full_name", "Name", { max: 200, value: f.full_name ?? p.name })}
          <Field label="Relation"><SearchSelect className={inputCls} disabled value={p.relation}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</SearchSelect></Field>
          {inp("occupation", "Occupation", { max: 100 })}{inp("qualification", "Qualification", { max: 100 })}
          <div><Field label="Parent ID"><input className={inputCls} disabled readOnly value={p.parent_code} /></Field><p className="mt-1 text-[11px] text-slate-500">Set by the system. Parents see it in their portal.</p></div>
          {p.spouse && <>{inp("spouse_name", `${sp}'s name`, { max: 200, value: f.spouse_name ?? p.spouse.name })}{inp("spouse_occupation", `${sp}'s occupation`, { max: 100, value: f.spouse_occupation ?? p.spouse.occupation })}</>}
          <Field label="Annual income (optional)"><SearchSelect className={inputCls} value={v("income_band")} onChange={(e) => set("income_band", e.target.value)}><option value="">—</option>{[...new Set([...BANDS, ...(p.income_band ? [p.income_band] : [])])].map((b) => <option key={b}>{b}</option>)}</SearchSelect></Field>
        </>}
        {tab === "contact-details" && <>
          {inp("phone", "Mobile", { max: 30, value: v("phone", p.mobile) })}{inp("email", "Email", { max: 255, type: "email" })}{inp("whatsapp", "WhatsApp", { max: 30 })}
          <Field label="Preferred language"><SearchSelect className={inputCls} value={v("language")} onChange={(e) => set("language", e.target.value)}><option value="">—</option>{["English", "Hindi", "Telugu"].map((l) => <option key={l}>{l}</option>)}</SearchSelect></Field>
          {inp("emergency_name", "Emergency contact name")}{inp("emergency_phone", "Emergency contact number", { max: 30 })}
          <Note>Parents can&apos;t change their mobile number themselves. They request it, and you approve it in Parent Requests › Mobile Number Changes.</Note>
        </>}
        {tab === "address" && <>
          <div className="sm:col-span-2 lg:col-span-5"><Field label="Address"><textarea className={`${inputCls} min-h-20`} maxLength={400} value={v("address")} onChange={(e) => set("address", e.target.value)} /></Field></div>
          {inp("city", "City", { max: 100 })}{inp("pincode", "PIN code", { max: 10 })}
        </>}
        {saved && <Toast>Saved</Toast>}
      </FormCard>}
      {!p && !one.loading && !list.loading && <p className="py-8 text-center text-sm text-slate-400">{parents.length ? "No parent in this class and section." : "No parents yet."}</p>}
    </div>
  );
}

// ═════════════ family mapping ═════════════
interface Fam { siblings: { id: string; family: string; children: Kid[] }[]; guardians: { id: string; student_id: string; student: string; guardian: string; relation: string; can_pick_up: boolean }[] }
export type FamTab = "link-students" | "sibling-mapping" | "guardian-mapping";
export function FamilyMappingPages({ tab }: { tab: FamTab }) {
  const list = useParents();
  const fam = useLoad(() => schoolFetch<Fam>(`${PM}/family`), []);
  const roster = useRoster();
  const act = useAction(() => { list.reload(); fam.reload(); });
  const [search, setSearch] = useState("");
  const [view, setView] = useState<Parent | null>(null);
  const [vf, setVf] = useState<Fam["siblings"][number] | null>(null);
  const [vg, setVg] = useState<Fam["guardians"][number] | null>(null);
  const [link, setLink] = useState<Parent | null>(null);
  const [lf, setLf] = useState({ student_id: "", relation: "Father" });
  const err = <ErrorBanner message={list.error || fam.error || roster.error || act.error} />;
  if (tab === "link-students") {
    const all = list.data?.items ?? [];
    const rows = all.filter((p) => has({ n: p.name, s: p.students.map((k) => k.name), m: p.mobile }, search));
    const kids = (roster.data?.items ?? []).filter((r) => !link?.students.some((k) => k.id === r.id));
    const save = async (e: FormEvent) => { e.preventDefault(); if (link && await act.run(() => schoolFetch(`${PM}/${link.id}/link`, json("POST", { student_id: lf.student_id || kids[0]?.id, relation: lf.relation })))) setLink(null); };
    return (
      <div data-report>{err}
        <ListPanel title="Linked students" noun="parents" search={search} onSearch={setSearch} exportName="linked-students" head={["Parent", "Students", "Mobile"]} exportRows={rows.map((p) => [p.name, p.students.map((k) => `${k.name} (${k.class_label})`).join("; "), p.mobile])}
          tableHead={["Parent", "Students", "Mobile", ""]} empty={list.loading ? "Loading…" : "No parents yet."}
          rows={rows.map((p) => [<b key="n" className="font-semibold text-slate-900">{p.name}</b>, kidLinks(p.students.map((k) => ({ ...k, name: `${k.name.split(" ")[0]} (${k.class_label.replace(/\s+[A-Z]$/, "")})` })), false), p.mobile || "—", <span key="a" className="flex gap-1.5"><button type="button" className={small} onClick={() => { setLink(p); setLf({ student_id: "", relation: p.relation }); }}>Link a student</button><button type="button" className={small} onClick={() => setView(p)}>View details</button></span>])} />
        <ParentModal p={view} close={() => setView(null)} />
        <Modal open={!!link} title={`Link a student to ${link?.name ?? ""}`} onClose={() => setLink(null)}>
          <form onSubmit={save} className="space-y-3">
            <Field label="Student name"><SearchSelect className={inputCls} required value={lf.student_id || kids[0]?.id || ""} onChange={(e) => setLf({ ...lf, student_id: e.target.value })}>{kids.map((r) => <option key={r.id} value={r.id} data-status={r.status}>{r.name} · {r.class_label}</option>)}</SearchSelect></Field>
            <Field label="Relation"><SearchSelect className={inputCls} value={lf.relation} onChange={(e) => setLf({ ...lf, relation: e.target.value })}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</SearchSelect></Field>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={btnGhost} onClick={() => setLink(null)}>Cancel</button><button type="submit" className={btnPrimary} disabled={act.busy}>Link</button></div>
          </form>
        </Modal>
      </div>
    );
  }
  if (tab === "sibling-mapping") {
    const rows = (fam.data?.siblings ?? []).filter((x) => has({ f: x.family, c: x.children.map((k) => k.name) }, search));
    return (
      <div data-report>{err}
        <ListPanel title="Siblings" noun="families" search={search} onSearch={setSearch} exportName="siblings" head={["Family", "Children"]} exportRows={rows.map((x) => [x.family, x.children.map((k) => `${k.name} ${k.class_label}`).join("; ")])}
          tableHead={["Family", "Children", "Sibling discount", ""]} empty={fam.loading ? "Loading…" : "No families with more than one child yet."}
          rows={rows.map((x) => [<b key="n" className="font-semibold text-slate-900">{x.family}</b>, <span key="c">{x.children.map((k, i) => <span key={k.id}>{i > 0 && ", "}<span className="font-semibold text-[#026f9b]">{k.name.split(" ")[0]}</span> · {k.class_label}</span>)}</span>, <Chip key="d" tone="good">Eligible</Chip>, <button key="v" type="button" className={small} onClick={() => setVf(x)}>View details</button>])} />
        <Modal open={!!vf} title={vf?.family ?? ""} onClose={() => setVf(null)}>{vf && <><dl>{vf.children.map((k) => <Row key={k.id} k={k.name} v={k.class_label} />)}</dl><Foot close={() => setVf(null)} /></>}</Modal>
      </div>
    );
  }
  const rows = (fam.data?.guardians ?? []).filter((x) => has(x, search));
  return (
    <div data-report>{err}
      <ListPanel title="Guardians" noun="students" search={search} onSearch={setSearch} exportName="guardians" head={["Student name", "Guardian", "Relation", "Can pick up"]} exportRows={rows.map((x) => [x.student, x.guardian, x.relation, x.can_pick_up ? "Approved" : "Not approved"])}
        tableHead={["Student name", "Guardian", "Relation", "Can pick up", ""]} empty={fam.loading ? "Loading…" : "No guardians apart from parents."}
        rows={rows.map((x) => [<span key="n" className="font-semibold text-[#026f9b]">{x.student}</span>, x.guardian, x.relation, <Chip key="p" tone={x.can_pick_up ? "good" : "mute"}>{x.can_pick_up ? "Approved" : "Not approved"}</Chip>, <button key="v" type="button" className={small} onClick={() => setVg(x)}>View details</button>])} />
      <Modal open={!!vg} title={vg?.guardian ?? ""} onClose={() => setVg(null)}>{vg && <><dl><Row k="Student name" v={vg.student} /><Row k="Relation" v={vg.relation} /><Row k="Can pick up" v={vg.can_pick_up ? "Approved" : "Not approved"} /></dl><Foot close={() => setVg(null)} /></>}</Modal>
    </div>
  );
}

// ═════════════ access ═════════════
export type AccessTab = "create-login" | "reset-password" | "activate-deactivate";
export function ParentAccessPages({ tab }: { tab: AccessTab }) {
  const { data, error, loading, reload } = useParents();
  const act = useAction(reload);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useFlash("");
  const all = data?.items ?? [];
  const base = tab === "create-login" ? all.filter((p) => p.login === "Not installed") : all;
  const rows = base.filter((p) => has({ n: p.name, s: p.students.map((k) => k.name), m: p.mobile }, search));
  const go = async (p: Parent, action: string, ok: string) => { setMsg(""); let made = ""; if (await act.run(async () => { const r = await schoolFetch<{ credential?: { login_id: string; temporary_password: string } }>(`${PM}/${p.id}/login`, json("PUT", { action })); if (r.credential) made = ` Sign in with ${r.credential.login_id} and the temporary password ${r.credential.temporary_password} (shown once; it is changed at first sign-in).`; })) setMsg(ok + made); };
  const title = { "create-login": "Create Login", "reset-password": "Reset Password", "activate-deactivate": "Activate / Deactivate" }[tab];
  return (
    <div data-report>
      <ErrorBanner message={error || act.error} />
      {msg && <Toast>{msg}</Toast>}
      <ListPanel title={title} noun="parents" search={search} onSearch={setSearch} exportName={tab} head={["Parent", "Student name", "Mobile", "Login"]} exportRows={rows.map((p) => [p.name, p.students.map((k) => k.name).join("; "), p.mobile, loginLabel(p)])}
        tableHead={["Parent", "Student name", "Mobile", "Login", ""]} empty={loading ? "Loading…" : tab === "create-login" ? "Every parent already has a login." : "No parents yet."}
        rows={rows.map((p) => [<b key="n" className="font-semibold text-slate-900">{p.name}</b>, kidLinks(p.students.slice(0, 1)), p.mobile || "—", <Chip key="l" tone={tone(p.login)}>{p.login === "Not installed" && tab !== "create-login" ? "Not installed" : p.login}</Chip>,
          tab === "create-login" ? <button key="a" type="button" className={primaryCls} disabled={act.busy} onClick={() => void go(p, "create", `Login created for ${p.name}.`)}>Create login</button>
            : tab === "reset-password" ? <button key="a" type="button" className={small} disabled={act.busy || p.login === "Not installed"} onClick={() => void go(p, "reset", `New one-time password requested for ${p.name}. It goes out when SMS is connected.`)}>Send OTP</button>
              : p.login === "Active" ? <button key="a" type="button" className={quietCls} disabled={act.busy} onClick={() => void go(p, "deactivate", `${p.name} deactivated.`)}>Deactivate</button>
                : <button key="a" type="button" className={primaryCls} disabled={act.busy} onClick={() => void go(p, p.login === "Inactive" ? "activate" : "create", `${p.name} activated.`)}>Activate</button>])} />
    </div>
  );
}

// ═════════════ communication ═════════════
interface Msg { id: string; code: string; subject: string; body: string; sent_on: string; status: string; parent: string; student: string }
export type CommTab = "messages" | "notifications" | "meeting-history";
const KIND = { messages: "message", notifications: "notification", "meeting-history": "meeting" } as const;
const KIND_LABEL = { messages: "Messages", notifications: "Notifications", "meeting-history": "Meeting history" } as const;
const NEXT: Record<string, [string, string][]> = { Delivered: [["Mark read", "Read"]], Read: [["Mark replied", "Replied"]], Scheduled: [["Mark held", "Held"], ["Cancel", "Cancelled"]] };
export function ParentCommunicationPages({ tab }: { tab: CommTab }) {
  const kind = KIND[tab];
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Msg[]; statuses: string[] }>(`${PM}/messages/${kind}`), [kind]);
  const parents = useParents();
  const act = useAction(reload);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<Msg | null>(null);
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ guardian_id: "", student_id: "", subject: "", body: "", sent_on: todayIso() });
  const all = data?.items ?? [];
  const rows = all.filter((m) => has(m, search));
  const n = (s: string) => all.filter((m) => m.status === s).length;
  const ps = parents.data?.items ?? [];
  const gid = f.guardian_id || ps[0]?.id || "";
  const chosen = ps.find((p) => p.id === gid);
  const tiles = [{ label: "Parent messages", value: all.length, sub: "All records" }, ...(data?.statuses ?? []).filter((s) => all.some((m) => m.status === s) || s === "Read" || s === "Delivered").map((s) => ({ label: s, value: n(s), sub: pct(n(s), all.length) }))].slice(0, 4);
  const set = async (m: Msg, status: string) => { if (await act.run(() => schoolFetch(`${PM}/messages/${m.id}`, json("PATCH", { status })))) setView(null); };
  const save = async (e: FormEvent) => { e.preventDefault(); if (await act.run(() => schoolFetch(`${PM}/messages`, json("POST", { kind, guardian_id: gid, student_id: f.student_id || chosen?.students[0]?.id || "", subject: f.subject, body: f.body, sent_on: f.sent_on })))) { setAdding(false); setF({ guardian_id: "", student_id: "", subject: "", body: "", sent_on: todayIso() }); } };
  return (
    <div className="space-y-5" data-report>
      <ErrorBanner message={error || parents.error || act.error} />
      <Tiles items={tiles} />
      <ListPanel title="Parent messages" noun="messages" search={search} onSearch={setSearch} exportName={tab} head={["Ref.", "Parent", "Student name", "Type", "Subject", "Date", "Status"]} exportRows={rows.map((m) => [m.code, m.parent, m.student, KIND_LABEL[tab], m.subject, day(m.sent_on), m.status])}
        extra={<button type="button" className={small} onClick={() => setAdding(true)}>+ New {kind === "meeting" ? "meeting" : kind}</button>}
        tableHead={["Ref.", "Parent", "Student name", "Type", "Subject", "Date", "Status", ""]} empty={loading ? "Loading…" : "Nothing here yet."}
        rows={rows.map((m) => [m.code, m.parent, <span key="s" className="font-semibold text-[#026f9b]">{m.student || "—"}</span>, KIND_LABEL[tab], m.subject, day(m.sent_on), <Chip key="t" tone={m.status === "Delivered" || m.status === "Read" || m.status === "Held" ? "good" : m.status === "Cancelled" ? "bad" : "mute"}>{m.status}</Chip>, <button key="v" type="button" className={small} onClick={() => setView(m)}>View details</button>])} />
      <Modal open={!!view} title={view ? `${view.code} · ${view.subject}` : ""} onClose={() => setView(null)}>{view && <>
        <dl><Row k="Parent" v={view.parent} /><Row k="Student name" v={view.student || "—"} /><Row k="Date" v={day(view.sent_on)} /><Row k="Status" v={view.status} />{view.body && <Row k="Message" v={view.body} />}</dl>
        <Foot close={() => setView(null)} left={<>{(NEXT[view.status] ?? []).filter(([, s]) => (data?.statuses ?? []).includes(s)).map(([label, s]) => <button key={s} type="button" className={s === "Cancelled" ? quietCls : primaryCls} disabled={act.busy} onClick={() => void set(view, s)}>{label}</button>)}</>} /></>}</Modal>
      <Modal open={adding} title={`New ${kind === "meeting" ? "meeting" : kind}`} onClose={() => setAdding(false)}>
        <form onSubmit={save} className="space-y-3">
          <Field label="Parent"><SearchSelect className={inputCls} required value={gid} onChange={(e) => setF({ ...f, guardian_id: e.target.value, student_id: "" })}>{ps.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</SearchSelect></Field>
          <Field label="Student name"><SearchSelect className={inputCls} value={f.student_id || chosen?.students[0]?.id || ""} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{(chosen?.students ?? []).map((k) => <option key={k.id} value={k.id}>{k.name} · {k.class_label}</option>)}</SearchSelect></Field>
          <Field label="Subject"><input className={inputCls} required minLength={2} maxLength={200} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
          <Field label="Date"><WheelDatePicker className={inputCls} required value={f.sent_on} onChange={(e) => setF({ ...f, sent_on: e.target.value })} /></Field>
          <Field label="Details"><textarea className={`${inputCls} min-h-20`} maxLength={2000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={btnGhost} onClick={() => setAdding(false)}>Cancel</button><button type="submit" className={btnPrimary} disabled={act.busy}>Save</button></div>
        </form>
      </Modal>
    </div>
  );
}
