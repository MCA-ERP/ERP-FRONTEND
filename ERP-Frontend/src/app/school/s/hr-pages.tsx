"use client";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSchool } from "../context";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner, Modal, inputCls, useLoad } from "@/components/admin/ui";
import { Field, ListPanel, has } from "./fo-pages";
import { Row, day, small } from "./dash-pages";
import { Foot, FormFoot, okBox } from "./fee-pages";
import { SearchSelect } from "@/components/ui/search-select";
import { useFlash } from "@/components/admin/toast";
import { askConfirm } from "@/components/admin/dialog";

interface S { first_name: string; last_name: string; id: string; emp_code: string; name: string; email: string; department: string; designation: string; role: string; role_name: string; type: "Teaching" | "Non-teaching"; mobile: string; joined_on: string | null; status: string; senior?: boolean }
export const STEPS = ["Create staff profile", "Assign department, designation and salary", "Record daily attendance", "Process staff leave", "Calculate salary and deductions", "HR verifies payroll", "Finance officer approves", "Generate payslips and payments"];

export function StaffDirectoryPages({ tab }: { tab: "all-staff" | "teaching-staff" | "non-teaching-staff" }) {
  const d = useLoad(() => schoolFetch<{ month: string; steps: boolean[]; items: S[] }>("/school/hr/directory"), []);
  const act = useAction(() => d.reload());
  const [search, setSearch] = useState(""); const [dept, setDept] = useState("");
  const lists = useLoad(() => schoolFetch<{ departments: string[]; designations: string[]; roles: string[] }>("/school/hr/registration"), []);
  const [view, setView] = useState<S | null>(null); const [edit, setEdit] = useState<{ id: string; first_name: string; last_name: string; department: string; designation: string; staff_type: string; mobile: string; joined_on: string; role: string; role_was: string } | null>(null);
  const [msg, setMsg] = useFlash("");
  const me = useSchool().user;
  const isHr = me.role === "HR"; const router = useRouter();
  const setState = async (s: S) => {
    const off = s.status === "Active";
    if (off && !await askConfirm(`Deactivate ${s.name}? They are signed out and cannot sign in until activated again.`)) return;
    setMsg("");
    if (await act.run(() => schoolFetch(`/school/hr/staff/${s.id}/state`, json("POST", { state: off ? "disable" : "enable" })))) setMsg(off ? `${s.name} is deactivated.` : `${s.name} is active again.`);
  };
  const x = d.data;
  const scope = (x?.items ?? []).filter((s) => (tab === "all-staff" ? true : tab === "teaching-staff" ? s.type === "Teaching" : s.type === "Non-teaching"));
  const depts = [...new Set(scope.map((s) => s.department).filter(Boolean))].sort();
  const rows = scope.filter((s) => (!dept || s.department === dept) && has(s, search));
  const title = { "all-staff": "All staff", "teaching-staff": "Teaching staff", "non-teaching-staff": "Non-teaching staff" }[tab];
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const done = await act.run(async () => {
      await schoolFetch(`/school/hr/staff/${edit.id}`, json("PATCH", { first_name: edit.first_name, last_name: edit.last_name, department: edit.department, designation: edit.designation, staff_type: edit.staff_type, mobile: edit.mobile, joined_on: edit.joined_on || null }));
      if (edit.role !== edit.role_was) await schoolFetch(`/school/hr/staff/${edit.id}/role`, json("PATCH", { role: edit.role }));
    });
    if (done) { setEdit(null); setMsg("Saved."); }
  };
  // only the roles this person may give, and never their own
  const canRole = !!edit && edit.id !== me.profileId && (lists.data?.roles ?? []).includes(edit.role_was);
  const open = (s: S) => setEdit({ id: s.id, first_name: s.first_name, last_name: s.last_name, department: s.department, designation: s.designation, staff_type: s.type, mobile: s.mobile, joined_on: s.joined_on ?? "", role: s.role_name, role_was: s.role_name });
  return (
    <div className="space-y-5" data-report><ErrorBanner message={d.error || act.error} />{okBox(msg)}
      <ListPanel title={title} noun="staff" search={search} onSearch={setSearch} exportName={tab} head={["Staff ID", "Name", "Department", "Designation", "Type", "Mobile", "Joined", "Status"]} exportRows={rows.map((s) => [s.emp_code, s.name, s.department, s.designation, s.type, s.mobile, day(s.joined_on), s.status])}
        filters={<SearchSelect aria-label="Department" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px]" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">All departments ({scope.length})</option>{depts.map((n) => <option key={n}>{n}</option>)}</SearchSelect>}
        tableHead={["Name", "Staff ID", "Department", "Designation", "Type", "Mobile", "Joined", "Status", ""]} empty={d.loading ? "Loading…" : "No staff yet."}
        rows={rows.map((s) => [<span key="n"><b className="font-semibold text-slate-900">{s.name}</b></span>, s.emp_code, s.department || "—", s.designation ? <span key="d" className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600">{s.designation}</span> : "—", s.type, s.mobile || "—", day(s.joined_on), <Chip key="s" tone={s.status === "Active" ? "good" : "warn"}>{s.status}</Chip>,
          <span key="b" className="flex gap-1.5">{isHr ? <><button type="button" className={small} onClick={() => router.push(`/hr/employees/employee-profile?staff=${s.id}`)}>Profile</button><button type="button" className={`${small} disabled:cursor-not-allowed disabled:opacity-40`} disabled={s.senior} title={s.senior ? "Only the School Admin can edit this record" : undefined} onClick={() => open(s)}>Edit</button></> : <button type="button" className={small} onClick={() => open(s)}>Edit</button>}<button type="button" className={small} onClick={() => setView(s)}>View details</button><button type="button" className={`${small} disabled:cursor-not-allowed disabled:opacity-40`} disabled={act.busy || s.id === me.profileId || (s.senior && me.role !== "InstitutionAdmin")} title={s.id === me.profileId ? "You cannot deactivate your own account" : s.senior && me.role !== "InstitutionAdmin" ? "Only the School Admin can change this account" : undefined} onClick={() => void setState(s)}>{s.status === "Active" ? "Deactivate" : "Activate"}</button></span>])} />
      <Modal open={!!view} title={view ? `${view.name} · ${view.emp_code}` : ""} onClose={() => setView(null)}>{view && <><dl><Row k="Department" v={view.department || "—"} /><Row k="Designation" v={view.designation || "—"} /><Row k="Login role" v={view.role} /><Row k="Type" v={view.type} /><Row k="Email" v={view.email} /><Row k="Mobile" v={view.mobile || "—"} /><Row k="Joined" v={day(view.joined_on)} /><Row k="Status" v={view.status} /></dl><Foot close={() => setView(null)} /></>}</Modal>
      <Modal open={!!edit} title="Staff profile" onClose={() => setEdit(null)}>{edit && <form onSubmit={save} className="space-y-3">
        <div className="grid grid-cols-2 gap-3"><Field label="First name"><input className={inputCls} required maxLength={100} value={edit.first_name} onChange={(e) => setEdit({ ...edit, first_name: e.target.value })} /></Field><Field label="Last name"><input className={inputCls} required maxLength={100} value={edit.last_name} onChange={(e) => setEdit({ ...edit, last_name: e.target.value })} /></Field></div>
        <div className="grid grid-cols-2 gap-3"><Field label="Department"><SearchSelect className={inputCls} value={edit.department} onChange={(e) => setEdit({ ...edit, department: e.target.value })}><option value="">Choose a department</option>{[...new Set([...(lists.data?.departments ?? []), edit.department].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}</SearchSelect></Field><Field label="Designation"><SearchSelect className={inputCls} value={edit.designation} onChange={(e) => setEdit({ ...edit, designation: e.target.value })}><option value="">Choose a designation</option>{[...new Set([...(lists.data?.designations ?? []), edit.designation].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}</SearchSelect></Field></div>
        <div className="grid grid-cols-3 gap-3"><Field label="Type"><select className={inputCls} value={edit.staff_type} onChange={(e) => setEdit({ ...edit, staff_type: e.target.value })}><option>Teaching</option><option>Non-teaching</option></select></Field><Field label="Mobile"><input className={inputCls} maxLength={30} value={edit.mobile} onChange={(e) => setEdit({ ...edit, mobile: e.target.value })} /></Field><Field label="Joined"><WheelDatePicker className={inputCls} value={edit.joined_on} onChange={(e) => setEdit({ ...edit, joined_on: e.target.value })} /></Field></div>
        <Field label="Login role"><SearchSelect className={inputCls} value={edit.role} disabled={!canRole} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>{[...new Set([edit.role_was, ...(canRole ? lists.data?.roles ?? [] : [])])].map((r) => <option key={r}>{r}</option>)}</SearchSelect></Field>
        <FormFoot close={() => setEdit(null)} busy={act.busy} /></form>}</Modal>
    </div>
  );
}

/** The HR and payroll workflow strip shown above every HR page. */
export function HrFlow() {
  const here = usePathname(); // the HR portal shows the workflow on its dashboard only
  return here.startsWith("/hr") ? null : <HrFlowStrip />;
}
function HrFlowStrip() {
  const d = useLoad(() => schoolFetch<{ month: string; steps: boolean[]; payroll?: string }>("/school/hr/flow"), []);
  const x = d.data; const done = x?.steps.filter(Boolean).length ?? 0; const next = x?.steps.findIndex((v) => !v) ?? 0;
  return (
    <div className="mb-5 rounded-2xl border border-slate-200 bg-white"><div className="flex items-baseline gap-3 border-b border-slate-100 px-5 py-3.5"><h2 className="text-base font-semibold text-slate-900">HR and payroll workflow</h2><span className="text-xs text-slate-500">{x?.month} · {done} of 8 done · payroll: {x?.payroll ?? "Draft"}</span></div>
      <div className="flex flex-wrap gap-2.5 p-4">{STEPS.map((t, i) => <div key={t} className={`flex min-w-[10rem] flex-1 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] ${i === next ? "border-[#026f9b] bg-white shadow-[0_0_0_1px_#026f9b]" : x?.steps[i] ? "border-[#bfe3d5] bg-[#eef8f3]" : "border-slate-200"}`}><span className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-semibold ${x?.steps[i] ? "bg-[#0b6b4f] text-white" : i === next ? "bg-[#026f9b] text-white" : "bg-[#dceff9] text-[#026f9b]"}`}>{x?.steps[i] ? "✓" : i + 1}</span><span>{t}{i === next && <span className="block text-[10px] text-slate-500">Next step</span>}</span></div>)}</div></div>
  );
}
