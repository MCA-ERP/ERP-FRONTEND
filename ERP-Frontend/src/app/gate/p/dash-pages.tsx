"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Timer } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head, redBtn, whiteBtn } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { useGate } from "../context";
import { goTo } from "./menu-config";
import { StepStrip } from "./strip";
import { Avatar, Done, Field, Status, Table, Tile, Tiles, initials, input, name, pill, post, solid } from "./ui";
import { useFlash } from "@/components/admin/toast";

export interface Inside { id: string; name: string; badge: string; purpose: string; details: string; meeting: string; in_time: string | null; overstaying: boolean }
interface Coming { key: string; kind: "visitor" | "Student" | "Staff" | "Material"; title: string; tag: string; sub: string; status: string; mark: string }
interface Dash { date: string; time: string; inside: number; overstaying: number; today: number; expected: number; waiting: number; left_early: number; on_campus: number; attendance_marked: boolean; visitors: Inside[]; coming: Coming[] }
const longDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// ═════════════ overview ═════════════
export function Overview() {
  const router = useRouter();
  const { refreshBadges } = useGate();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Dash>("/gate/dashboard"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  return (
    <div data-report>
      <Head title="Overview" subtitle={x ? `The gate today · ${longDay(x.date)}, ${x.time}.` : "The gate today."} action={<Link href={goTo("emergency", "alerts")} className={redBtn}>Emergency alert</Link>} />
      <StepStrip />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Visitors inside" value={x.inside} sub={`${x.overstaying} overstaying`} />
            <Tile label="Visitors today" value={x.today} sub={`${x.expected} more expected`} />
            <Tile tone={x.waiting ? "amber" : "blue"} label="Passes waiting" value={x.waiting} sub={`${x.left_early} student${x.left_early === 1 ? "" : "s"} left early`} />
            <Tile label="On campus now" value={x.on_campus.toLocaleString("en-IN")} sub={x.attendance_marked ? "Students, staff and visitors · whole school" : "Visitors only until attendance is marked"} />
          </Tiles>
          <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Visitors inside" right={<Link href={goTo("visitors", "check-in")} className={pill}>Check in a visitor</Link>}>
              {x.visitors.length ? (
                <ul className="divide-y divide-slate-100">{x.visitors.map((v) => (
                  <li key={v.id} className="flex items-start gap-3 px-4 py-3">
                    <Avatar text={initials(v.name)} tone={v.overstaying ? "red" : "blue"} />
                    <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900"><b>{v.name}</b>{v.badge && ` · ${v.badge}`}</span><span className="block text-[11.5px] text-slate-500">{v.purpose}{v.details && ` (${v.details})`}{v.meeting && ` · meeting ${v.meeting}`}{v.in_time && ` · in ${v.in_time}`}</span></span>
                    <button type="button" className={pill} disabled={act.busy} onClick={() => void act.run(() => post(`/gate/visitors/${v.id}/check-out`))}>Check out</button>
                  </li>
                ))}</ul>
              ) : <Empty text="No visitors inside." />}
            </Panel>
            <Panel title="Coming up" sub="Expected visitors and passes" right={<button type="button" className={pill} onClick={() => router.push(goTo("passes"))}>Gate passes</button>}>
              {x.coming.length ? (
                <ul className="divide-y divide-slate-100">{x.coming.map((c) => (
                  <li key={c.key} className="flex items-start gap-3 px-4 py-3">
                    {c.kind === "visitor" ? <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#f8ecd6] text-[#8a5a0b]"><Timer className="size-3.5" /></span> : <Avatar text={c.mark} tone={c.kind === "Student" ? "amber" : "blue"} />}
                    <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900"><b>{c.title}</b>{c.tag && ` · ${c.tag}`}</span><span className="block text-[11.5px] text-slate-500">{c.sub}</span></span>
                    <Status s={c.status} />
                  </li>
                ))}</ul>
              ) : <Empty text="Nothing is expected." />}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

// ═════════════ notifications ═════════════
interface Note { key: string; tone: "bad" | "warn" | "info"; mark: string; title: string; note: string; when: string; href: string; read: boolean }
export function Notifications() {
  const { refreshBadges } = useGate();
  const router = useRouter();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Note[]; unread: number }>("/gate/notifications"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const read = (keys?: string[]) => act.run(() => post("/gate/notifications/read", keys ? { keys } : {}));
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
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Setting[] }>("/gate/settings"), []);
  const [ask, setAsk] = useState<Setting | null>(null);
  const [change, setChange] = useState("");
  const [done, setDone] = useFlash("");
  const act = useAction(() => undefined);
  const send = async (e: FormEvent) => {
    e.preventDefault(); if (!ask) return;
    let code = "";
    if (await act.run(async () => { code = (await post<{ code: string }>("/gate/settings/request", { setting: ask.key, change })).code; })) { setAsk(null); setChange(""); setDone(`Request ${code} sent to the School Admin. Follow it under Help Desk › My Requests.`); }
  };
  return (
    <div data-report>
      <Head title="Settings" subtitle="How this portal is set up. These settings are managed by the School Admin." />
      <p className="mb-4 rounded-xl border border-[#c0e4f3] bg-[#f3f9fd] px-3.5 py-2.5 text-[12.5px] text-slate-800">To change a setting, ask the School Admin. Where each one is changed is shown below.</p>
      <Done text={done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Settings" noun="settings" exportName="gate-settings" empty="No settings." head={["Setting", "Current value", "Changed in (School Admin)", ""]}
        rows={data.items.map((s) => ({ key: s.key, find: `${s.setting} ${s.value} ${s.where}`, out: [s.setting, s.value, s.where], cells: [<b key="s" className="font-semibold text-slate-900">{s.setting}</b>, s.value, s.where, <button key="b" type="button" className={pill} onClick={() => { setDone(""); setChange(""); setAsk(s); }}>Request a change</button>] }))} />}
      <Modal open={!!ask} title={ask ? `Request a change · ${ask.setting}` : ""} onClose={() => setAsk(null)}>
        {ask && <form onSubmit={send} className="space-y-3">
          <ErrorBanner message={act.error} />
          <p className="text-[13px] text-slate-600">Now: <b className="text-slate-900">{ask.value}</b></p>
          <Field label="What should change, and why?"><textarea className={`${input} min-h-[5.5rem]`} required minLength={3} maxLength={1000} value={change} onChange={(e) => setChange(e.target.value)} /></Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={pill} onClick={() => setAsk(null)}>Cancel</button><button type="submit" className={solid} disabled={act.busy}>Send request</button></div>
        </form>}
      </Modal>
    </div>
  );
}

// ═════════════ sent messages ═════════════
interface Sent { id: string; sent_at: string; to: string; channel: string; message: string; sent: number; delivered: number; status: string }
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
export function SentMessages() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ items: Sent[]; messages: number; recipients: number; delivered_pct: number; not_delivered: number }>("/gate/sent-messages"), []);
  return (
    <div data-report>
      <Head title="Sent Messages" subtitle="Messages this portal has sent to parents, students and staff: SMS, email, WhatsApp and app." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Messages" value={x.messages} sub="Last 10 days" />
            <Tile label="Recipients" value={x.recipients.toLocaleString("en-IN")} sub="Across all messages" />
            <Tile tone="green" label="Delivered" value={`${x.delivered_pct}%`} sub={`${x.not_delivered} not delivered`} />
          </Tiles>
          <Table title="Sent messages" noun="messages" exportName="gate-sent-messages" empty="No messages have gone out in the last 10 days." head={["Sent", "To", "Channel", "Message", "Delivered", "Status"]}
            rows={x.items.map((m) => ({ key: m.id, find: `${m.to} ${m.channel} ${m.message} ${m.status}`, out: [when(m.sent_at), m.to, m.channel, m.message, `${m.delivered} of ${m.sent}`, m.status], cells: [when(m.sent_at), name(m.to), m.channel, m.message, `${m.delivered} of ${m.sent}`, <Status key="s" s={m.status} />] }))} />
        </div>
      )}
    </div>
  );
}
