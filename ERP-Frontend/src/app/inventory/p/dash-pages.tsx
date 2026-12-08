"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head, whiteBtn } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { useStore } from "../context";
import { goTo } from "./menu-config";
import { Avatar, Buttons, Done, Field, Status, StepStrip, Table, Tile, Tiles, day, input, inr, name, note, num, pill, post, solid } from "./ui";
import { useFlash } from "@/components/admin/toast";

interface Dash {
  date: string; stock: { low: number; items: number }; orders: { count: number; value: number }; assets: { count: number; value: number }; maintenance: { due: number; repairs: number };
  low: { id: string; name: string; in_stock: number; reorder_at: number; status: string }[];
  services: { id: string; job: string; asset: string; due: string; status: string }[];
  repairs: { id: string; asset: string; location: string; details: string; status: string }[];
  by_category: { category: string; value: number }[];
}

// ═════════════ overview ═════════════
export function Overview() {
  const router = useRouter();
  const { data: x, error, loading } = useLoad(() => schoolFetch<Dash>("/inventory/dashboard"), []);
  const most = Math.max(1, ...(x?.by_category.map((c) => c.value) ?? []));
  return (
    <div data-report>
      <Head title="Overview" subtitle={x ? `Store and assets today · ${day(x.date)}.` : "Store and assets today."} />
      <StepStrip />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile tone="amber" label="Low or out of stock" value={num(x.stock.low)} sub={`Of ${num(x.stock.items)} items`} />
            <Tile label="Orders on the way" value={num(x.orders.count)} sub={inr(x.orders.value)} />
            <Tile label="Assets" value={num(x.assets.count)} sub={`Book value ${inr(x.assets.value)}`} />
            <Tile tone="amber" label="Maintenance due" value={num(x.maintenance.due)} sub={`${num(x.maintenance.repairs)} repair request${x.maintenance.repairs === 1 ? "" : "s"} open`} />
          </Tiles>
          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Low stock" sub="Reorder these" right={<button type="button" className={pill} onClick={() => router.push(goTo("stock", "items"))}>All stock</button>}>
              {x.low.length ? (
                <ul className="divide-y divide-slate-100">{x.low.map((i) => (
                  <li key={i.id} className="flex items-start gap-3 px-4 py-3">
                    <Avatar text="!" tone={i.status === "Out of stock" ? "red" : "amber"} />
                    <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-slate-900">{i.name}</span><span className="block text-[11.5px] text-slate-500">{num(i.in_stock)} left · reorder at {num(i.reorder_at)}</span></span>
                    <Status s={i.status} />
                  </li>
                ))}</ul>
              ) : <Empty text={x.stock.items ? "Every item is above its reorder level." : "No items yet. Add them under Stock."} />}
            </Panel>
            <Panel title="Maintenance and repairs" sub="Overdue and due soon" right={<button type="button" className={pill} onClick={() => router.push(goTo("maintenance"))}>Maintenance</button>}>
              {x.services.length || x.repairs.length ? (
                <ul className="divide-y divide-slate-100">
                  {x.services.map((s) => (
                    <li key={s.id} className="flex items-start gap-3 px-4 py-3">
                      <Avatar text="M" tone="amber" />
                      <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-slate-900">{s.job}</span><span className="block text-[11.5px] text-slate-500">Due {day(s.due)}</span></span>
                      <Status s={s.status} />
                    </li>
                  ))}
                  {x.repairs.map((r) => (
                    <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                      <Avatar text="R" tone={r.status === "In progress" ? "red" : "blue"} />
                      <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900"><b>{r.asset}</b>{r.location ? ` · ${r.location}` : ""}</span><span className="block text-[11.5px] text-slate-500">{r.details}</span></span>
                      <Status s={r.status} />
                    </li>
                  ))}
                </ul>
              ) : <Empty text="Nothing is due and no repairs are open." />}
            </Panel>
          </div>
          <Panel title="Assets by category" sub="Book value">
            {x.by_category.length ? (
              <ul className="space-y-2.5 px-4 py-4">{x.by_category.map((c) => (
                <li key={c.category} className="grid grid-cols-[7rem_1fr_6rem] items-center gap-2 text-[12px] text-slate-800">
                  <span className="truncate" title={c.category}>{c.category}</span>
                  <span className="h-1.5 overflow-hidden rounded-full border border-[#c0e4f3] bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${c.value ? Math.max(1, (c.value / most) * 100) : 0}%` }} /></span>
                  <span className="text-right tabular-nums">{inr(c.value)}</span>
                </li>
              ))}</ul>
            ) : <Empty text="No assets yet. Add them under Assets." />}
          </Panel>
        </div>
      )}
    </div>
  );
}

// ═════════════ notifications ═════════════
interface Note { key: string; tone: "bad" | "warn" | "info"; mark: string; title: string; note: string; when: string; href: string; read: boolean }
export function Notifications() {
  const { refreshBadges } = useStore();
  const router = useRouter();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Note[]; unread: number }>("/inventory/notifications"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const read = (keys?: string[]) => act.run(() => post("/inventory/notifications/read", keys ? { keys } : {}));
  return (
    <div>
      <Head title="Notifications" subtitle="Everything the portal has told you recently. Open one to go straight to it." action={<button type="button" className={whiteBtn} disabled={act.busy || !data?.unread} onClick={() => void read()}>Mark all as read</button>} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !data} />
      {data && (
        <Panel title="All notifications">
          {data.items.length ? (
            <ul className="divide-y divide-slate-100">{data.items.map((n) => (
              <li key={n.key}>
                <button type="button" onClick={() => { if (!n.read) void read([n.key]); router.push(n.href); }} className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 ${n.read ? "" : "bg-[#f8fbfd]"}`}>
                  <Avatar text={n.mark} tone={n.tone === "bad" ? "red" : n.tone === "warn" ? "amber" : "blue"} />
                  <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-slate-900">{n.title}</span><span className="block text-[11.5px] text-slate-500">{n.note}</span><span className="block text-[11.5px] text-slate-500">{n.when}</span></span>
                  {!n.read && <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0294CE]" aria-label="Unread" />}
                </button>
              </li>
            ))}</ul>
          ) : <Empty text="Nothing new. You are up to date." />}
        </Panel>
      )}
    </div>
  );
}

// ═════════════ settings (read only) ═════════════
interface Setting { key: string; setting: string; value: string; where: string }
export function Settings() {
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Setting[] }>("/inventory/settings"), []);
  const [ask, setAsk] = useState<Setting | null>(null);
  const [change, setChange] = useState("");
  const [done, setDone] = useFlash("");
  const act = useAction(() => undefined);
  const send = async (e: FormEvent) => {
    e.preventDefault(); if (!ask) return;
    let code = "";
    if (await act.run(async () => { code = (await post<{ code: string }>("/inventory/settings/request", { setting: ask.key, change })).code; })) { setAsk(null); setChange(""); setDone(`Request ${code} sent to the School Admin. Follow it under Help Desk › My Requests.`); }
  };
  return (
    <div data-report>
      <Head title="Settings" subtitle="How this portal is set up. These settings are managed by the School Admin." />
      <p className={note}>To change a setting, ask the School Admin. Each one is in their Settings menu, shown below.</p>
      <Done text={done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Settings" noun="settings" exportName="store-settings" empty="No settings." head={["Setting", "Current value", "Changed in (School Admin)", ""]}
        rows={data.items.map((s) => ({ key: s.key, find: `${s.setting} ${s.value} ${s.where}`, out: [s.setting, s.value, s.where], cells: [<b key="s" className="font-semibold text-slate-900">{s.setting}</b>, s.value, s.where, <button key="b" type="button" className={pill} onClick={() => { setDone(""); setChange(""); setAsk(s); }}>Request a change</button>] }))} />}
      <Modal open={!!ask} title={ask ? `Request a change · ${ask.setting}` : ""} onClose={() => setAsk(null)}>
        {ask && <form onSubmit={send} className="space-y-3">
          <ErrorBanner message={act.error} />
          <p className="text-[13px] text-slate-600">Now: <b className="text-slate-900">{ask.value}</b></p>
          <Field label="What should change, and why?"><textarea className={`${input} min-h-[5.5rem]`} required minLength={3} maxLength={1000} value={change} onChange={(e) => setChange(e.target.value)} /></Field>
          <Buttons><button type="button" className={pill} onClick={() => setAsk(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Send request</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ staff exit clearance ═════════════
interface Leaver { id: string; name: string; designation: string; last_day: string; check: string; owes: boolean; state: string }
export function ExitClearance() {
  const { refreshBadges } = useStore();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Leaver[] }>("/inventory/exit-clearance"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  return (
    <div data-report>
      <Head title="Staff Exit Clearance" subtitle="Staff leaving the school. Confirm they owe store and assets nothing (laptop, keys, lab equipment). HR can't pay the final settlement until every department clears them." />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !data} />
      {data && <Table title="Staff exit clearance · Store and assets" noun="leavers" exportName="staff-exit-clearance-store" empty="Nobody leaving needs store clearance at the moment." head={["Leaver", "Last day", "Check", "Status", ""]}
        rows={data.items.map((m) => ({ key: m.id, find: `${m.name} ${m.designation} ${m.check} ${m.state}`, out: [m.name, day(m.last_day), m.check, m.state], cells: [name(m.name, m.designation), day(m.last_day), m.check, <Status key="s" s={m.state} />, m.state === "Pending" ? <button key="b" type="button" className={solid} disabled={act.busy || m.owes} title={m.owes ? "Assets are still to be returned (Asset Allocation)" : undefined} onClick={() => void act.run(() => post(`/inventory/exit-clearance/${m.id}`))}>Mark cleared</button> : null] }))} />}
    </div>
  );
}
