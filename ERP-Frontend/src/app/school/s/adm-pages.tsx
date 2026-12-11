"use client";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { Chip, Tiles } from "@/components/admin/dash-ui";
import { ErrorBanner, Modal, btnPrimary, inputCls } from "@/components/admin/ui";
import { Field, FormCard, ListPanel, has, mask, pct, todayIso, useRegister } from "./fo-pages";
import { Row, day, small } from "./dash-pages";
import { useGoTab } from "./tab-context";
import { SearchSelect } from "@/components/ui/search-select";
import { showAlert } from "@/components/admin/dialog";

const CLASSES = ["Nursery", "LKG", "UKG", ...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`)];
const SOURCES = ["Website", "Walk-in", "Social media", "Other"];
const primaryCls = "rounded-full bg-[#026f9b] px-3 py-1 text-xs font-semibold text-white hover:bg-[#014a67] disabled:opacity-50";

// ═════════════ Admission enquiry ═════════════
interface AEnquiry { id: string; code: string; child: string; class_sought: string; parent_name: string; mobile: string | null; source: string; counsellor: string | null; assigned_name: string | null; enquiry_date: string; status: "New" | "Follow-up" | "Converted" | "Closed" }
const aeTone = (s: AEnquiry["status"]): "warn" | "mute" | "good" => (s === "New" ? "warn" : s === "Converted" ? "good" : "mute");

export type AdmEnquiryTab = "new-enquiry" | "enquiry-list" | "enquiry-follow-up";
export function AdmissionEnquiryPages({ tab }: { tab: AdmEnquiryTab }) {
  return tab === "new-enquiry" ? <NewAdmEnquiry /> : <AdmEnquiryList followOnly={tab === "enquiry-follow-up"} />;
}

function NewAdmEnquiry() {
  const go = useGoTab();
  const blank = { child: "", class_sought: CLASSES[0], parent_name: "", mobile: "", source: "Website", enquiry_date: todayIso() };
  const [f, setF] = useState(blank);
  const [otherSource, setOtherSource] = useState("");
  const act = useAction(() => undefined);
  const submit = async (e: FormEvent) => { e.preventDefault(); if (await act.run(() => schoolFetch("/school/front-office/adm-enquiries", json("POST", { ...f, source: f.source === "Other" ? otherSource.trim() : f.source })))) { setF(blank); setOtherSource(""); go("enquiry-list"); } };
  return (
    <FormCard title="New Enquiry" onSubmit={submit} onDiscard={() => setF(blank)} busy={act.busy} error={act.error}>
      <Field label="Child name"><input className={inputCls} required maxLength={150} value={f.child} onChange={(e) => setF({ ...f, child: e.target.value })} /></Field>
      <Field label="Class"><SearchSelect className={inputCls} value={f.class_sought} onChange={(e) => setF({ ...f, class_sought: e.target.value })}>{CLASSES.map((x) => <option key={x}>{x}</option>)}</SearchSelect></Field>
      <Field label="Parent"><input className={inputCls} required maxLength={150} value={f.parent_name} onChange={(e) => setF({ ...f, parent_name: e.target.value })} /></Field>
      <Field label="Mobile"><input className={inputCls} maxLength={30} inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></Field>
      <Field label="Source"><SearchSelect className={inputCls} value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>{SOURCES.map((x) => <option key={x}>{x}</option>)}</SearchSelect></Field>
      {f.source === "Other" && <Field label="Which source? *"><input className={inputCls} required minLength={2} maxLength={40} value={otherSource} onChange={(e) => setOtherSource(e.target.value)} /></Field>}
      <Field label="Date"><WheelDatePicker className={inputCls} value={f.enquiry_date} onChange={(e) => setF({ ...f, enquiry_date: e.target.value })} /></Field>
    </FormCard>
  );
}

function AdmEnquiryList({ followOnly }: { followOnly: boolean }) {
  const { rows: all, loading, error, reload } = useRegister<AEnquiry>("adm-enquiries");
  const act = useAction(reload);
  const go = useGoTab();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<AEnquiry | null>(null);
  const base = followOnly ? all.filter((r) => r.status === "Follow-up") : all;
  const rows = base.filter((r) => has(r, search));
  const n = (s: AEnquiry["status"]) => base.filter((r) => r.status === s).length;
  const canConvert = (r: AEnquiry) => r.status === "New" || r.status === "Follow-up";
  const convert = async (r: AEnquiry) => { if (await act.run(() => schoolFetch(`/school/front-office/adm-enquiries/${r.id}/convert`, json("POST", {})))) { setView(null); await showAlert(`${r.child} is now an application. Open Admission Application → Application List to see it.`); } };
  const set = async (r: AEnquiry, status: AEnquiry["status"]) => { if (await act.run(() => schoolFetch(`/school/front-office/adm-enquiries/${r.id}`, json("PATCH", { status })))) setView(null); };
  void go;
  return (
    <div className="space-y-5" data-report>
      <ErrorBanner message={error || act.error} />
      <Tiles items={followOnly ? [{ label: "Admission enquiries", value: base.length, sub: "All records" }, { label: "Follow-up", value: n("Follow-up"), sub: pct(n("Follow-up"), base.length) }]
        : [{ label: "Admission enquiries", value: base.length, sub: "All records" }, { label: "New", value: n("New"), sub: pct(n("New"), base.length) }, { label: "Follow-up", value: n("Follow-up"), sub: pct(n("Follow-up"), base.length) }, { label: "Converted", value: n("Converted"), sub: pct(n("Converted"), base.length) }]} />
      <ListPanel title="Admission enquiries" noun="enquiries" search={search} onSearch={setSearch} exportName="admission-enquiries" head={["Enquiry no.", "Child name", "Class", "Parent", "Mobile", "Source", "Date", "Status"]}
        exportRows={rows.map((r) => [r.code, r.child, r.class_sought, r.parent_name, r.mobile, r.source, day(r.enquiry_date), r.status])}
        tableHead={["Enquiry no.", "Child name", "Class", "Parent", "Mobile", "Source", "Date", "Status", ""]} empty={loading ? "Loading…" : "No admission enquiries yet."}
        rows={rows.map((r) => [r.code, <b key="c" className="font-semibold text-[#026f9b]">{r.child}</b>, r.class_sought, r.parent_name, mask(r.mobile), r.source, day(r.enquiry_date), <Chip key="s" tone={aeTone(r.status)}>{r.status}</Chip>,
          <span key="a" className="flex gap-1.5">{canConvert(r) && <button type="button" className={primaryCls} disabled={act.busy} onClick={() => void convert(r)}>Convert to application</button>}<button type="button" className={small} onClick={() => setView(r)}>View details</button></span>])} />
      <Modal open={!!view} title={view ? `${view.code} · ${view.child}` : ""} onClose={() => setView(null)}>{view && <>
        <dl><Row k="Class" v={view.class_sought} /><Row k="Parent" v={view.parent_name} /><Row k="Mobile" v={view.mobile ?? "—"} /><Row k="Source" v={view.source} /><Row k="Date" v={day(view.enquiry_date)} /><Row k="Status" v={view.status} /></dl>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3"><span className="flex gap-1.5">{view.status === "New" && <button type="button" className={small} disabled={act.busy} onClick={() => void set(view, "Follow-up")}>Mark follow-up</button>}{canConvert(view) && <button type="button" className={small} disabled={act.busy} onClick={() => void set(view, "Closed")}>Close</button>}</span><button type="button" className={`${btnPrimary} !px-4 !py-1.5 text-[13px]`} onClick={() => setView(null)}>Close</button></div></>}</Modal>
    </div>
  );
}

// ═════════════ Admission application ═════════════
interface Application { id: string; code: string; child: string; class_sought: string; parent_name: string; mobile: string | null; source: string; details: Record<string, string>; applied_on: string; status: "Under review" | "Approved" | "Allocated" | "Returned" | "Rejected" | "Waitlisted" }

export type ApplicationTab = "new-application" | "online-applications" | "application-list";
export function ApplicationPages({ tab }: { tab: ApplicationTab }) {
  return tab === "new-application" ? <NewApplication /> : <ApplicationList online={tab === "online-applications"} />;
}

const blankApp = {
  child: "",
  dob: "",
  gender: "Female",
  mobile: "",
  email: "",
  class_sought: "Class 1",
  batch: "",
  applied_on: todayIso(),
  parent_name: "",
  relation: "Father",
  emergency_contact: "",
  source: "Walk-in",
  source_other: "",
  previous_school: "",
  previous_class: "",
  previous_board: "",
  tc_number: "",
};

export function NewApplication() {
  const go = useGoTab();
  const [f, setF] = useState(blankApp);
  const act = useAction(() => undefined);
  const set = (k: keyof typeof blankApp, v: string) => setF({ ...f, [k]: v });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const { child, class_sought, parent_name, mobile, source, applied_on, dob, gender, email, batch, relation, emergency_contact, previous_school, previous_class, previous_board, tc_number } = f;
    const payload = {
      child,
      class_sought,
      parent_name,
      mobile,
      source: source === "Other" ? f.source_other.trim() : source,
      applied_on: applied_on || undefined,
      details: {
        dob,
        gender,
        email,
        batch,
        relation,
        emergency_contact,
        previous_school,
        previous_class,
        previous_board,
        tc_number,
      },
    };
    if (await act.run(() => schoolFetch("/school/front-office/adm-applications", json("POST", payload)))) {
      setF(blankApp);
      go("application-list");
    }
  };

  return (
    <FormCard
      title="Quick-Entry Admission Form"
      onSubmit={submit}
      onDiscard={() => setF(blankApp)}
      busy={act.busy}
      error={act.error}
    >
      <Field label="Full Name">
        <input className={inputCls} required maxLength={150} placeholder="Student's full name" value={f.child} onChange={(e) => set("child", e.target.value)} />
      </Field>
      <Field label="Date of Birth">
        <WheelDatePicker className={inputCls} required value={f.dob} onChange={(e) => set("dob", e.target.value)} />
      </Field>
      <Field label="Gender">
        <select className={inputCls} value={f.gender} onChange={(e) => set("gender", e.target.value)}>
          <option value="Female">Female</option>
          <option value="Male">Male</option>
          <option value="Other">Other</option>
        </select>
      </Field>
      <Field label="Phone">
        <input className={inputCls} required maxLength={30} inputMode="tel" placeholder="Primary mobile number" value={f.mobile} onChange={(e) => set("mobile", e.target.value)} />
      </Field>
      <Field label="Email">
        <input type="email" className={inputCls} maxLength={200} placeholder="Email address (optional)" value={f.email} onChange={(e) => set("email", e.target.value)} />
      </Field>
      <Field label="Class / Course">
        <SearchSelect className={inputCls} value={f.class_sought} onChange={(e) => set("class_sought", e.target.value)}>
          {CLASSES.map((x) => <option key={x} value={x}>{x}</option>)}
        </SearchSelect>
      </Field>
      <Field label="Batch / Academic Year">
        <input className={inputCls} maxLength={60} placeholder="e.g. 2026-27 / Morning" value={f.batch} onChange={(e) => set("batch", e.target.value)} />
      </Field>
      <Field label="Admission Date">
        <WheelDatePicker className={inputCls} required value={f.applied_on} onChange={(e) => set("applied_on", e.target.value)} />
      </Field>
      <Field label="Guardian Name">
        <input className={inputCls} required maxLength={150} placeholder="Parent or guardian name" value={f.parent_name} onChange={(e) => set("parent_name", e.target.value)} />
      </Field>
      <Field label="Relation">
        <select className={inputCls} value={f.relation} onChange={(e) => set("relation", e.target.value)}>
          <option value="Father">Father</option>
          <option value="Mother">Mother</option>
          <option value="Guardian">Guardian</option>
        </select>
      </Field>
      <Field label="Emergency Contact">
        <input className={inputCls} required maxLength={30} inputMode="tel" placeholder="Emergency phone number" value={f.emergency_contact} onChange={(e) => set("emergency_contact", e.target.value)} />
      </Field>
      <Field label="Source">
        <SearchSelect className={inputCls} value={f.source} onChange={(e) => set("source", e.target.value)}>
          {[...SOURCES.slice(0, -1), "Online", "Other"].map((x) => <option key={x} value={x}>{x}</option>)}
        </SearchSelect>
      </Field>
      {f.source === "Other" && (
        <Field label="Which source? *">
          <input className={inputCls} required minLength={2} maxLength={40} value={f.source_other} onChange={(e) => set("source_other", e.target.value)} />
        </Field>
      )}
      <Field label="Previous School">
        <input className={inputCls} maxLength={150} placeholder="Leave empty if this is the first school" value={f.previous_school} onChange={(e) => set("previous_school", e.target.value)} />
      </Field>
      <Field label="Last Class Studied">
        <input className={inputCls} maxLength={40} value={f.previous_class} onChange={(e) => set("previous_class", e.target.value)} />
      </Field>
      <Field label="Previous Board">
        <input className={inputCls} maxLength={40} placeholder="CBSE, ICSE, State…" value={f.previous_board} onChange={(e) => set("previous_board", e.target.value)} />
      </Field>
      <Field label="Transfer Certificate No.">
        <input className={inputCls} maxLength={40} value={f.tc_number} onChange={(e) => set("tc_number", e.target.value)} />
      </Field>
    </FormCard>
  );
}

const apTone = (s: Application["status"]): "good" | "mute" | "warn" | "bad" => (s === "Allocated" || s === "Approved" ? "good" : s === "Under review" ? "warn" : s === "Rejected" ? "bad" : "mute");

export function ApplicationList({ online }: { online: boolean }) {
  const { rows: all, loading, error, reload } = useRegister<Application>("adm-applications", { source: online ? "Online" : undefined });
  const act = useAction(reload);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<Application | null>(null);
  const rows = all.filter((r) => has(r, search));
  const n = (s: Application["status"]) => all.filter((r) => r.status === s).length;
  const set = async (a: Application, status: Application["status"]) => { if (await act.run(() => schoolFetch(`/school/front-office/adm-applications/${a.id}`, json("PATCH", { status })))) setView(null); };
  return (
    <div className="space-y-5" data-report>
      <ErrorBanner message={error || act.error} />
      <Tiles items={online ? [{ label: "Applications", value: all.length, sub: "All records" }] : [{ label: "Applications", value: all.length, sub: "All records" }, { label: "Allocated", value: n("Allocated"), sub: pct(n("Allocated"), all.length) }, { label: "Under review", value: n("Under review"), sub: pct(n("Under review"), all.length) }, { label: "Approved", value: n("Approved"), sub: pct(n("Approved"), all.length) }]} />
      <ListPanel title="Applications" noun="applications" search={search} onSearch={setSearch} exportName={online ? "online-applications" : "applications"} head={["Application no.", "Child name", "Class", "Parent", "Mobile", "Source", "Applied on", "Status"]}
        exportRows={rows.map((r) => [r.code, r.child, r.class_sought, r.parent_name, r.mobile, r.source, day(r.applied_on), r.status])}
        tableHead={["Application no.", "Child name", "Class", "Parent", "Mobile", "Source", "Applied on", "Status", ""]} empty={loading ? "Loading…" : "Nothing in this list yet."}
        rows={rows.map((r) => [r.code, r.child, r.class_sought, r.parent_name, mask(r.mobile), r.source, day(r.applied_on), <Chip key="s" tone={apTone(r.status)}>{r.status}</Chip>, <button key="v" type="button" className={small} onClick={() => setView(r)}>View details</button>])} />
      <Modal open={!!view} title={view ? `${view.code} · ${view.child}` : ""} onClose={() => setView(null)}>{view && <>
        <dl><Row k="Class" v={view.class_sought} /><Row k="Parent" v={view.parent_name} /><Row k="Mobile" v={view.mobile ?? "—"} /><Row k="Source" v={view.source} /><Row k="Applied on" v={day(view.applied_on)} />
          {Object.entries(view.details ?? {}).filter(([, v]) => v).map(([k, v]) => <Row key={k} k={k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())} v={String(v)} />)}<Row k="Status" v={view.status} /></dl>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="flex gap-1.5">{view.status === "Under review" && <><button type="button" className={small} disabled={act.busy} onClick={() => void set(view, "Returned")}>Return</button><span className="self-center text-[12px] text-slate-500">The Principal approves admissions.</span></>}{view.status === "Approved" && <button type="button" className={small} disabled={act.busy} onClick={() => void set(view, "Allocated")}>Mark allocated</button>}</span>
          <button type="button" className={`${btnPrimary} !px-4 !py-1.5 text-[13px]`} onClick={() => setView(null)}>Close</button>
        </div></>}</Modal>
    </div>
  );
}
