"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Head, whiteBtn } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { useLibrary } from "../context";
import { goTo } from "./menu-config";
import { Avatar, Status, StepStrip, Table, Tile, Tiles, day, inr, name, num, pill, post, solid } from "./ui";

interface Dash {
  date: string; per_day: number; on_loan: number; copies: number; overdue_count: number; issued_today: number; returned_today: number; fines_due: number; fine_members: number;
  overdue: { id: string; title: string; member: string; group: string; due_on: string; fine: number }[];
  by_status: { status: string; count: number }[];
  activity: { key: string; kind: "Issued" | "Returned"; title: string; member: string; due_on: string; acc_no: string }[];
}

// ═════════════ overview ═════════════
export function Overview() {
  const router = useRouter();
  const { data: x, error, loading } = useLoad(() => schoolFetch<Dash>("/library/dashboard"), []);
  const most = Math.max(1, ...(x?.by_status.map((s) => s.count) ?? []));
  return (
    <div data-report>
      <Head title="Overview" subtitle={x ? `The library today · ${day(x.date)}.` : "The library today."} />
      <StepStrip />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Books on loan" value={num(x.on_loan)} sub={`${num(x.copies)} copies in all`} />
            <Tile tone="red" label="Overdue" value={num(x.overdue_count)} sub={`Fine ${inr(x.per_day)} a day`} />
            <Tile tone="green" label="Issued / returned today" value={`${x.issued_today} / ${x.returned_today}`} sub="At both desks" />
            <Tile tone="amber" label="Fines due" value={inr(x.fines_due)} sub={`${num(x.fine_members)} member${x.fine_members === 1 ? "" : "s"}`} />
          </Tiles>
          <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Overdue" sub="Longest first" right={<button type="button" className={pill} onClick={() => router.push(goTo("returns", "overdue"))}>All overdue</button>}>
              {x.overdue.length ? (
                <ul className="divide-y divide-slate-100">{x.overdue.map((o) => (
                  <li key={o.id} className="flex items-start gap-3 px-4 py-3">
                    <Avatar text="!" tone="red" />
                    <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-slate-900">{o.title}</span><span className="block text-[11.5px] text-slate-500">{[o.member, o.group, `due ${day(o.due_on)}`].filter(Boolean).join(" · ")}</span></span>
                    <span className="text-[12px] tabular-nums text-slate-600">{inr(o.fine)}</span>
                  </li>
                ))}</ul>
              ) : <Empty text="No books are overdue." />}
            </Panel>
            <Panel title="Copies by status" sub="Whole library">
              {x.by_status.some((s) => s.count) ? (
                <ul className="space-y-2.5 px-4 py-4">{x.by_status.map((s) => (
                  <li key={s.status} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2 text-[12px] text-slate-800">
                    <span>{s.status}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${s.count ? Math.max(2, (s.count / most) * 100) : 0}%` }} /></span>
                    <span className="text-right tabular-nums">{num(s.count)}</span>
                  </li>
                ))}</ul>
              ) : <Empty text="No copies yet. Add books under Books & Accession." />}
            </Panel>
          </div>
          <Panel title="Desk activity today" right={<Link href={goTo("issue")} className={pill}>Issue desk</Link>}>
            {x.activity.length ? (
              <ul className="divide-y divide-slate-100">{x.activity.map((a) => (
                <li key={a.key} className="flex items-start gap-3 px-4 py-3">
                  <Avatar text={a.kind === "Issued" ? "↗" : "↙"} />
                  <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900"><b>{a.kind}</b> · {a.title}</span><span className="block text-[11.5px] text-slate-500">{a.member}{a.kind === "Issued" ? ` · due ${day(a.due_on)}` : ""}</span></span>
                  <span className="text-[12px] tabular-nums text-slate-500">Acc. {a.acc_no}</span>
                </li>
              ))}</ul>
            ) : <Empty text="Nothing has been issued or returned today." />}
          </Panel>
        </div>
      )}
    </div>
  );
}

// ═════════════ notifications ═════════════
interface Note { key: string; tone: "bad" | "warn" | "info"; mark: string; title: string; note: string; when: string; href: string; read: boolean }
export function Notifications() {
  const { refreshBadges } = useLibrary();
  const router = useRouter();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Note[]; unread: number }>("/library/notifications"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const read = (keys?: string[]) => act.run(() => post("/library/notifications/read", keys ? { keys } : {}));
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

// ═════════════ sent messages ═════════════
interface Sent { id: string; sent_at: string; to: string; channel: string; message: string; sent: number; delivered: number; status: string }
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
export function SentMessages() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ items: Sent[]; messages: number; recipients: number; delivered_pct: number; not_delivered: number }>("/library/sent-messages"), []);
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
          <Table title="Sent messages" noun="messages" exportName="library-sent-messages" empty="No messages have gone out in the last 10 days." head={["Sent", "To", "Channel", "Message", "Delivered", "Status"]}
            rows={x.items.map((m) => ({ key: m.id, find: `${m.to} ${m.channel} ${m.message} ${m.status}`, out: [when(m.sent_at), m.to, m.channel, m.message, `${m.delivered} of ${m.sent}`, m.status], cells: [when(m.sent_at), name(m.to), m.channel, m.message, `${m.delivered} of ${m.sent}`, <Status key="s" s={m.status} />] }))} />
        </div>
      )}
    </div>
  );
}

// ═════════════ staff exit clearance ═════════════
interface Leaver { id: string; name: string; designation: string; last_day: string; check: string; owes: boolean; state: string }
export function ExitClearance() {
  const { refreshBadges } = useLibrary();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Leaver[] }>("/library/exit-clearance"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  return (
    <div data-report>
      <Head title="Staff Exit Clearance" subtitle="Staff leaving the school. Confirm they owe library nothing (books returned). HR can't pay the final settlement until every department clears them." />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !data} />
      {data && <Table title="Staff exit clearance · Library" noun="leavers" exportName="staff-exit-clearance-library" empty="Nobody leaving needs library clearance at the moment." head={["Leaver", "Last day", "Check", "Status", ""]}
        rows={data.items.map((m) => ({ key: m.id, find: `${m.name} ${m.designation} ${m.check} ${m.state}`, out: [m.name, day(m.last_day), m.check, m.state], cells: [name(m.name, m.designation), day(m.last_day), m.check, <Status key="s" s={m.state} />, m.state === "Pending" ? <button key="b" type="button" className={solid} disabled={act.busy || m.owes} title={m.owes ? "Books or fines are still outstanding" : undefined} onClick={() => void act.run(() => post(`/library/exit-clearance/${m.id}`))}>Mark cleared</button> : null] }))} />}
    </div>
  );
}
