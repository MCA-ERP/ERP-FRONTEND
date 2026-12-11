"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { adminFetch, json } from "@/lib/admin-api";
import { Panel, SimpleTable, useAction } from "@/components/admin/dash";
import { Badge, ErrorBanner, Field, Modal, btnGhost, btnPrimary, inputCls, useLoad } from "@/components/admin/ui";
import { Toggle } from "@/components/admin/toggle";
import { SearchSelect } from "@/components/ui/search-select";
import { askConfirm } from "@/components/admin/dialog";

interface Entity { id: string; name: string; kind: string }
interface Linked { institution_id: string; institution_name: string; kind: "School" | "College"; legal_entity_id: string | null; name: string; branch: string; code: string; status: string; left_out: string | null }
interface Member { profile_id: string; title: string; role: string; name: string; email: string; status: string }
interface Policy { id: string; title: string; note: string; issued_on: string }
interface Group {
  id: string; name: string; status: "Active" | "Inactive";
  fee_cap_pct: number | null; late_grace: number | null; late_per_day: number | null; late_max: number | null; sibling_pct: number | null; staff_pct: number | null; instalment_dates: string[] | null;
  entities: Entity[]; schools: Linked[]; members: Member[]; policies: Policy[];
}
interface Data { roles: { key: string; label: string; modules: string }[]; items: Group[]; free_schools: { id: string; name: string; branch: string; code: string; type: string }[] }

const small = `${btnGhost} !px-2.5 !py-1 text-xs`;
const Form = ({ onSubmit, busy, label, children }: { onSubmit: () => void; busy: boolean; label: string; children: ReactNode }) => (
  <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(); }} className="space-y-4">{children}<div className="flex justify-end"><button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : label}</button></div></form>
);
const Text = ({ label, value, onChange, type = "text", hint }: { label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string }) => (
  <Field label={label} hint={hint}><input className={inputCls} type={type} value={value} onChange={(e) => onChange(e.target.value)} /></Field>
);

type Open = null | "group" | "entity" | "school" | "member" | "policy";

/** Education groups: link separate schools, make the management logins, and set the rules the group pushes. */
export function EducationGroups() {
  const { data, error, loading, reload } = useLoad(() => adminFetch<Data>("/edu-groups"), []);
  const act = useAction(reload);
  const [chosen, setChosen] = useState("");
  const [open, setOpen] = useState<Open>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [login, setLogin] = useState<{ email: string; temporary_password: string } | null>(null);
  const g = data?.items.find((x) => x.id === chosen) ?? data?.items[0];
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const show = (o: Open, start: Record<string, string> = {}) => { setF(start); setOpen(o); };
  const send = async (path: string, method: string, body?: unknown) => {
    const ok = await act.run(() => adminFetch(path, body === undefined ? { method } : json(method, body)));
    if (ok) setOpen(null);
    return ok;
  };
  const addMember = async () => {
    if (!g) return;
    await act.run(async () => {
      const r = await adminFetch<{ email: string; temporary_password: string }>(`/edu-groups/${g.id}/members`, json("POST", { first_name: f.first ?? "", last_name: f.last ?? "", email: f.email ?? "", title: f.title ?? "", role_key: f.role, legal_entity_id: f.entity || null }));
      setLogin(r); setOpen(null);
    });
  };
  const school = data?.free_schools.find((s) => s.id === f.school);

  return (
    <>
      <ErrorBanner message={error || act.error} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {!!data?.items.length && (
          <SearchSelect className={`${inputCls} max-w-sm`} aria-label="Education group" value={g?.id ?? ""} onChange={(e) => setChosen(e.target.value)}>
            {data.items.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </SearchSelect>
        )}
        {g && <span className="flex items-center gap-2 text-sm text-slate-700"><Toggle label="Group is active" checked={g.status === "Active"} onChange={(v) => void send(`/edu-groups/${g.id}`, "PATCH", { status: v ? "Active" : "Inactive" })} />{g.status}</span>}
        <button type="button" className={`${btnPrimary} ml-auto`} onClick={() => show("group")}>+ Add group</button>
      </div>
      {!g ? <p className="py-10 text-center text-sm text-slate-400">{loading ? "Loading…" : "No education group yet. Add one, then add its schools and management logins."}</p> : (
        <div className="space-y-5">
          <Panel title="Legal entities" sub={`${g.entities.length}`} right={<button type="button" className={small} onClick={() => show("entity", { kind: "Trust" })}>+ Add entity</button>}>
            <SimpleTable head={[{ h: "Name" }, { h: "Type" }, { h: "" }]} empty="No legal entity yet." rows={g.entities.map((e) => [e.name, e.kind, <button key="r" type="button" className={small} onClick={async () => await askConfirm(`Remove ${e.name}?`) && void send(`/edu-groups/${g.id}/entities/${e.id}`, "DELETE")}>Remove</button>])} />
          </Panel>
          <Panel title="Schools" sub={`${g.schools.length}`} right={<button type="button" className={small} onClick={() => show("school", { kind: "School" })}>+ Add school</button>}>
            <SimpleTable head={[{ h: "School" }, { h: "Institution" }, { h: "Type" }, { h: "Legal entity" }, { h: "In the portal" }, { h: "" }]} empty="No school in this group yet."
              rows={g.schools.map((s) => [
                <span key="n">{[s.name, s.branch].filter(Boolean).join(" · ")}<span className="block text-xs text-slate-400">{s.code} · {s.status}</span></span>, s.institution_name, s.kind, g.entities.find((e) => e.id === s.legal_entity_id)?.name ?? "—",
                s.left_out ? <span key="p"><Badge tone="red">Left out</Badge><span className="block max-w-[15rem] whitespace-normal text-xs text-slate-500">{s.left_out}</span></span> : <Badge key="p" tone="green">Counted</Badge>,
                <span key="a" className="flex justify-end gap-2"><button type="button" className={small} onClick={() => show("school", { school: s.institution_id, institution: s.institution_name, kind: s.kind, entity: s.legal_entity_id ?? "", editing: [s.name, s.branch].filter(Boolean).join(" · ") })}>Edit</button><button type="button" className={small} onClick={async () => await askConfirm(`Remove ${s.name} from the group? The management stops seeing it at once.`) && void send(`/edu-groups/${g.id}/schools/${s.institution_id}`, "DELETE")}>Remove</button></span>,
              ])} />
          </Panel>
          <Panel title="Management logins" sub={`${g.members.length}`} right={<button type="button" className={small} onClick={() => show("member", { title: "Chairman", role: "chairman" })}>+ Add login</button>}>
            <SimpleTable head={[{ h: "Name" }, { h: "Title" }, { h: "Role" }, { h: "Email" }, { h: "Login" }, { h: "" }]} empty="No management login yet."
              rows={g.members.map((m) => [m.name, m.title, m.role, m.email, m.status === "active" ? "Active" : "Switched off", <button key="r" type="button" className={small} onClick={async () => await askConfirm(`Remove ${m.name}? Their login is switched off.`) && void send(`/edu-groups/${g.id}/members/${m.profile_id}`, "DELETE")}>Remove</button>])} />
          </Panel>
          <Panel title="Group policies" sub={`${g.policies.length}`} right={<button type="button" className={small} onClick={() => show("policy", { date: new Date().toLocaleDateString("en-CA") })}>+ Add policy</button>}>
            <SimpleTable head={[{ h: "Policy" }, { h: "Issued" }, { h: "" }]} empty="No policy yet."
              rows={g.policies.map((p) => [<span key="t" title={p.note}>{p.title}</span>, p.issued_on, <button key="r" type="button" className={small} onClick={async () => await askConfirm(`Remove the policy “${p.title}”?`) && void send(`/edu-groups/${g.id}/policies/${p.id}`, "DELETE")}>Remove</button>])} />
          </Panel>
          <FeeRules key={g.id} group={g} busy={act.busy} onSave={(body) => void send(`/edu-groups/${g.id}`, "PATCH", body)} />
        </div>
      )}

      <Modal open={open === "group"} title="Add education group" onClose={() => setOpen(null)}>
        <ErrorBanner message={act.error} />
        <Form busy={act.busy} label="Add group" onSubmit={() => void send("/edu-groups", "POST", { name: f.name ?? "" })}><Text label="Group name" value={f.name ?? ""} onChange={set("name")} /></Form>
      </Modal>
      <Modal open={open === "entity"} title="Add legal entity" onClose={() => setOpen(null)}>
        <ErrorBanner message={act.error} />
        <Form busy={act.busy} label="Add entity" onSubmit={() => g && void send(`/edu-groups/${g.id}/entities`, "POST", { name: f.name ?? "", kind: f.kind })}>
          <Text label="Name" value={f.name ?? ""} onChange={set("name")} />
          <Field label="Type"><select className={inputCls} value={f.kind} onChange={(e) => set("kind")(e.target.value)}>{["Trust", "Society", "Company"].map((k) => <option key={k}>{k}</option>)}</select></Field>
        </Form>
      </Modal>
      <Modal open={open === "school"} title={f.editing ? `Edit ${f.editing}` : "Add school"} onClose={() => setOpen(null)}>
        <ErrorBanner message={act.error} />
        <Form busy={act.busy} label="Save" onSubmit={() => g && void send(`/edu-groups/${g.id}/schools`, "POST", { institution_id: f.school ?? "", institution_name: f.institution ?? "", kind: f.kind, legal_entity_id: f.entity || null })}>
          {!f.editing && (
            <Field label="School" hint="Only schools that are in no group are listed.">
              <SearchSelect className={inputCls} aria-label="School" value={f.school ?? ""} onChange={(e) => { const s = data?.free_schools.find((x) => x.id === e.target.value); setF((p) => ({ ...p, school: e.target.value, institution: s?.name ?? "", kind: /college/i.test(s?.type ?? "") ? "College" : "School" })); }}>
                <option value="">Choose a school</option>
                {data?.free_schools.map((s) => <option key={s.id} value={s.id}>{[s.name, s.branch, s.code].filter(Boolean).join(" · ")}</option>)}
              </SearchSelect>
            </Field>
          )}
          <Text label="Institution name" value={f.institution ?? school?.name ?? ""} onChange={set("institution")} hint="Branches with the same institution name show as one institution." />
          <Field label="Type"><select className={inputCls} value={f.kind} onChange={(e) => set("kind")(e.target.value)}><option>School</option><option>College</option></select></Field>
          <Field label="Legal entity"><select className={inputCls} value={f.entity ?? ""} onChange={(e) => set("entity")(e.target.value)}><option value="">None</option>{g?.entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        </Form>
      </Modal>
      <Modal open={open === "member"} title="Add management login" onClose={() => setOpen(null)}>
        <ErrorBanner message={act.error} />
        <Form busy={act.busy} label="Create login" onSubmit={() => void addMember()}>
          <Text label="First name" value={f.first ?? ""} onChange={set("first")} />
          <Text label="Last name" value={f.last ?? ""} onChange={set("last")} />
          <Text label="Email" type="email" value={f.email ?? ""} onChange={set("email")} hint="A new email: a school login cannot be reused." />
          <Field label="Role" hint={data?.roles.find((r) => r.key === f.role)?.modules}><select className={inputCls} value={f.role ?? "chairman"} onChange={(e) => setF((p) => ({ ...p, role: e.target.value, title: data?.roles.find((r) => r.key === e.target.value)?.label ?? p.title }))}>{data?.roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</select></Field>
          <Text label="Title" value={f.title ?? ""} onChange={set("title")} />
          {f.role === "trustee" && <Field label="Legal entity"><select className={inputCls} required value={f.entity ?? ""} onChange={(e) => set("entity")(e.target.value)}><option value="">Choose</option>{g?.entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>}
        </Form>
      </Modal>
      <Modal open={open === "policy"} title="Add group policy" onClose={() => setOpen(null)}>
        <ErrorBanner message={act.error} />
        <Form busy={act.busy} label="Add policy" onSubmit={() => g && void send(`/edu-groups/${g.id}/policies`, "POST", { title: f.title ?? "", note: f.note ?? "", issued_on: f.date ?? "" })}>
          <Text label="Policy" value={f.title ?? ""} onChange={set("title")} />
          <Text label="Note" value={f.note ?? ""} onChange={set("note")} />
          <Text label="Issued on" type="date" value={f.date ?? ""} onChange={set("date")} />
        </Form>
      </Modal>
      <Modal open={!!login} title="Management login created" onClose={() => setLogin(null)}>
        {login && <div className="space-y-2 text-sm text-slate-800"><p>Share these once. The password must be changed at first sign-in.</p><p>Email: <b>{login.email}</b></p><p>Temporary password: <b className="select-all font-mono">{login.temporary_password}</b></p></div>}
      </Modal>
    </>
  );
}

const NUMBERS = [
  ["fee_cap_pct", "Annual fee increase cap (%)"], ["late_per_day", "Late fee a day (₹)"], ["late_grace", "Late fee starts after (days)"], ["late_max", "Late fee maximum (₹)"], ["sibling_pct", "Sibling discount (%)"], ["staff_pct", "Staff children discount (%)"],
] as const;

/** The fee rules the management can push. A box left empty means the group has no such rule. */
function FeeRules({ group, busy, onSave }: { group: Group; busy: boolean; onSave: (body: Record<string, unknown>) => void }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(NUMBERS.map(([k]) => [k, group[k]?.toString() ?? ""])));
  const [dates, setDates] = useState((group.instalment_dates ?? []).join(", "));
  const save = () => {
    const list = dates.split(",").map((d) => d.trim()).filter(Boolean);
    onSave({ ...Object.fromEntries(NUMBERS.map(([k]) => [k, v[k].trim() === "" ? null : Number(v[k])])), instalment_dates: list.length ? list : null });
  };
  return (
    <Panel title="Fee rules">
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {NUMBERS.map(([k, label]) => <Field key={k} label={label}><input className={inputCls} type="number" min={0} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}
        <Field label="Instalment due dates" hint="Like 10 Apr, 10 Jul, 10 Oct, 10 Jan"><input className={inputCls} value={dates} onChange={(e) => setDates(e.target.value)} /></Field>
        <div className="flex items-end justify-end sm:col-span-2 lg:col-span-2"><button type="submit" disabled={busy} className={btnPrimary}>Save fee rules</button></div>
      </form>
    </Panel>
  );
}
