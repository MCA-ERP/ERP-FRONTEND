"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head, whiteBtn } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { useHealth } from "../context";
import { goTo } from "./menu-config";
import { Avatar, Buttons, Done, Field, Status, StepStrip, Table, Tile, Tiles, day, input, name, note, num, pill, post, solid, when } from "./ui";
import { useFlash } from "@/components/admin/toast";

interface Dash {
  date: string; time: string;
  room: { in_use: number; beds: number; resting: { id: string; bed: number | null; student: string; class_label: string; complaint: string; in_time: string; allergy: string }[] };
  visits_today: number; medicines_due: { count: number; times: string[] }; counselling: { today: number; to_come: number };
  attention: { vaccination_due: number; unsigned: { id: string; student: string; medicine: string }[]; consents: number; updates: number };
}
const listed = (items: string[]) => (items.length < 2 ? items[0] ?? "" : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

// ═════════════ overview ═════════════
export function Overview() {
  const router = useRouter();
  const { data: x, error, loading } = useLoad(() => schoolFetch<Dash>("/health-desk/dashboard"), []);
  const a = x?.attention;
  const attention = a ? [
    ...(a.vaccination_due ? [{ key: "vax", mark: "V", tone: "amber" as const, title: <><b>{num(a.vaccination_due)} student{a.vaccination_due === 1 ? "" : "s"}</b> {a.vaccination_due === 1 ? "has" : "have"} a vaccination due</>, sub: "Remind parents", href: goTo("records", "vaccinations"), status: "Due" }] : []),
    ...a.unsigned.map((m) => ({ key: m.id, mark: "!", tone: "red" as const, title: <><b>{m.student}</b> · {m.medicine}</>, sub: "No signed consent · can't give", href: goTo("records", "medication"), status: "Not signed" })),
    ...(a.consents ? [{ key: "consents", mark: "M", tone: "blue" as const, title: <><b>{a.consents} parent consent{a.consents === 1 ? "" : "s"}</b> waiting</>, sub: "Approve or decline", href: goTo("records", "parent-consents"), status: "Sent" }] : []),
    ...(a.updates ? [{ key: "updates", mark: "U", tone: "blue" as const, title: <><b>{a.updates} health update{a.updates === 1 ? "" : "s"}</b> from parents</>, sub: "Accept or return", href: goTo("records", "parent-consents"), status: "Pending" }] : []),
  ] : [];
  return (
    <div data-report>
      <Head title="Overview" subtitle={x ? `Health and welfare today · ${day(x.date)}, ${x.time}.` : "Health and welfare today."} />
      <StepStrip />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="In the sick room" value={`${x.room.in_use} / ${x.room.beds}`} sub="Beds in use" />
            <Tile label="Visits today" value={num(x.visits_today)} sub="Infirmary" />
            <Tile tone={x.medicines_due.count ? "amber" : "blue"} label="Medicines due" value={x.medicines_due.count} sub={x.medicines_due.times.length ? `At ${listed(x.medicines_due.times)}` : "None waiting"} />
            <Tile label="Counselling today" value={x.counselling.today} sub={`${x.counselling.to_come} still to come`} />
          </Tiles>
          <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Sick room now" right={<button type="button" className={pill} onClick={() => router.push(goTo("infirmary"))}>Sick room</button>}>
              {x.room.resting.length ? (
                <ul className="divide-y divide-slate-100">{x.room.resting.map((r) => (
                  <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                    <Avatar text={r.bed ? `B${r.bed}` : "+"} tone="amber" />
                    <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900"><b>{r.student}</b> · {r.class_label}</span><span className="block text-[11.5px] text-slate-500">{[r.complaint, r.in_time && `in ${r.in_time}`, r.allergy && `⚠ ${r.allergy}`].filter(Boolean).join(" · ")}</span></span>
                    <Status s="Resting" />
                  </li>
                ))}</ul>
              ) : <Empty text="Nobody is in the sick room." />}
            </Panel>
            <Panel title="Needs attention">
              {attention.length ? (
                <ul className="divide-y divide-slate-100">{attention.map((i) => (
                  <li key={i.key} className="flex items-start gap-3 px-4 py-3">
                    <Avatar text={i.mark} tone={i.tone} />
                    <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900">{i.title}</span><Link href={i.href} className="block text-[11.5px] text-[#026f9b] hover:underline">{i.sub}</Link></span>
                    <Status s={i.status} />
                  </li>
                ))}</ul>
              ) : <Empty text="Nothing needs attention." />}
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
  const { refreshBadges } = useHealth();
  const router = useRouter();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Note[]; unread: number }>("/health-desk/notifications"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const read = (keys?: string[]) => act.run(() => post("/health-desk/notifications/read", keys ? { keys } : {}));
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

// ═════════════ settings ═════════════
interface Setting { key: string; setting: string; value: string; where: string }
export function Settings() {
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Setting[] }>("/health-desk/settings"), []);
  const [ask, setAsk] = useState<Setting | null>(null);
  const [change, setChange] = useState("");
  const [done, setDone] = useFlash("");
  const act = useAction(() => undefined);
  const send = async (e: FormEvent) => {
    e.preventDefault(); if (!ask) return;
    let code = "";
    if (await act.run(async () => { code = (await post<{ code: string }>("/health-desk/settings/request", { setting: ask.key, change })).code; })) { setAsk(null); setChange(""); setDone(`Request ${code} sent to the School Admin. Follow it under Help Desk › My Requests.`); }
  };
  return (
    <div data-report className="space-y-4">
      <Head title="Settings" subtitle="How this portal is set up. These settings are managed by the School Admin." />
      <p className={note}>To change a setting, ask the School Admin. Each one is in their Settings menu, shown below.</p>
      <Done text={done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table title="Settings" noun="settings" exportName="health-settings" empty="No settings." head={["Setting", "Current value", "Changed in (School Admin)", ""]}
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

// ═════════════ sent messages ═════════════
interface Sent { id: string; sent_at: string; to: string; channel: string; message: string; sent: number; delivered: number; status: string }
export function SentMessages() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ items: Sent[]; messages: number; recipients: number; delivered_pct: number; not_delivered: number }>("/health-desk/sent-messages"), []);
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
          <Table title="Sent messages" noun="messages" exportName="health-sent-messages" empty="No messages have gone out in the last 10 days." head={["Sent", "To", "Channel", "Message", "Delivered", "Status"]}
            rows={x.items.map((m) => ({ key: m.id, find: `${m.to} ${m.channel} ${m.message} ${m.status}`, out: [when(m.sent_at), m.to, m.channel, m.message, `${m.delivered} of ${m.sent}`, m.status], cells: [when(m.sent_at), name(m.to), m.channel, m.message, `${m.delivered} of ${m.sent}`, <Status key="s" s={m.status} />] }))} />
        </div>
      )}
    </div>
  );
}
