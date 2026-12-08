"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { armPrint, downloadCsv } from "@/components/admin/csv";
import { ErrorBanner, Modal, inputCls } from "@/components/admin/ui";
import { Head, whiteBtn } from "../../teacher/t/head";
import { downloadIcs } from "../../teacher/t/cal-pages";
import { useParent } from "../context";
import { ChildBar, DataTable, Empty, Loaded, Note, Pairs, Status, Tiles, bluePill, bold, dmy, pill, row, useChildPath, useGet } from "./kit";
import { sendFile } from "./send-file";
import { SearchSelect } from "@/components/ui/search-select";
import { Toast, useFlash } from "@/components/admin/toast";

const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(todayIso())) / 86400000);
const inDays = (iso: string) => { const n = daysTo(iso); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n > 0 ? `${n} days` : `${-n} days ago`; };

// ═════════════ homework and projects ═════════════
interface Work { id: string; title: string; instructions: string; subject: string; teacher: string; given_on: string; due_on: string; status: string; marks: number | null; max_marks: number; feedback: string; files?: string[]; type: "Homework" | "Assignment" | "Project"; done_on: string }
interface All { can_mark: boolean; homework: Work[]; assignments: Work[] }
const useWork = () => useGet<All>(useChildPath("/parent/work"));
const HANDED = ["Submitted", "Checked", "Late"];
const state = (w: Work) => (HANDED.includes(w.status) ? w.status : w.done_on ? "Done" : w.status);
const open = (w: Work) => !HANDED.includes(w.status) && !w.done_on;
const marks = (w: Work) => (w.marks === null ? "—" : `${w.marks} / ${w.max_marks}`);

function Details({ w, close }: { w: Work; close: () => void }) {
  return (
    <Modal open title={w.title} onClose={close}>
      <p className="mb-2 text-[12.5px] text-slate-500">{[w.subject, w.teacher, `due ${dmy(w.due_on)}`, `${w.max_marks} marks`].filter(Boolean).join(" · ")}</p>
      <p className="whitespace-pre-wrap text-[13px] text-slate-900">{w.instructions || "No further instructions."}</p>
      {!!w.files?.length && <p className="mt-2 text-[12.5px] text-slate-600">Files named by the teacher: {w.files.join(", ")}</p>}
      {w.feedback && <p className="mt-3 text-[13px]"><b>Teacher&apos;s feedback:</b> {w.feedback}</p>}
      <div className="mt-3"><Status value={state(w)} /></div>
    </Modal>
  );
}

export function DailyHomework() {
  const { child } = useParent();
  const r = useWork();
  const [view, setView] = useState<Work | null>(null);
  const act = useAction(r.reload);
  return (
    <>
      <Head title="Daily Homework" subtitle={`Homework set for ${child?.first_name ?? "your child"}. Tick it off together when it's done.`} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => {
          const todo = d.homework.filter((w) => open(w) && w.status === "Pending");
          const tomorrow = todo.filter((w) => daysTo(w.due_on) === 1);
          const done = d.homework.filter((w) => w.done_on && daysTo(w.done_on) > -7).length;
          return (
            <>
              <Tiles items={[{ label: "Pending", value: todo.length, sub: "To finish", tone: "amber" }, { label: "Due tomorrow", value: tomorrow.length, sub: tomorrow[0] ? dmy(tomorrow[0].due_on) : undefined, tone: "amber" }, { label: "Done this week", value: done, tone: "green" }]} />
              <DataTable title={`Daily homework · ${child?.first_name ?? ""}`} sub={`${d.homework.length} homework`} name="daily-homework" search head={[{ h: "Given" }, { h: "Subject" }, { h: "Homework" }, { h: "Due" }, { h: "Status" }]} empty="No homework yet."
                rows={d.homework.map((w) => row([w.given_on, w.subject, w.title, w.due_on, state(w)], [dmy(w.given_on), bold(w.subject), w.title, dmy(w.due_on), <Status key="s" value={state(w)} />],
                  <span className="flex justify-end gap-1.5">{open(w) && d.can_mark && <button type="button" className={pill} disabled={act.busy} onClick={() => void act.run(() => schoolFetch("/parent/work/done", json("POST", { student_id: child?.id, homework_id: w.id })))}>Mark done</button>}<button type="button" className={pill} onClick={() => setView(w)}>View details</button></span>))} />
            </>
          );
        }}</Loaded>
      </div>
      {view && <Details w={view} close={() => setView(null)} />}
    </>
  );
}

export function SubmissionStatus() {
  const { child } = useParent();
  const r = useWork();
  const [view, setView] = useState<Work | null>(null);
  return (
    <>
      <Head title="Assignment Submission Status" subtitle={`Whether ${child?.first_name ?? "your child"}'s assignments have been handed in, and the marks.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => { const list = d.assignments.filter((w) => w.type === "Assignment"); return (
          <DataTable title="Assignment submission status" sub={`${list.length} assignments`} name="assignment-status" search head={[{ h: "Subject" }, { h: "Assignment" }, { h: "Due" }, { h: "Status" }, { h: "Marks" }, { h: "Teacher's feedback" }]} empty="No assignments yet."
            rows={list.map((w) => row([w.subject, w.title, w.due_on, w.status, w.marks ?? "—", w.feedback], [bold(w.subject), w.title, dmy(w.due_on), <Status key="s" value={w.status} />, marks(w), w.feedback || "—"], <button type="button" className={pill} onClick={() => setView(w)}>View details</button>))} />
        ); }}</Loaded>
      </div>
      {view && <Details w={view} close={() => setView(null)} />}
    </>
  );
}

export function SubmitWork() {
  const { child } = useParent();
  const r = useWork();
  const act = useAction(r.reload);
  const [done, setDone] = useFlash("");
  const upload = (w: Work, file: File) => act.run(async () => {
    setDone("");
    await sendFile(`/parent/work/${w.type === "Homework" ? "homework" : "assignment"}/${w.id}/file?child=${child?.id}`, file);
    setDone(`${file.name} handed in for "${w.title}".`);
  });
  const waiting = (w: Work) => ["Pending", "Not submitted", "Reassessment"].includes(w.status);
  return (
    <>
      <Head title="Submit Work" subtitle={`Hand in ${child?.first_name ?? "your child"}'s homework, assignments and projects. Upload a photo or file of the finished work.`} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        {done && <Toast>{done}</Toast>}
        <Loaded r={r}>{(d) => {
          const all = [...d.homework, ...d.assignments].sort((a, b) => b.due_on.localeCompare(a.due_on));
          const todo = all.filter(waiting);
          const soon = [...todo].filter((w) => daysTo(w.due_on) >= 0).sort((a, b) => a.due_on.localeCompare(b.due_on))[0];
          return (
            <>
              <Tiles items={[{ label: "To submit", value: todo.length, sub: "Not handed in yet" }, { label: "Handed in", value: all.filter((w) => HANDED.includes(w.status)).length, sub: "So far" }, { label: "Due soonest", value: soon ? dmy(soon.due_on) : "—", tone: "amber" }]} />
              <DataTable title={`Submit work · ${child?.first_name ?? ""}`} sub={`${all.length} items`} name="submit-work" search head={[{ h: "Subject" }, { h: "Work" }, { h: "Type" }, { h: "Due" }, { h: "Status" }]} empty="No work has been set."
                rows={all.map((w) => row([w.subject, w.title, w.type, w.due_on, state(w)], [bold(w.subject), w.title, <Status key="t" value={w.type} />, dmy(w.due_on), <Status key="s" value={state(w)} />],
                  waiting(w) ? <label className={`${bluePill} inline-block cursor-pointer ${act.busy ? "opacity-60" : ""}`}>Upload work<input type="file" className="sr-only" accept="application/pdf,image/png,image/jpeg" disabled={act.busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(w, f); }} /></label> : undefined))} />
              <Note>Photos of notebook pages are fine: PDF, JPG or PNG up to 5 MB.</Note>
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

export function Projects() {
  const { child } = useParent();
  const r = useWork();
  const brief = (w: Work) => { armPrint(); downloadCsv(`project-${w.title}`, ["Item", "Details"], [["Project", w.title], ["Subject", w.subject], ["Teacher", w.teacher], ["Given on", dmy(w.given_on)], ["Due", dmy(w.due_on)], ["Marks out of", String(w.max_marks)], ["Details", w.instructions || "—"]]); };
  return (
    <>
      <Head title="Project Details" subtitle={`Projects ${child?.first_name ?? "your child"} is working on.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => { const list = d.assignments.filter((w) => w.type === "Project"); return !list.length ? <Empty>No projects have been set.</Empty> : (
          <div className="grid gap-4 lg:grid-cols-2">{list.map((w) => (
            <Panel key={w.id} title={w.title} sub={w.subject} right={<button type="button" className={pill} onClick={() => brief(w)}>Download brief</button>}>
              <div className="p-4"><Pairs rows={[["Given on", dmy(w.given_on)], ["Due", `${dmy(w.due_on)} · ${daysTo(w.due_on) < 0 ? "past" : `${daysTo(w.due_on)} days left`}`], ["Status", <Status key="s" value={w.status} />], ["Details", w.instructions || "—"], ...(w.marks === null ? [] : [["Marks", marks(w)] as [string, string]]), ...(w.feedback ? [["Feedback", w.feedback] as [string, string]] : [])]} /></div>
            </Panel>
          ))}</div>
        ); }}</Loaded>
      </div>
    </>
  );
}

export function DueDates() {
  const { child } = useParent();
  const r = useWork();
  return (
    <>
      <Head title="Due Dates" subtitle={`Everything ${child?.first_name ?? "your child"} has to hand in, soonest first.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => { const list = [...d.homework, ...d.assignments].filter((w) => open(w) && daysTo(w.due_on) >= 0).sort((a, b) => a.due_on.localeCompare(b.due_on)); return (
          <DataTable title="Due dates" sub={`${list.length} items`} name="due-dates" search head={[{ h: "Due" }, { h: "In" }, { h: "Type" }, { h: "Subject" }, { h: "Work" }]} empty="Nothing is waiting to be handed in."
            rows={list.map((w) => row([w.due_on, daysTo(w.due_on), w.type, w.subject, w.title], [bold(dmy(w.due_on)), inDays(w.due_on), <Status key="t" value={w.type} />, bold(w.subject), w.title]))} />
        ); }}</Loaded>
      </div>
    </>
  );
}

// ═════════════ online learning ═════════════
interface Online {
  classes: { id: string; name: string; date: string; time: string; minutes: number; platform: string; link: string; status: string; teacher: string }[];
  materials: { id: string; title: string; kind: string; subject: string; chapter: string; files: string[]; url: string; size: string; date: string }[];
  tests: { id: string; name: string; subject: string; questions: number; minutes: number; status: string; opens_on: string; score: number | null }[];
}
const useOnline = () => useGet<Online>(useChildPath("/parent/online"));
const remind = (id: string, title: string, date: string, note: string) => downloadIcs([{ id, title, event_date: date, end_date: null, kind: "Event", note }]);
const classState = (c: Online["classes"][number]) => {
  if (c.status !== "Scheduled") return c.status;
  const start = Date.parse(`${c.date}T${c.time || "00:00"}:00+05:30`); const now = Date.now();
  return now < start ? "Upcoming" : now <= start + c.minutes * 60000 ? "Live now" : "Completed";
};
const Link = ({ href, label, main = false }: { href: string; label: string; main?: boolean }) => <a href={href} target="_blank" rel="noopener noreferrer" className={main ? `${bluePill} inline-block` : `${pill} inline-block`}>{label}</a>;

export function OnlineClasses() {
  const { child } = useParent();
  const r = useOnline();
  return (
    <>
      <Head title="Online Classes" subtitle={`Live online classes for ${child?.first_name ?? "your child"}. Join from this device at the class time.`} action={<button type="button" className={whiteBtn} onClick={r.reload}>Refresh</button>} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => <DataTable title={`Online classes · ${child?.first_name ?? ""}`} sub={`${d.classes.length} classes`} name="online-classes" search head={[{ h: "Topic" }, { h: "Teacher" }, { h: "When" }, { h: "Platform" }, { h: "Status" }]} empty="No online classes yet."
          rows={d.classes.map((c) => { const s = classState(c); return row([c.name, c.teacher, `${c.date} ${c.time}`, c.platform, s], [bold(c.name), c.teacher || "—", `${dmy(c.date)} · ${c.time}`, c.platform, <Status key="s" value={s} />],
            s === "Live now" && c.link ? <Link href={c.link} label="Join now" main /> : s === "Upcoming" ? <button type="button" className={pill} onClick={() => remind(c.id, c.name, c.date, `${c.time} · ${c.platform}`)}>Remind me</button> : undefined); })} />}</Loaded>
      </div>
    </>
  );
}

export function OnlineTests() {
  const { child } = useParent();
  const r = useOnline();
  return (
    <>
      <Head title="Online Tests" subtitle={`Online tests for ${child?.first_name ?? "your child"}. A test opens on its date; scores appear once it is submitted.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => {
          const stateOf = (t: Online["tests"][number]) => (t.score !== null ? "Completed" : t.opens_on && t.opens_on > todayIso() ? "Upcoming" : t.status === "Open" ? "Available now" : t.status);
          const scored = d.tests.filter((t) => t.score !== null);
          return (
            <>
              <Tiles items={[{ label: "Available now", value: d.tests.filter((t) => stateOf(t) === "Available now").length, sub: "Can be taken today", tone: "green" }, { label: "Upcoming", value: d.tests.filter((t) => stateOf(t) === "Upcoming").length, sub: "Scheduled" }, { label: "Average score", value: scored.length ? `${Math.round(scored.reduce((n, t) => n + Number(t.score), 0) / scored.length)}%` : "—", sub: `${scored.length} tests done` }]} />
              <DataTable title={`Online tests · ${child?.first_name ?? ""}`} sub={`${d.tests.length} tests`} name="online-tests" search head={[{ h: "Subject" }, { h: "Test" }, { h: "Date" }, { h: "Duration" }, { h: "Questions" }, { h: "Status" }, { h: "Score" }]} empty="No online tests yet."
                rows={d.tests.map((t) => { const s = stateOf(t); return row([t.subject, t.name, t.opens_on, t.minutes, t.questions, s, t.score ?? "—"], [bold(t.subject), t.name, t.opens_on ? dmy(t.opens_on) : "—", `${t.minutes} min`, t.questions, <Status key="s" value={s} />, t.score === null ? "—" : `${t.score}%`],
                  s === "Upcoming" ? <button type="button" className={pill} onClick={() => remind(t.id, t.name, t.opens_on, `${t.subject} · ${t.minutes} min`)}>Remind me</button> : undefined); })} />
              {d.tests.some((t) => stateOf(t) === "Available now") && <Note>Your child takes the test in class or on the platform the teacher names; it can&apos;t be taken from the parent portal.</Note>}
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

export function StudyMaterials() {
  const { child } = useParent();
  const r = useOnline();
  const [subject, setSubject] = useState("");
  return (
    <>
      <Head title="Study Materials" subtitle={`Notes, worksheets, videos and links ${child?.first_name ?? "your child"}'s teachers have shared.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => {
          const subjects = [...new Set(d.materials.map((m) => m.subject).filter(Boolean))].sort();
          const list = d.materials.filter((m) => !subject || m.subject === subject);
          return (
            <>
              <DataTable title={`Study materials · ${child?.first_name ?? ""}`} sub={`${list.length} materials`} name="study-materials" search head={[{ h: "Title" }, { h: "Subject" }, { h: "Type" }, { h: "Shared" }, { h: "Size" }]} empty="Nothing has been shared yet."
                extra={<SearchSelect aria-label="Subject" className={`${inputCls} !w-40 !py-1 text-[12px]`} value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</SearchSelect>}
                rows={list.map((m) => row([m.title, m.subject, m.kind, m.date, m.size], [bold(m.title), m.subject || "—", <Status key="k" value={m.kind} />, dmy(m.date), m.size || (m.files.join(", ") || "—")],
                  m.url ? <Link href={m.url} label={/video/i.test(m.kind) ? "Watch" : "Open link"} /> : undefined))} />
              {list.some((m) => !m.url) && <Note>For items without a link, the app records only the file&apos;s name; ask the teacher for the file.</Note>}
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}
