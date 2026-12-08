"use client";

import { useEffect, useRef, useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { Toggle } from "@/components/admin/toggle";
import { armPrint, downloadCsv } from "@/components/admin/csv";
import { ErrorBanner, Modal, inputCls } from "@/components/admin/ui";
import { Head, redBtn } from "../../teacher/t/head";
import { useParent } from "../context";
import { sectionHref } from "./menu-config";
import { ChildBar, DataTable, Empty, Loaded, Note, Select, Status, Tiles, bluePill, bold, dmy, initials, pill, row, useChildPath, useGet } from "./kit";
import { useRouter } from "next/navigation";
import { SearchSelect } from "@/components/ui/search-select";
import { Toast, useFlash } from "@/components/admin/toast";

const field = `${inputCls} !py-1.5 text-[12.5px]`;
const when = (iso: string) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "");

// ═════════════ messages from school, and with the class teacher ═════════════
interface Msg { id: string; direction: "in" | "out"; subject: string; body: string; date: string; with: string; unread: boolean; status: string }
interface Msgs { teachers: { id: string; name: string; role: string }[]; items: Msg[] }

export function FromSchool() {
  const { child, refreshMe } = useParent();
  const r = useGet<Msgs>(useChildPath("/parent/messages"));
  const [open, setOpen] = useState<Msg | null>(null);
  const [reply, setReply] = useState("");
  const act = useAction(() => { r.reload(); refreshMe(); });
  const read = (m: Msg) => act.run(() => schoolFetch(`/parent/messages/${m.id}/read`, json("POST", {})));
  const view = (m: Msg) => { setOpen(m); setReply(""); if (m.unread) void read(m); };
  return (
    <>
      <Head title="Messages from School" subtitle="Messages the school sent you. Open one to read it or reply." />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => { const items = d.items.filter((m) => m.direction === "out"); return (
          <DataTable title="Messages from school" sub={`${items.length} messages`} name="school-messages" search head={[{ h: "From" }, { h: "Message" }, { h: "Date" }, { h: "Status" }]} empty="No messages from the school yet."
            rows={items.map((m) => row([m.with, `${m.subject} ${m.body}`, m.date, m.unread ? "Unread" : "Read"], [bold(m.with), <span key="m"><span className="block text-slate-900">{m.subject}</span><span className="block max-w-md truncate text-[11.5px] text-slate-500">{m.body}</span></span>, dmy(m.date), <Status key="s" value={m.unread ? "Pending" : "Read"} />],
              <span className="flex justify-end gap-1.5">{m.unread && <button type="button" className={pill} disabled={act.busy} onClick={() => void read(m)}>Mark read</button>}<button type="button" className={pill} onClick={() => view(m)}>View details</button></span>))} />
        ); }}</Loaded>
      </div>
      {open && (
        <Modal open title={open.subject} onClose={() => setOpen(null)}>
          <p className="mb-2 text-[12.5px] text-slate-500">From {open.with} · {dmy(open.date)}</p>
          <p className="whitespace-pre-wrap text-[13px] text-slate-900">{open.body || "No further text."}</p>
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
            <textarea aria-label="Reply" placeholder="Write a reply" className={`${field} min-h-20`} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} />
            <div className="flex justify-end"><button type="button" className={bluePill} disabled={act.busy || reply.trim().length < 2} onClick={() => void act.run(async () => { await schoolFetch("/parent/messages", json("POST", { student_id: child?.id, reply_to: open.id, body: reply })); setOpen(null); })}>Send reply</button></div>
          </div>
        </Modal>
      )}
    </>
  );
}

const Bubble = ({ mine, body, foot }: { mine: boolean; body: string; foot: string }) => (
  <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "ml-auto bg-[#dceff9]" : "bg-slate-100"}`}><p className="whitespace-pre-wrap break-words text-[13px] text-slate-900">{body}</p><p className="mt-0.5 text-[10.5px] text-slate-500">{foot}</p></div>
);

export function TeacherThread() {
  const { child } = useParent();
  const r = useGet<Msgs>(useChildPath("/parent/messages"));
  const [pick, setPick] = useState("");
  const [body, setBody] = useState("");
  const act = useAction(r.reload);
  return (
    <>
      <Head title="Teacher–Parent Communication" subtitle={`Message ${child?.first_name ?? "your child"}'s teachers. The class teacher is chosen to begin with.`} />
      <div className="space-y-4">
        <Loaded r={r}>{(d) => {
          const t = d.teachers.find((x) => x.id === pick) ?? d.teachers.find((x) => x.role.startsWith("Class teacher")) ?? d.teachers[0];
          if (!t) return <><ChildBar /><Empty>No teacher is assigned to this class yet.</Empty></>;
          const thread = d.items.filter((m) => m.with === t.name).slice().reverse();
          return (
            <>
              <ChildBar><Select label="Teacher" value={t.id} onChange={setPick} options={d.teachers.map((x) => [x.id, `${x.name} · ${x.role}`])} /></ChildBar>
              <Panel title={t.name} sub={t.role}>
                <div className="space-y-2.5 p-4">{thread.length ? thread.map((m) => <Bubble key={m.id} mine={m.direction === "in"} body={m.body || m.subject} foot={`${m.direction === "in" ? "You" : m.with} · ${dmy(m.date)}`} />) : <p className="py-4 text-center text-[13px] text-slate-400">No messages yet.</p>}</div>
              </Panel>
              <form onSubmit={(e) => { e.preventDefault(); void act.run(async () => { await schoolFetch("/parent/messages", json("POST", { student_id: child?.id, teacher_id: t.id, subject: `About ${child?.first_name ?? "my child"}`, body })); setBody(""); }); }}>
                <Panel title="New message">
                  <ErrorBanner message={act.error} />
                  <label className="block px-4 py-3 text-[12.5px] font-medium text-slate-900">Message to {t.name}<textarea required minLength={2} maxLength={2000} placeholder="Write your message" className={`${field} mt-1 min-h-20`} value={body} onChange={(e) => setBody(e.target.value)} /></label>
                  <div className="flex justify-end gap-2.5 border-t border-slate-100 px-4 py-3"><button type="button" className={pill} onClick={() => setBody("")}>Discard</button><button type="submit" className={bluePill} disabled={act.busy}>Send</button></div>
                </Panel>
              </form>
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

// ═════════════ circulars and notices ═════════════
interface Ann { id: string; kind: string; title: string; text: string; by: string; date: string }
interface Diary { id: string; date: string; kind: string; entry: string; by: string; attachment: string; ask_ack: boolean; seen: boolean }
interface Notices { items: Ann[]; diary: Diary[] }
export function Circulars() {
  const r = useGet<Notices>(useChildPath("/parent/notices"));
  const [open, setOpen] = useState<Ann | null>(null);
  const print = (a: Ann) => { armPrint(); downloadCsv(a.title, ["Item", "Details"], [["Type", a.kind], ["Title", a.title], ["From", a.by], ["Date", dmy(a.date)], ["Details", a.text || "—"]]); };
  return (
    <>
      <Head title="Circulars & Notices" subtitle="Circulars and notices from the school." />
      <Loaded r={r}>{(d) => (
        <DataTable title="Circulars & notices" sub={`${d.items.length} notices`} name="circulars" search head={[{ h: "Type" }, { h: "Title" }, { h: "Details" }, { h: "From" }, { h: "Date" }]} empty="Nothing has been published yet."
          rows={d.items.map((a) => row([a.kind, a.title, a.text, a.by, a.date], [<Status key="k" value={a.kind} />, bold(a.title), <span key="t" className="block max-w-sm truncate">{a.text || "—"}</span>, a.by, dmy(a.date)],
            <span className="flex justify-end gap-1.5">{a.kind === "Circular" && <button type="button" className={pill} onClick={() => print(a)}>Download</button>}<button type="button" className={pill} onClick={() => setOpen(a)}>View details</button></span>))} />
      )}</Loaded>
      {open && <Modal open title={open.title} onClose={() => setOpen(null)}><p className="mb-2 text-[12.5px] text-slate-500">{open.kind} · {open.by} · {dmy(open.date)}</p><p className="whitespace-pre-wrap text-[13px] text-slate-900">{open.text || "No further text."}</p></Modal>}
    </>
  );
}

// ═════════════ SMS and email notifications ═════════════
interface Notify { can_save: boolean; items: { id: string; title: string; date: string; status: string }[]; settings: { key: string; label: string; about: string; on: boolean }[]; language: string }
export function Notifications() {
  const r = useGet<Notify>("/parent/notify-settings");
  return (
    <>
      <Head title="SMS/Email Notifications" subtitle="Notifications sent to you, and which ones you want." />
      <Loaded r={r}>{(d) => (
        <>
          <DataTable title="Recent notifications" sub={`${d.items.length} notifications`} name="notifications" search head={[{ h: "Notification" }, { h: "Sent" }, { h: "Status" }]} empty="Nothing has been sent to you yet."
            rows={d.items.map((x) => row([x.title, x.date, x.status], [bold(x.title), dmy(x.date), <Status key="s" value={x.status} />]))} />
          <Settings key={JSON.stringify(d.settings) + d.language} d={d} reload={r.reload} />
        </>
      )}</Loaded>
    </>
  );
}
function Settings({ d, reload }: { d: Notify; reload: () => void }) {
  const start = () => Object.fromEntries(d.settings.map((s) => [s.key, s.on]));
  const [on, setOn] = useState<Record<string, boolean>>(start);
  const [language, setLanguage] = useState(d.language);
  const [done, setDone] = useFlash("");
  const act = useAction(reload);
  return (
    <form onSubmit={(e) => { e.preventDefault(); setDone(""); void act.run(async () => { await schoolFetch("/parent/notify-settings", json("PUT", { prefs: on, language })); setDone("Saved."); }); }}>
      <Panel title="Notification settings">
        <ErrorBanner message={act.error} />
        <ul className="divide-y divide-slate-100">
          {d.settings.map((s) => <li key={s.key} className="flex items-center gap-3 px-4 py-3"><span className="mr-auto"><span className="block text-[13px] text-slate-900">{s.label}</span><span className="block text-[11.5px] text-slate-500">{s.about}</span></span><Toggle checked={on[s.key]} onChange={(v: boolean) => { setOn({ ...on, [s.key]: v }); setDone(""); }} label={s.label} /></li>)}
          <li className="flex items-center gap-3 px-4 py-3 text-[13px] text-slate-900"><span className="mr-auto">Language</span><SearchSelect aria-label="Language" className={`${field} !w-36`} value={language} onChange={(e) => setLanguage(e.target.value)}>{["English", "Hindi", "Telugu"].map((l) => <option key={l}>{l}</option>)}</SearchSelect></li>
        </ul>
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-4 py-3"><span className="mr-auto text-[12.5px] text-slate-600">Your choices are saved for when the school switches on SMS and email.</span>{done && <Toast>{done}</Toast>}<button type="button" className={pill} onClick={() => { setOn(start()); setLanguage(d.language); setDone(""); }}>Discard</button><button type="submit" className={bluePill} disabled={act.busy || !d.can_save}>Save</button></div>
      </Panel>
    </form>
  );
}

// ═════════════ class diary and teacher remarks ═════════════
function useDiary() {
  const { child } = useParent();
  const r = useGet<Notices>(useChildPath("/parent/notices"));
  const act = useAction(r.reload);
  const ack = (id: string) => act.run(() => schoolFetch(`/parent/notices/diary/${id}/seen?child=${child?.id}`, json("POST", {})));
  return { child, r, act, ack };
}
const Ack = ({ x, busy, ack }: { x: Diary; busy: boolean; ack: (id: string) => void }) => (x.seen ? <Status value="Read" /> : <button type="button" className={bluePill} disabled={busy} onClick={() => ack(x.id)}>Acknowledge</button>);
export function ClassDiary() {
  const { child, r, act, ack } = useDiary();
  const [week] = useState(() => new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10));
  return (
    <>
      <Head title="Class Diary" subtitle={`Notes from ${child?.first_name ?? "your child"}'s teachers for the whole class. Acknowledge each one so the teacher knows you've seen it.`} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => {
          const items = d.diary.filter((x) => x.kind !== "Teacher remark");
          return (
            <>
              <Tiles items={[{ label: "New", value: items.filter((x) => !x.seen).length, sub: "Not acknowledged yet" }, { label: "This week", value: items.filter((x) => x.date >= week).length, sub: "Diary notes" }]} />
              <DataTable title={`Class diary · ${child?.class_label ?? ""}`} sub={`${items.length} notes`} name="class-diary" search head={[{ h: "Date" }, { h: "Teacher" }, { h: "Note" }]} empty="No diary notes yet."
                rows={items.map((x) => row([x.date, x.by, x.entry], [dmy(x.date), bold(x.by), <span key="e">{x.entry}{x.attachment && <span className="block text-[11px] text-slate-500">{x.attachment}</span>}</span>], <Ack x={x} busy={act.busy} ack={(id) => void ack(id)} />))} />
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}
export function TeacherRemarks() {
  const { child, r, act, ack } = useDiary();
  const router = useRouter();
  return (
    <>
      <Head title="Teacher Remarks" subtitle={`Remarks teachers have written about ${child?.first_name ?? "your child"}. Reply through Teacher–Parent Communication if you'd like to talk.`} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => { const items = d.diary.filter((x) => x.kind === "Teacher remark"); return !items.length ? <Empty>No remarks yet.</Empty> : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">{items.map((x) => (
            <li key={x.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
              <span className="grid size-6 place-items-center rounded-lg bg-[#dceff9] text-[11px] font-bold text-[#026f9b]" aria-hidden="true">★</span>
              <span className="mr-auto min-w-0"><span className="block text-[13px] font-bold text-slate-900">{x.by}</span><span className="block text-[13px] text-slate-800">{x.entry}</span><span className="block text-[11px] text-slate-500">{dmy(x.date)}</span></span>
              <Ack x={x} busy={act.busy} ack={(id) => void ack(id)} />
              <button type="button" className={pill} onClick={() => router.push(sectionHref("communication", "messages", "write"))}>Reply</button>
            </li>
          ))}</ul>
        ); }}</Loaded>
      </div>
    </>
  );
}

// ═════════════ parent–teacher meeting ═════════════
interface Ptm { items: { session_id: string; date: string; room: string; teacher: string; role: string; booked: { id: string; time: string; topic: string; met: boolean } | null; grid: { id: string; time: string; state: "Free" | "Yours" | "Booked" | "Break" }[] }[] }
const SLOT: Record<string, string> = { Free: "border-slate-200 bg-white hover:border-[#026f9b]", Yours: "border-[#065740] bg-[#d9efe8] font-bold", Booked: "border-slate-200 bg-slate-100 text-slate-400", Break: "border-[#f1d9a6] bg-[#fff8e6] text-slate-500" };
export function BookSlot() {
  const { child } = useParent();
  const r = useGet<Ptm>(useChildPath("/parent/ptm"));
  const [pick, setPick] = useState("");
  const act = useAction(r.reload);
  const first = r.data?.items[0];
  return (
    <>
      <Head title="Book a Slot" subtitle={first ? `Parent–teacher meeting on ${dmy(first.date)}. Pick a teacher, then a free slot.` : "Choose a free time with your child's teachers on the parent–teacher meeting day."} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => {
          const s = d.items.find((x) => x.session_id === pick) ?? d.items[0];
          if (!s) return <Empty>No meeting slots are open yet. They appear here when the teachers publish them.</Empty>;
          return (
            <>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5"><Select label="Teacher" value={s.session_id} onChange={setPick} options={d.items.map((x) => [x.session_id, [x.teacher, x.role, dmy(x.date)].filter(Boolean).join(" · ")])} />{s.booked && <p className="ml-auto text-[12px] text-slate-600">Your slot: {s.booked.time}</p>}</div>
              <Panel title={s.teacher} sub={[dmy(s.date), s.room].filter(Boolean).join(" · ")}>
                <div className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-6 lg:grid-cols-9">{s.grid.map((x) => <button key={x.id} type="button" disabled={act.busy || x.state !== "Free" || !!s.booked} onClick={() => void act.run(() => schoolFetch("/parent/ptm", json("POST", { student_id: child?.id, slot_id: x.id })))} className={`rounded-xl border px-2.5 py-2 text-left text-[12px] ${SLOT[x.state]}`}><span className="block">{x.time}</span><span className="block text-[11px]">{x.state}</span></button>)}</div>
              </Panel>
              {s.booked && <Note>You have a slot with this teacher. Cancel it under My Bookings to choose another.</Note>}
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}
export function MyBookings() {
  const { child } = useParent();
  const router = useRouter();
  const r = useGet<Ptm>(useChildPath("/parent/ptm"));
  const act = useAction(r.reload);
  return (
    <>
      <Head title="My Bookings" subtitle={`Your meeting bookings for ${child?.first_name ?? "your child"}.`} action={<button type="button" className={redBtn} onClick={() => router.push(sectionHref("communication", "meetings", "ptm"))}>Book a slot</button>} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => { const mine = d.items.filter((s) => s.booked); return (
          <DataTable title={`My bookings · ${child?.first_name ?? ""}`} sub={`${mine.length} bookings`} name="ptm-bookings" head={[{ h: "Date" }, { h: "Time" }, { h: "Teacher" }, { h: "Role" }, { h: "Room" }, { h: "Status" }]} empty="No slot booked yet."
            rows={mine.map((s) => { const b = s.booked!; const st = b.met ? "Met" : "Booked"; return row([s.date, b.time, s.teacher, s.role, s.room, st], [dmy(s.date), b.time, bold(s.teacher), s.role, s.room || "—", <Status key="s" value={st} />],
              b.met ? undefined : <button type="button" className={pill} disabled={act.busy} onClick={() => void act.run(() => schoolFetch(`/parent/ptm/${b.id}?child=${child?.id}`, { method: "DELETE" }))}>Cancel</button>); })} />
        ); }}</Loaded>
      </div>
    </>
  );
}

// ═════════════ chat ═════════════
interface Chat { id: string; teacher_id: string; title: string; subtitle: string; group: boolean; last: string; at: string }
interface Line { id: string; mine: boolean; from: string; body: string; file: string; at: string }
export function Chats() {
  const r = useGet<{ items: Chat[] }>("/parent/chats");
  const [pick, setPick] = useState("");
  const key = (c: Chat) => c.id || c.teacher_id;
  const cur = r.data?.items.find((c) => key(c) === pick) ?? r.data?.items[0];
  return (
    <>
      <Head title="Chats" subtitle="Message your children's teachers and see class announcements." />
      <div className="space-y-4">
        <Loaded r={r}>{(d) => (!d.items.length ? <Empty>No teacher is assigned to your child&apos;s class yet.</Empty> : (
          <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white md:grid-cols-[16rem_1fr]">
            <ul className="max-h-[32rem] overflow-y-auto border-b border-slate-200 [scrollbar-width:none] md:border-b-0 md:border-r [&::-webkit-scrollbar]:hidden">{d.items.map((c) => (
              <li key={key(c)}><button type="button" onClick={() => setPick(key(c))} aria-current={cur && key(cur) === key(c)} className={`flex w-full items-center gap-2.5 border-b border-slate-100 px-3 py-2.5 text-left ${cur && key(cur) === key(c) ? "bg-[#dceff9]" : "hover:bg-slate-50"}`}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#e8f4fb] text-[11px] font-bold text-[#026f9b]">{initials(c.title)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-slate-900">{c.title}</span><span className="block truncate text-[11.5px] text-slate-500">{c.last || c.subtitle}</span></span>
              </button></li>
            ))}</ul>
            {cur && <ChatPane key={key(cur)} c={cur} changed={(id) => { setPick(id); r.reload(); }} />}
          </div>
        ))}</Loaded>
        <Note>Don&apos;t share card or bank details in chat. The school can review reported messages.</Note>
      </div>
    </>
  );
}
function ChatPane({ c, changed }: { c: Chat; changed: (id: string) => void }) {
  const r = useGet<{ messages: Line[] }>(c.id ? `/parent/chats/${c.id}/messages` : null);
  const [text, setText] = useState("");
  const act = useAction(() => undefined);
  const end = useRef<HTMLDivElement>(null);
  const count = r.data?.messages.length ?? 0;
  useEffect(() => { const el = end.current; if (el) el.scrollTop = el.scrollHeight; }, [count]);
  const send = () => act.run(async () => { const x = await schoolFetch<{ thread_id: string }>("/parent/chats/messages", json("POST", c.id ? { thread_id: c.id, body: text } : { teacher_id: c.teacher_id, body: text })); setText(""); if (c.id) r.reload(); changed(x.thread_id); });
  return (
    <div className="flex min-h-[24rem] flex-col">
      <div className="border-b border-slate-100 px-4 py-2.5"><p className="text-[13px] font-bold text-slate-900">{c.title}</p><p className="text-[11.5px] text-slate-500">{c.subtitle}</p></div>
      <div ref={end} className="max-h-[26rem] flex-1 space-y-2.5 overflow-y-auto bg-slate-50 p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ErrorBanner message={r.error || act.error} />
        {!count && !r.loading && <p className="py-8 text-center text-[13px] text-slate-400">No messages yet.</p>}
        {r.data?.messages.map((m) => <Bubble key={m.id} mine={m.mine} body={m.body || m.file} foot={`${m.mine ? "" : `${m.from} · `}${when(m.at)}`} />)}
      </div>
      <form className="flex gap-2 border-t border-slate-100 p-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send(); }}>
        <input aria-label="Message" maxLength={2000} placeholder={c.group ? "Class group: teachers post here" : "Write a message…"} className={field} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className={bluePill} disabled={act.busy || !text.trim()}>Send</button>
      </form>
    </div>
  );
}
export function SharedFiles() {
  const r = useGet<{ items: { id: string; file: string; by: string; in: string; at: string }[] }>("/parent/chats/files");
  return (
    <>
      <Head title="Shared Files" subtitle="Every file named in your chats and groups." />
      <Loaded r={r}>{(d) => (
        <>
          <DataTable title="Shared files" sub={`${d.items.length} files`} name="shared-files" search head={[{ h: "File" }, { h: "Shared by" }, { h: "In" }, { h: "Date" }]} empty="No files have been shared yet."
            rows={d.items.map((f) => row([f.file, f.by, f.in, f.at], [bold(f.file), f.by, f.in, when(f.at)]))} />
          {!!d.items.length && <Note>The app records each file&apos;s name; ask the teacher for the file itself.</Note>}
        </>
      )}</Loaded>
    </>
  );
}

// ═════════════ surveys ═════════════
interface Survey { id: string; title: string; anonymous: boolean; closes_on: string; status: string }
interface Form { id: string; title: string; anonymous: boolean; closed: boolean; questions: { id: string; text: string; kind: string; options: string[] }[]; results: { text: string; summary: string }[] | null }
export function Surveys() {
  const r = useGet<{ items: Survey[] }>("/parent/surveys");
  const [open, setOpen] = useState("");
  return (
    <>
      <Head title="Open Surveys" subtitle="Surveys from the school." />
      <Loaded r={r}>{(d) => (
        <DataTable title="Surveys for you" sub={`${d.items.length} surveys`} name="surveys" search head={[{ h: "Survey" }, { h: "Closes" }, { h: "Anonymous" }, { h: "Status" }]} empty="No surveys for parents right now."
          rows={d.items.map((s) => row([s.title, s.closes_on, s.anonymous ? "Yes" : "No", s.status], [bold(s.title), dmy(s.closes_on), s.anonymous ? "Yes" : "No", <Status key="s" value={s.status} />],
            s.status === "Open" ? <button type="button" className={bluePill} onClick={() => setOpen(s.id)}>Answer now</button> : s.status === "Closed survey" ? <button type="button" className={pill} onClick={() => setOpen(s.id)}>See results</button> : undefined))} />
      )}</Loaded>
      {open && <SurveyDialog id={open} close={() => setOpen("")} done={() => { setOpen(""); r.reload(); }} />}
    </>
  );
}
function SurveyDialog({ id, close, done }: { id: string; close: () => void; done: () => void }) {
  const r = useGet<Form>(`/parent/surveys/${id}`);
  const [a, setA] = useState<Record<string, string>>({});
  const act = useAction(done);
  const f = r.data;
  const send = () => act.run(() => schoolFetch(`/parent/surveys/${id}`, json("POST", { answers: (f?.questions ?? []).filter((q) => a[q.id]).map((q) => ({ question_id: q.id, ...(q.kind === "Rating 1 – 5" ? { rating: Number(a[q.id]) } : q.kind === "Multiple choice" ? { choice: a[q.id] } : { text: a[q.id] }) })) })));
  return (
    <Modal open title={f?.title ?? "Survey"} onClose={close}>
      <ErrorBanner message={r.error || act.error} />
      {!f ? <p className="py-6 text-center text-sm text-slate-400">Loading…</p> : f.closed ? (
        !f.results?.length ? <p className="text-[13px] text-slate-600">Results are shown when at least five people have answered.</p> : <ul className="space-y-3">{f.results.map((x) => <li key={x.text}><p className="text-[13px] font-semibold text-slate-900">{x.text}</p><p className="text-[12.5px] text-slate-600">{x.summary}</p></li>)}</ul>
      ) : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {f.questions.map((q) => (
            <fieldset key={q.id}><legend className="mb-1.5 text-[13px] font-semibold text-slate-900">{q.text}</legend>
              {q.kind === "Written answer" ? <textarea aria-label={q.text} maxLength={1000} className={`${field} min-h-16`} value={a[q.id] ?? ""} onChange={(e) => setA({ ...a, [q.id]: e.target.value })} />
                : <div className="flex flex-wrap gap-2">{(q.kind === "Rating 1 – 5" ? ["1", "2", "3", "4", "5"] : q.options).map((o) => <label key={o} className={`cursor-pointer rounded-full border px-3 py-1 text-[12.5px] ${a[q.id] === o ? "border-[#026f9b] bg-[#dceff9]" : "border-slate-200"}`}><input type="radio" required name={q.id} className="sr-only" checked={a[q.id] === o} onChange={() => setA({ ...a, [q.id]: o })} />{o}</label>)}</div>}
            </fieldset>
          ))}
          <p className="text-[12px] text-slate-500">{f.anonymous ? "Your name is not saved with the answers." : "The school can see your name with these answers."}</p>
          <div className="flex justify-end"><button type="submit" className={bluePill} disabled={act.busy || !f.questions.length}>Send answers</button></div>
        </form>
      )}
    </Modal>
  );
}
