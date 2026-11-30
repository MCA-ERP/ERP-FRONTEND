"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head, whiteBtn } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { goTo } from "./menu-config";
import { Avatar, Buttons, Done, Field, Status, StepStrip, Table, Tile, Tiles, day, input, name, note, num, pill, post, primary, useDesk } from "./ui";

interface Dash {
  date: string; time: string; residents: number; away: number; free: { total: number; by_hostel: { name: string; free: number }[] }; applications: number; complaints: { open: number; overdue: number };
  occupancy: { id: string; name: string; gender: string; occupied: number; usable: number; pct: number }[];
  dinner: { time: string; day: string; menu: string; eating: number; diets: Record<"Veg" | "Non-veg" | "Jain" | "No plan", number>; special: number };
  to_act: { id: string; code: string; issue: string; category: string; student: string; bed: string; status: string; urgent: boolean; overdue: boolean }[];
}

// ═════════════ overview ═════════════
export function Overview() {
  const router = useRouter();
  const { data: x, error, loading } = useLoad(() => schoolFetch<Dash>("/hostel/dashboard"), []);
  const d = x?.dinner;
  return (
    <div data-report>
      <Head title="Overview" subtitle={x ? `The hostels tonight · ${day(x.date)}, ${x.time}.` : "The hostels tonight."} />
      <StepStrip />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && d && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Residents" value={num(x.residents)} sub={`${num(x.away)} on home leave or out`} />
            <Tile label="Free beds" value={num(x.free.total)} sub={x.free.by_hostel.map((h) => `${h.name} ${h.free}`).join(" · ") || "No hostels yet"} />
            <Tile tone="amber" label="Applications" value={num(x.applications)} sub="Waiting for a bed" />
            <Tile label="Complaints open" value={num(x.complaints.open)} sub={`${num(x.complaints.overdue)} overdue`} />
          </Tiles>
          <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Occupancy" sub="Beds used">
              {x.occupancy.length ? (
                <ul className="space-y-2.5 px-4 py-4">{x.occupancy.map((h) => (
                  <li key={h.id} className="grid grid-cols-[9rem_1fr_4rem] items-center gap-3 text-[12px] text-slate-800">
                    <span className="truncate">{h.name}{h.gender ? ` · ${h.gender}` : ""}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${Math.min(100, h.pct)}%` }} /></span>
                    <span className="text-right tabular-nums">{h.occupied} / {h.usable}</span>
                  </li>
                ))}</ul>
              ) : <Empty text="No hostels yet. The School Admin adds them under Hostel Setup." />}
            </Panel>
            <Panel title={`Tonight's dinner · ${d.time}`} sub={d.day} right={<Link href={goTo("mess", "meal-count")} className={pill}>Meal count</Link>}>
              <div className="space-y-2 px-4 py-4 text-[12.5px] text-slate-800">
                <p>{d.menu || "No menu has been entered for tonight."}</p>
                <dl className="grid grid-cols-[9rem_1fr] gap-y-1.5">
                  <dt className="text-slate-500">Eating</dt><dd><b>{num(d.eating)}</b> resident{d.eating === 1 ? "" : "s"}</dd>
                  <dt className="text-slate-500">Veg / non-veg / Jain</dt><dd>{d.diets.Veg} / {d.diets["Non-veg"]} / {d.diets.Jain}{d.diets["No plan"] ? ` · ${d.diets["No plan"]} without a plan` : ""}</dd>
                  <dt className="text-slate-500">Special diets</dt><dd>{d.special}</dd>
                </dl>
              </div>
            </Panel>
          </div>
          <Panel title="Complaints to act on" right={<Link href={goTo("complaints")} className={pill}>All complaints</Link>}>
            {x.to_act.length ? (
              <ul className="divide-y divide-slate-100">{x.to_act.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => router.push(`${goTo("complaints")}?q=${encodeURIComponent(c.code)}`)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50">
                    <Avatar text={c.category.slice(0, 1)} tone={c.urgent || c.overdue ? "red" : "amber"} />
                    <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-slate-900">{c.issue}</span><span className="block text-[11.5px] text-slate-500">{[c.student, c.bed, c.category].filter(Boolean).join(" · ")}</span></span>
                    <Status s={c.overdue ? "Overdue" : c.status} />
                  </button>
                </li>
              ))}</ul>
            ) : <Empty text="No complaints are open." />}
          </Panel>
        </div>
      )}
    </div>
  );
}

// ═════════════ notifications ═════════════
interface Note { key: string; tone: "bad" | "warn" | "info"; mark: string; title: string; note: string; when: string; href: string; read: boolean }
export function Notifications() {
  const router = useRouter();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Note[]; unread: number }>("/hostel/notifications"), []);
  const act = useDesk(reload);
  const read = (keys?: string[]) => act.run(() => post("/hostel/notifications/read", keys ? { keys } : {}));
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

// ═════════════ settings (set by the School Admin) ═════════════
interface Setting { key: string; setting: string; value: string; where: string }
export function Settings() {
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Setting[] }>("/hostel/settings"), []);
  const act = useDesk(reload);
  const [ask, setAsk] = useState<Setting | null>(null); const [change, setChange] = useState("");
  const send = (e: FormEvent) => { e.preventDefault(); void act.say(async () => { const r = await post<{ code: string }>("/hostel/settings/request", { setting: ask!.key, change }); return `Sent to the School Admin as request ${r.code}.`; }).then((ok) => { if (ok) { setAsk(null); setChange(""); } }); };
  return (
    <div data-report>
      <Head title="Settings" subtitle="How this portal is set up. These settings are managed by the School Admin." />
      <p className={`${note} mb-4`}>To change a setting, ask the School Admin. Each one is in their Settings menu, shown below.</p>
      <ErrorBanner message={error || (ask ? "" : act.error)} />
      {act.done && <Done text={act.done} />}
      <Loading on={loading && !data} />
      {data && <Table title="Settings" noun="settings" exportName="hostel-settings" empty="No settings." head={["Setting", "Current value", "Changed in (School Admin)", ""]}
        rows={data.items.map((s) => ({ key: s.key, find: `${s.setting} ${s.value} ${s.where}`, out: [s.setting, s.value, s.where], cells: [name(s.setting), s.value, s.where, <button key="b" type="button" className={pill} onClick={() => { setAsk(s); setChange(""); act.clear(); }}>Request a change</button>] }))} />}
      <Modal open={!!ask} title={ask ? `Request a change · ${ask.setting}` : ""} onClose={() => setAsk(null)}>
        {ask && <form onSubmit={send} className="space-y-3">
          <ErrorBanner message={act.error} />
          <p className="text-[13px] text-slate-600">Now: {ask.value}</p>
          <Field label="What should change?"><textarea className={input} rows={3} required minLength={3} maxLength={1000} value={change} onChange={(e) => setChange(e.target.value)} /></Field>
          <Buttons><button type="submit" className={primary} disabled={act.busy}>Send to the School Admin</button></Buttons>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ sent messages ═════════════
interface Sent { id: string; sent_at: string; to: string; channel: string; message: string; sent: number; delivered: number; status: string }
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
export function SentMessages() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ items: Sent[]; messages: number; recipients: number; delivered_pct: number; not_delivered: number }>("/hostel/sent-messages"), []);
  return (
    <div data-report>
      <Head title="Sent Messages" subtitle="Messages this portal has sent to parents, students and staff: SMS, email, WhatsApp and app." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Messages" value={x.messages} sub="Last 10 days" />
            <Tile label="Recipients" value={num(x.recipients)} sub="Across all messages" />
            <Tile tone="green" label="Delivered" value={`${x.delivered_pct}%`} sub={`${x.not_delivered} not delivered`} />
          </Tiles>
          <Table title="Sent messages" noun="messages" exportName="hostel-sent-messages" empty="No messages have gone out in the last 10 days." head={["Sent", "To", "Channel", "Message", "Delivered", "Status"]}
            rows={x.items.map((m) => ({ key: m.id, find: `${m.to} ${m.channel} ${m.message} ${m.status}`, out: [when(m.sent_at), m.to, m.channel, m.message, `${m.delivered} of ${m.sent}`, m.status], cells: [when(m.sent_at), name(m.to), m.channel, m.message, `${m.delivered} of ${m.sent}`, <Status key="s" s={m.status} />] }))} />
        </div>
      )}
    </div>
  );
}
