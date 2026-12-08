"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { History, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, btnGhost, btnPrimary, inputCls, useLoad } from "@/components/admin/ui";
import { BUILT, MENU } from "./menu-config";
import { MENU as ACCOUNTS } from "../../accounts/a/menu-config";
import { MENU as ADMISSIONS } from "../../admissions/m/menu-config";
import { MENU as GATE } from "../../gate/p/menu-config";
import { MENU as HR } from "../../hr/h/menu-config";
import { MENU as LIBRARY } from "../../library/p/menu-config";
import { MENU as PRINCIPAL } from "../../principal/p/menu-config";
import { MENU as TEACHER } from "../../teacher/t/menu-config";
import { MENU as TRANSPORT } from "../../transport/p/menu-config";
import { OWN } from "@/components/admin/role-category";
import { okBox } from "./fee-pages";
import { useFlash } from "@/components/admin/toast";

const URL = "/school/settings2/role-categories";
interface Person { id: string; name: string; designation: string; portal: string; by_designation?: boolean }
interface Category { id: string; name: string; designations: string[]; view: string[]; edit: string[]; staff: string[]; people: Person[] }
interface Data { items: Category[]; designations: string[]; staff: Person[]; log: { at: string; by: string; text: string }[] }

type Menu = Record<string, { label: string; sections: { key: string; label: string }[] }>;
/** `own`: in a staff portal, a person's own pages and the portal's home open whatever is ticked. */
interface Portal { key: string; label: string; modules: { key: string; label: string; pages: { id: string; label: string; own: boolean; home: boolean }[] }[] }
const portal = (key: string, label: string, menu: Menu): Portal => ({ key, label, modules: Object.entries(menu).map(([m, mod]) => ({ key: m, label: mod.label, pages: mod.sections.map((s, i) => ({ id: `${key ? `${key}:` : ""}${m}/${s.key}`, label: s.label, own: !!key && OWN.has(s.key), home: !!key && m === "dashboard" && i === 0 })) })) });
/** Every staff portal and its pages. A School portal page is "module/section"; another portal's is "portal:module/section". */
const PORTALS: Portal[] = [
  portal("", "School portal", Object.fromEntries(Object.entries(MENU).filter(([k]) => BUILT.has(k)))),
  portal("gate", "Visitor & Security", GATE), portal("accounts", "Fee & Finance", ACCOUNTS), portal("library", "Library", LIBRARY), portal("hr", "HR", HR),
  portal("teacher", "Teacher", TEACHER), portal("transport", "Transport", TRANSPORT), portal("principal", "Principal", PRINCIPAL), portal("admissions", "Admissions", ADMISSIONS),
];
const LABEL = new Map(PORTALS.flatMap((p) => p.modules.flatMap((m) => m.pages.map((x) => [x.id, p.key ? `${p.label}: ${x.label}` : x.label] as const))));
const names = (ids: string[]) => (ids.length ? ids.map((i) => LABEL.get(i) ?? i).join(", ") : "—");
const portalOf = (id: string) => (id.includes(":") ? id.split(":")[0]! : "");
/** The portals these people sign in to: their login role decides it, so nobody has to choose. */
export const portalsOf = (people: { portal: string }[]) => PORTALS.filter((p) => people.some((x) => x.portal === p.key));
const tick = "h-4 w-4 accent-[#0294CE]";
const round = "grid h-8 w-8 place-items-center rounded-full text-white disabled:opacity-50";
const scroll = "max-h-[48vh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const Foot = ({ close, children }: { close: () => void; children?: React.ReactNode }) => <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={btnGhost} onClick={close}>Close</button>{children}</div>;

/** Tick pages to view and to change; changing a page includes viewing it. Only the portals of the chosen people show. */
function Permissions({ portals, view, edit, set }: { portals: Portal[]; view: string[]; edit: string[]; set: (view: string[], edit: string[]) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const change = (ids: string[], kind: "view" | "edit", on: boolean) => {
    const add = (list: string[]) => [...new Set([...list, ...ids])]; const drop = (list: string[]) => list.filter((x) => !ids.includes(x));
    if (kind === "view") set(on ? add(view) : drop(view), on ? edit : drop(edit));
    else set(on ? add(view) : view, on ? add(edit) : drop(edit));
  };
  const box = (ids: string[], kind: "view" | "edit", label: string) => { const list = kind === "view" ? view : edit; const n = ids.filter((i) => list.includes(i)).length; return <input type="checkbox" className={tick} aria-label={label} checked={n === ids.length} ref={(el) => { if (el) el.indeterminate = n > 0 && n < ids.length; }} onChange={(e) => change(ids, kind, e.target.checked)} />; };
  const always = <span className="col-span-2 text-center text-[11px] text-slate-500">Always open</span>;
  if (!portals.length) return <p className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-[13px] text-slate-500">Tick a designation or a staff member. The pages of the portal they sign in to appear here.</p>;
  return (
    <div className="rounded-xl border border-slate-200">
      <div className="grid grid-cols-[1fr_3.5rem_3.5rem] bg-[#f3f9fd] px-3 py-2 text-[11px] font-semibold uppercase text-slate-500"><span>Pages</span><span className="text-center">View</span><span className="text-center">Edit</span></div>
      <div className={scroll}>{portals.map((p) => (
        <div key={p.key}>
          <p className="border-t border-slate-200 bg-[#dceff9] px-3 py-1.5 text-[12px] font-bold text-[#026f9b]">{p.label}</p>
          {p.modules.map((m) => { const mk = `${p.key}:${m.key}`; const ids = m.pages.filter((x) => !x.own).map((x) => x.id); const shown = open === mk; return (
            <div key={mk} className="border-t border-slate-100">
              <div className="grid grid-cols-[1fr_3.5rem_3.5rem] items-center px-3 py-2">
                <button type="button" aria-expanded={shown} className="text-left text-[13px] font-semibold text-slate-900" onClick={() => setOpen(shown ? null : mk)}>{shown ? "▾" : "▸"} {m.label}</button>
                {ids.length ? <><span className="text-center">{box(ids, "view", `View all of ${m.label}`)}</span><span className="text-center">{box(ids, "edit", `Edit all of ${m.label}`)}</span></> : always}
              </div>
              {shown && m.pages.map((x) => <div key={x.id} className="grid grid-cols-[1fr_3.5rem_3.5rem] items-center bg-slate-50/60 py-1.5 pl-8 pr-3 text-[12.5px] text-slate-800"><span>{x.label}</span>{x.own ? always : <><span className="text-center">{x.home ? <input type="checkbox" className={tick} checked disabled readOnly aria-label={`${x.label} is always open`} title="The portal's home page is always open" /> : box([x.id], "view", `View ${x.label}`)}</span><span className="text-center">{box([x.id], "edit", `Edit ${x.label}`)}</span></>}</div>)}
            </div>); })}
        </div>
      ))}</div>
    </div>
  );
}

/** A searchable list of ticks. */
function Picker({ options, picked, set, placeholder, empty, tall = false }: { options: { id: string; label: string; sub?: string }[]; picked: string[]; set: (v: string[]) => void; placeholder: string; empty: string; tall?: boolean }) {
  const [q, setQ] = useState("");
  const shown = options.filter((o) => `${o.label} ${o.sub ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-2">
      {options.length > 6 && <input className={inputCls} placeholder={placeholder} aria-label={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />}
      <div className={`${tall ? "max-h-[38vh]" : "max-h-44"} overflow-y-auto rounded-xl border border-slate-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>{shown.map((o) => <label key={o.id} className="flex cursor-pointer items-center gap-3 border-t border-slate-100 px-3 py-1.5 text-[13px] first:border-t-0 hover:bg-slate-50"><input type="checkbox" className={tick} checked={picked.includes(o.id)} onChange={(e) => set(e.target.checked ? [...picked, o.id] : picked.filter((x) => x !== o.id))} /><span>{o.label}{o.sub && <span className="block text-[11px] text-slate-500">{o.sub}</span>}</span></label>)}{!shown.length && <p className="px-3 py-3 text-[12.5px] text-slate-400">{empty}</p>}</div>
    </div>
  );
}

export function RoleCategoryPage() {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<Data>(URL), []);
  const act = useAction(reload);
  const [msg, setMsg] = useFlash("");
  const [form, setForm] = useState<{ id: string | null; name: string; designations: string[]; staff: string[]; view: string[]; edit: string[] } | null>(null);
  const [people, setPeople] = useState<{ category: Category; mode: "add" | "remove" } | null>(null); const [picked, setPicked] = useState<string[]>([]);
  const [drop, setDrop] = useState<Category | null>(null); const [logs, setLogs] = useState(false);
  const run = async (fn: () => Promise<unknown>, done: string, close: () => void) => { setMsg(""); if (await act.run(fn)) { close(); setMsg(done); } };
  // the people the open form covers, and the portals they sign in to
  const covered = form ? (data?.staff ?? []).filter((s) => form.staff.includes(s.id) || form.designations.some((d) => d.toLowerCase() === s.designation.toLowerCase())) : [];
  const shown = portalsOf(covered);
  const save = (e: FormEvent) => { e.preventDefault(); const f = form!; const mine = (list: string[]) => list.filter((x) => shown.some((p) => p.key === portalOf(x))); const body = { name: f.name, designations: f.designations, staff: f.staff, view: mine(f.view), edit: mine(f.edit) }; void run(() => schoolFetch(f.id ? `${URL}/${f.id}` : URL, json(f.id ? "PUT" : "POST", body)), f.id ? "Category saved." : "Category created.", () => setForm(null)); };
  const move = (e: FormEvent) => { e.preventDefault(); const p = people!; void run(() => schoolFetch(`${URL}/${p.category.id}/staff`, json("POST", p.mode === "add" ? { add: picked } : { remove: picked })), p.mode === "add" ? "Staff added." : "Staff removed.", () => setPeople(null)); };
  const open = (category: Category, mode: "add" | "remove") => { setPicked([]); setPeople({ category, mode }); };
  const th = "border border-[#014a67] px-4 py-3 text-left text-[13px] font-semibold"; const td = "border border-slate-200 px-4 py-3 align-top text-[13px] text-slate-800";
  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-3"><button type="button" className={btnPrimary} onClick={() => { act.run(async () => undefined); setForm({ id: null, name: "", designations: [], staff: [], view: [], edit: [] }); }}><Plus className="size-4" aria-hidden="true" /> Create category</button><button type="button" className={btnGhost} onClick={() => setLogs(true)}><History className="size-4" aria-hidden="true" /> Logs</button></div>
      {okBox(msg)}
      <ErrorBanner message={error || (form || people || drop ? "" : act.error)} />
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[900px] border-collapse">
          <thead className="bg-[#026f9b] text-white"><tr>{["Category name", "Designations", "View permission", "Edit permission", "Permitted staff", "Action"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>
            {(data?.items ?? []).map((c, i) => (
              <tr key={c.id}>
                <td className={`${td} whitespace-nowrap`}><span className="mr-3 text-[11px] text-slate-400">{String(i + 1).padStart(2, "0")}.</span>{c.name}</td>
                <td className={td}>{c.designations.join(", ") || "—"}</td>
                <td className={`${td} max-w-[18rem]`}>{names(c.view)}</td>
                <td className={`${td} max-w-[16rem]`}>{names(c.edit)}</td>
                <td className={td}><p>{c.people.map((p) => p.name).join(", ") || "—"}</p>{portalsOf(c.people).filter((p) => !c.view.some((x) => portalOf(x) === p.key)).map((p) => <p key={p.key} className="mt-1 max-w-[14rem] text-[11.5px] text-[#8a5a0b]">No {p.label} pages ticked, so nothing changes for them there. Edit the category to tick them.</p>)}<div className="mt-2 flex gap-2"><button type="button" className={`${round} bg-[#2e9e5b]`} aria-label={`Add staff to ${c.name}`} title="Add staff" onClick={() => open(c, "add")}><Plus className="size-4" /></button><button type="button" className={`${round} bg-[#e53a35]`} aria-label={`Remove staff from ${c.name}`} title="Remove staff" disabled={!c.staff.length} onClick={() => open(c, "remove")}><Minus className="size-4" /></button></div></td>
                <td className={td}><div className="flex gap-3"><button type="button" aria-label={`Edit ${c.name}`} title="Edit" className="text-[#026f9b]" onClick={() => setForm({ id: c.id, name: c.name, designations: c.designations, staff: c.staff, view: c.view, edit: c.edit })}><Pencil className="size-4" /></button><button type="button" aria-label={`Delete ${c.name}`} title="Delete" className="text-[#e53a35]" onClick={() => setDrop(c)}><Trash2 className="size-4" /></button></div></td>
              </tr>
            ))}
            {!data?.items.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">{loading ? "Loading…" : "No categories yet. Create one, choose what it can view and edit, then add staff."}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">A category narrows what a person can do; it never gives more than their login role allows. Each person&apos;s login role decides their portal, and only that portal&apos;s pages can be ticked. View sets which pages show there. Edit is checked module by module: without an edit tick in a module, they can&apos;t change it. Each portal&apos;s home page and a person&apos;s own leave, payslips, claims, help desk and calendar stay open. The School Admin is never narrowed.</p>

      <Modal wide open={!!form} title={form?.id ? "Edit category" : "Create category"} onClose={() => setForm(null)}>{form && data && <form onSubmit={save} className="space-y-3">
        <ErrorBanner message={act.error} />
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="space-y-3">
            <label className="block text-[12.5px] font-medium text-slate-900">Category name<input className={`${inputCls} mt-1`} required minLength={2} maxLength={60} placeholder="For example, Junior accountant" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <div><p className="mb-1 text-[12.5px] font-medium text-slate-900">Designations <span className="font-normal text-slate-500">(everyone with one is included)</span></p><Picker options={data.designations.map((d) => ({ id: d, label: d }))} picked={form.designations} set={(designations) => setForm({ ...form, designations })} placeholder="Search designations" empty="No designations yet. Add them under Designation." /></div>
            <div><p className="mb-1 text-[12.5px] font-medium text-slate-900">Staff <span className="font-normal text-slate-500">(added by name)</span></p><Picker options={data.staff.map((s) => ({ id: s.id, label: s.name, sub: s.designation }))} picked={form.staff} set={(staff) => setForm({ ...form, staff })} placeholder="Search staff" empty="No staff yet." /></div>
          </div>
          <Permissions portals={shown} view={form.view} edit={form.edit} set={(view, edit) => setForm({ ...form, view, edit })} />
        </div>
        <Foot close={() => setForm(null)}><button type="submit" className={btnPrimary} disabled={act.busy || !shown.length}>Save</button></Foot>
      </form>}</Modal>

      <Modal open={!!people} title={people ? `${people.mode === "add" ? "Add staff to" : "Remove staff from"} ${people.category.name}` : ""} onClose={() => setPeople(null)}>{people && data && <form onSubmit={move} className="space-y-3">
        <ErrorBanner message={act.error} />
        <Picker picked={picked} set={setPicked} placeholder="Search staff" empty={people.mode === "add" ? "Everyone is already in this category." : "Nobody was added by name."}
          options={data.staff.filter((s) => people.category.staff.includes(s.id) === (people.mode === "remove")).map((s) => ({ id: s.id, label: s.name, sub: s.designation }))} />
        {people.mode === "remove" && people.category.people.some((p) => p.by_designation) && <p className="text-[11.5px] text-slate-500">People included by their designation are removed by editing the category&apos;s designations.</p>}
        <Foot close={() => setPeople(null)}><button type="submit" className={btnPrimary} disabled={act.busy || !picked.length}>{people.mode === "add" ? "Add" : "Remove"}</button></Foot>
      </form>}</Modal>

      <Modal open={!!drop} title={drop ? `Delete ${drop.name}?` : ""} onClose={() => setDrop(null)}>{drop && <div className="space-y-3">
        <ErrorBanner message={act.error} />
        <p className="text-[13px] text-slate-700">{drop.people.length ? `${drop.people.length} staff member${drop.people.length === 1 ? "" : "s"} will go back to what their login role allows.` : "Nobody is in this category."}</p>
        <Foot close={() => setDrop(null)}><button type="button" className="rounded-xl bg-[#e53a35] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={act.busy} onClick={() => void run(() => schoolFetch(`${URL}/${drop.id}`, { method: "DELETE" }), "Category deleted.", () => setDrop(null))}>Delete</button></Foot>
      </div>}</Modal>

      <Modal open={logs} title="Logs" onClose={() => setLogs(false)}>
        <ul className={`${scroll} divide-y divide-slate-100`}>{(data?.log ?? []).map((l, i) => <li key={`${l.at}${i}`} className="py-2 text-[13px] text-slate-800">{l.text}<span className="block text-[11px] text-slate-500">{l.by} · {new Date(l.at).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span></li>)}{!data?.log.length && <li className="py-6 text-center text-sm text-slate-400">No changes yet.</li>}</ul>
        <Foot close={() => setLogs(false)} />
      </Modal>
    </div>
  );
}
