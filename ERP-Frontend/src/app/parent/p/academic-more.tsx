"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { armPrint, downloadCsv } from "@/components/admin/csv";
import { ErrorBanner, inputCls } from "@/components/admin/ui";
import { Head, whiteBtn } from "../../teacher/t/head";
import { useParent } from "../context";
import { ChildBar, DataTable, Empty, Loaded, Note, Select, Status, Tiles, bluePill, bold, dm, dmy, inr, row, useChildPath, useGet } from "./kit";

const sub = "text-[13px] font-bold text-slate-900";
/** Bars on a 0–100 scale; `mark` draws the comparison tick. */
export function PctBars({ rows }: { rows: { label: string; pct: number | null; mark?: number | null; warn?: boolean }[] }) {
  if (!rows.length) return <p className="p-6 text-center text-sm text-slate-400">Nothing to show yet.</p>;
  return (
    <ul className="space-y-2 px-5 py-4">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(6rem,10rem)_1fr_3.5rem] items-center gap-3 text-[12.5px]">
          <span className="text-slate-800">{r.label}</span>
          <span className="relative h-2 rounded-full border border-[#c0e4f3] bg-[#f3f9fd]">
            <span className={`block h-full rounded-full ${r.warn ? "bg-[#8a5a0b]" : "bg-[#41afda]"}`} style={{ width: `${Math.min(100, Math.max(0, r.pct ?? 0))}%` }} />
            {r.mark != null && <span title={`School average ${r.mark}%`} className="absolute -top-0.5 h-3 w-0.5 bg-slate-500" style={{ left: `${Math.min(100, r.mark)}%` }} />}
          </span>
          <span className="text-right tabular-nums text-slate-800">{r.pct === null ? "—" : `${r.pct}%`}</span>
        </li>
      ))}
    </ul>
  );
}

// ═════════════ holistic progress card ═════════════
interface Holistic { domains: string[]; student: { name: string; first_name: string; class_label: string }; items: { term: string; domains: Record<string, string>; comment: string; reflection: string; note: string; can_write: boolean }[] }
const LEVEL: Record<string, number> = { Beginner: 33, Proficient: 67, Advanced: 100 };
export function HolisticCard() {
  const r = useGet<Holistic>(useChildPath("/parent/academics/records?tab=holistic"));
  const first = r.data?.student.first_name ?? "your child";
  return (
    <>
      <Head title="Holistic Progress Card" subtitle={`${first}'s holistic progress card under NEP 2020: six domains of growth, the teacher's comment, ${first}'s own reflection and yours.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => (!d.items.length ? <Empty>The class teacher has not filled in the holistic progress card yet.</Empty> : <HolisticBody d={d} reload={r.reload} />)}</Loaded>
      </div>
    </>
  );
}
function HolisticBody({ d, reload }: { d: Holistic; reload: () => void }) {
  const { child } = useParent();
  const [term, setTerm] = useState("");
  const c = d.items.find((x) => x.term === term) ?? d.items[d.items.length - 1];
  const [note, setNote] = useState<string | null>(null);
  const [done, setDone] = useState("");
  const act = useAction(reload);
  return (
    <>
      {d.items.length > 1 && <Select label="Term" value={c.term} onChange={(t) => { setTerm(t); setNote(null); setDone(""); }} options={d.items.map((x) => [x.term, x.term])} />}
      <Panel title={`Holistic progress card · ${c.term}`} sub={`${d.student.name} · ${d.student.class_label}`}>
        <ul className="divide-y divide-slate-100 px-5 pt-2">
          {d.domains.map((x) => { const v = c.domains[x]; return (
            <li key={x} className="grid grid-cols-1 items-center gap-2 py-2.5 sm:grid-cols-[1fr_8rem_2fr]">
              <span className={sub}>{x}</span>
              <span>{v ? <Status value={v} /> : "—"}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-[#026f9b]" style={{ width: `${LEVEL[v] ?? 0}%` }} /></span>
            </li>
          ); })}
        </ul>
        <dl className="space-y-3 px-5 py-4 text-[13px]">
          {([["Teacher", c.comment], [`${d.student.first_name}'s reflection`, c.reflection], ["Parent's observation", c.note]] as const).map(([k, v]) => <div key={k}><dt className={sub}>{k}</dt><dd className="mt-0.5 text-slate-600">{v || "Not added yet."}</dd></div>)}
        </dl>
      </Panel>
      {c.can_write && (
        <form onSubmit={(e) => { e.preventDefault(); setDone(""); void act.run(async () => { await schoolFetch("/parent/academics/holistic", json("PUT", { student_id: child?.id, term: c.term, note: note ?? c.note })); setNote(null); setDone("Saved."); }); }}>
          <Panel title="Your observation at home">
            <ErrorBanner message={act.error} />
            <label className="block px-5 py-4 text-[12.5px] font-medium text-slate-900">What have you noticed this term?<textarea className={`${inputCls} mt-1 min-h-24`} maxLength={1000} value={note ?? c.note} onChange={(e) => { setNote(e.target.value); setDone(""); }} /></label>
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-5 py-3">{done && <span role="status" className="mr-auto text-[13px] font-semibold text-emerald-700">{done}</span>}<button type="submit" className={bluePill} disabled={act.busy}>Save</button></div>
          </Panel>
        </form>
      )}
    </>
  );
}

// ═════════════ exam seat ═════════════
interface Seat { exams: { id: string; name: string }[]; exam: { id: string; name: string } | null; code?: string; items: { date: string; subject: string; room: string; seat: string; next_to: string }[] }
export function ExamSeat() {
  const { child } = useParent();
  const [exam, setExam] = useState("");
  const r = useGet<Seat>(useChildPath(`/parent/academics/records?tab=seat${exam ? `&exam=${exam}` : ""}`));
  const d = r.data;
  return (
    <>
      <Head title="Exam Seat" subtitle={`Where ${child?.first_name ?? "your child"} sits for each paper${d?.exam ? ` of the ${d.exam.name}` : ""}. Carry the hall ticket.`} />
      <div className="space-y-4">
        <ChildBar>{d && d.exams.length > 1 && <Select label="Exam" value={d.exam?.id ?? ""} onChange={setExam} options={d.exams.map((e) => [e.id, e.name])} />}</ChildBar>
        <Loaded r={r}>{(s) => (!s.exam ? <Empty>No exam is scheduled for this class yet.</Empty> : (
          <DataTable title={`Exam seats${s.code ? ` · ${s.code}` : ""}`} sub={`${s.items.length} papers`} name="exam-seats" head={[{ h: "Date" }, { h: "Paper" }, { h: "Room" }, { h: "Seat" }, { h: "Sitting next to" }]} empty="No seat has been allotted yet."
            rows={s.items.map((p) => row([p.date, p.subject, p.room, p.seat, p.next_to], [dmy(p.date), bold(p.subject), bold(p.room), p.seat, p.next_to]))} />
        ))}</Loaded>
      </div>
    </>
  );
}

// ═════════════ syllabus ═════════════
interface Syl { subjects: { name: string; chapters: number; completed: number; pct: number }[]; chapters: { id: string; subject: string; chapter: string; status: string }[]; next_exam: { name: string; starts_on: string } | null }
export function SubjectProgress() {
  const { child } = useParent();
  const r = useGet<Syl>(useChildPath("/parent/academics/syllabus"));
  const [subject, setSubject] = useState("");
  return (
    <>
      <Head title="Subject Progress" subtitle={`Which chapters ${child?.first_name ?? "your child"}'s teachers have finished, what's being taught now and what comes next. Use it to plan revision at home.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => {
          if (!d.chapters.length) return <Empty>The syllabus has not been entered for this class yet.</Empty>;
          const done = d.chapters.filter((c) => c.status === "Completed").length;
          const now = d.chapters.find((c) => c.status === "In progress");
          const cur = d.subjects.find((s) => s.name === subject) ?? d.subjects[0];
          const mine = d.chapters.filter((c) => c.subject === cur.name);
          return (
            <>
              <Tiles items={[
                { label: "Syllabus covered", value: `${Math.round((done / d.chapters.length) * 100)}%`, sub: `${done} of ${d.chapters.length} chapters`, tone: "amber" },
                { label: "Being taught now", value: now?.chapter ?? "—", sub: now?.subject },
                { label: d.next_exam?.name ?? "Next exam", value: d.next_exam ? `From ${dm(d.next_exam.starts_on)}` : "—", sub: d.next_exam ? "Chapters done by then are tested" : "Not scheduled yet" },
              ]} />
              <Panel title="Progress by subject" sub="% of chapters done"><PctBars rows={d.subjects.map((s) => ({ label: s.name, pct: s.pct }))} /></Panel>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5"><Select label="Subject" value={cur.name} onChange={setSubject} options={d.subjects.map((s) => [s.name, s.name])} /><p className="ml-auto pr-1 text-[11.5px] text-slate-500">{cur.name} · {cur.completed} of {cur.chapters} chapters done</p></div>
              <DataTable title="Chapters" sub={`${mine.length} chapters`} name="chapters" head={[{ h: "No." }, { h: "Chapter" }, { h: "Status" }]} rows={mine.map((c, i) => row([i + 1, c.chapter, c.status], [i + 1, bold(c.chapter), <Status key="s" value={c.status} />]))} />
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

interface Subs { school: string; board: string; children: { id: string; name: string; class_label: string; grade: string; subjects: { name: string; type: string; covers: string }[] }[] }
export function SubjectsThisYear() {
  const { me } = useParent();
  const r = useGet<Subs>("/parent/academics/subjects");
  const names = me.children.map((c) => c.first_name).join(" and ");
  return (
    <>
      <Head title="Subjects This Year" subtitle={`What ${names || "your children"} ${me.children.length === 1 ? "studies" : "study"} this year${r.data?.board ? ` under ${r.data.board}` : ""}.`} />
      <div className="space-y-4">
        <Loaded r={r}>{(d) => (
          <>
            {d.board && <p className="px-3 text-[13px] text-slate-600">{d.school} follows <b className="text-slate-900">{d.board}</b>.</p>}
            {d.children.map((c) => <DataTable key={c.id} title={`${c.name} · ${c.class_label}`} sub={c.grade} head={[{ h: "Subject" }, { h: "Type" }, { h: "What it covers" }]} empty="The school has not listed this class's subjects yet."
              rows={c.subjects.map((s) => row([s.name, s.type, s.covers], [bold(s.name), <Status key="t" value={s.type} />, s.covers || "—"]))} />)}
          </>
        )}</Loaded>
      </div>
    </>
  );
}

// ═════════════ class timetable ═════════════
interface Tt { published: boolean; class_teacher: string; periods: { id: string; label: string; starts: string; ends: string; kind: string }[]; slots: { day: number; period_id: string; subject: string; teacher: string }[]; substitutions: { period_id: string; subject: string; teacher: string }[] }
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekdayNow = () => { const d = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })).getUTCDay(); return d === 0 ? 1 : d; };
const useTimetable = () => useGet<Tt>(useChildPath("/parent/academics/timetable"));
const daysOf = (t: Tt) => DAYS.filter((_, i) => i < 5 || t.slots.some((s) => s.day === i + 1));
const notPublished = <Empty>The timetable for this class has not been published yet.</Empty>;

export function DailyTimetable() {
  const { child } = useParent();
  const r = useTimetable();
  const [pick, setPick] = useState(0);
  return (
    <>
      <Head title="Daily" subtitle={`${child?.first_name ?? "Your child"}'s class timetable for ${child?.class_label ?? ""}. Tap a day to see its periods.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(t) => {
          if (!t.published) return notPublished;
          const days = daysOf(t); const today = weekdayNow(); const day = pick || Math.min(today, days.length);
          const rows = t.periods.map((p) => {
            const s = t.slots.find((x) => x.day === day && x.period_id === p.id);
            const cover = day === today ? t.substitutions.find((x) => x.period_id === p.id) : undefined;
            const brk = p.kind === "Break";
            const subject = brk ? p.label : cover?.subject || s?.subject || "—";
            const teacher = brk ? "" : cover ? `${cover.teacher} (covering)` : s?.teacher || "—";
            return row([brk ? "—" : p.label, `${p.starts} – ${p.ends}`, subject, teacher], [brk ? "—" : bold(p.label), `${p.starts} – ${p.ends}`, brk ? <Status key="b" value={subject} /> : bold(subject), teacher]);
          });
          return (
            <>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{days.map((d, i) => <button key={d} type="button" aria-pressed={day === i + 1} onClick={() => setPick(i + 1)} className={`min-h-[3.5rem] rounded-xl border px-2 py-2 text-[13px] font-bold ${day === i + 1 ? "border-[#026f9b] bg-[#dceff9] text-slate-900" : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"}`}>{d.slice(0, 3)}{today === i + 1 && <span className="block text-[11px] font-semibold text-[#026f9b]">Today</span>}</button>)}</div>
              <DataTable title={`${days[day - 1]} · ${child?.class_label ?? ""}`} sub={`${rows.length} periods`} name="daily-timetable" head={[{ h: "Period" }, { h: "Time" }, { h: "Subject" }, { h: "Teacher" }]} empty="No periods on this day." rows={rows} />
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

export function WeeklyTimetable() {
  const { child } = useParent();
  const r = useTimetable();
  const t0 = r.data;
  const grid = (t: Tt) => t.periods.map((p) => [`${p.label} ${p.starts}`, ...daysOf(t).map((_, i) => (p.kind === "Break" ? p.label : t.slots.find((s) => s.day === i + 1 && s.period_id === p.id)?.subject ?? "—"))]);
  return (
    <>
      <Head title="Weekly" subtitle={`The whole week for ${child?.class_label ?? "your child's class"}. Today's column is highlighted.`} action={t0?.published ? <button type="button" className={whiteBtn} onClick={() => { armPrint(); downloadCsv("weekly-timetable", ["Time", ...daysOf(t0)], grid(t0)); }}>Download</button> : undefined} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(t) => {
          if (!t.published) return notPublished;
          const days = daysOf(t); const today = weekdayNow();
          return (
            <Panel title="Weekly timetable" sub={child?.class_label}>
              <div className="overflow-x-auto"><table className="w-full min-w-[40rem] text-[12px]">
                <thead className="bg-[#f3f9fd] text-[10.5px] uppercase text-slate-500"><tr><th className="px-3 py-2 text-left font-semibold">Time</th>{days.map((d, i) => <th key={d} className={`px-3 py-2 text-center font-semibold ${today === i + 1 ? "bg-[#dceff9] text-[#026f9b]" : ""}`}>{d.slice(0, 3)}</th>)}</tr></thead>
                <tbody className="divide-y divide-slate-100">{t.periods.map((p) => <tr key={p.id}>
                  <th scope="row" className="whitespace-nowrap px-3 py-2.5 text-left font-normal text-slate-600">{p.kind === "Break" ? p.starts : <><b className="text-slate-900">{p.label}</b> {p.starts}</>}</th>
                  {p.kind === "Break" ? <td colSpan={days.length} className="bg-slate-50 px-3 py-2.5 text-center text-slate-500">{p.label}</td> : days.map((d, i) => <td key={d} className={`px-3 py-2.5 text-center text-slate-900 ${today === i + 1 ? "bg-[#f3f9fd]" : ""}`}>{t.slots.find((s) => s.day === i + 1 && s.period_id === p.id)?.subject || "—"}</td>)}
                </tr>)}</tbody>
              </table></div>
            </Panel>
          );
        }}</Loaded>
      </div>
    </>
  );
}

// ═════════════ competitive preparation ═════════════
interface Comp { programmes: { id: string; name: string; exams: string; schedule: string; mentor: string }[]; tests: { id: string; name: string; date: string; programme: string; score: number }[]; chapters: { chapter: string; accuracy: number; school: number | null }[]; percentile: number | null; registrations: { id: string; exam: string; exam_date: string; fee: number; status: string }[] }
export function Competitive() {
  const { child } = useParent();
  const r = useGet<Comp>(useChildPath("/parent/academics/competitive"));
  return (
    <>
      <Head title="Readiness and Exams" subtitle={`How ${child?.first_name ?? "your child"} is doing in mock tests, chapter by chapter, and what to practise next.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => {
          const last = d.tests.slice(0, 3).reverse();
          const trend = last.length > 1 ? last[last.length - 1].score - last[0].score : 0;
          const weak = [...d.chapters].sort((a, b) => a.accuracy - b.accuracy).filter((c) => c.accuracy < 70).slice(0, 3);
          const latest = d.tests[0]?.score;
          return (
            <>
              <Tiles items={[
                { label: last.length === 1 ? "Latest mock" : `Last ${last.length || 3} mocks`, value: last.length ? last.map((t) => `${t.score}%`).join(" → ") : "—", sub: last.length > 1 ? (trend > 0 ? "Improving" : trend < 0 ? "Slipping" : "Steady") : undefined },
                { label: "Percentile", value: d.percentile ?? "—", sub: d.percentile === null ? "Needs five or more test takers" : "In the latest test" },
                { label: "Readiness", value: latest === undefined ? "—" : latest >= 70 ? "On track" : latest >= 50 ? "Building up" : "Needs practice" },
                { label: "Practise next", value: weak[0]?.chapter ?? "—" },
              ]} />
              <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
                <Panel title="Chapter strength" sub="Accuracy · school average marked in grey"><PctBars rows={d.chapters.map((c) => ({ label: c.chapter, pct: c.accuracy, mark: c.school, warn: c.accuracy < 60 }))} /></Panel>
                <Panel title="Practise next">
                  {weak.length ? <ul className="list-inside list-disc space-y-2 px-5 py-4 text-[13px] text-slate-700">{weak.map((c) => <li key={c.chapter}><b className="text-slate-900">{c.chapter}</b>: {c.accuracy}% so far{c.school !== null ? `, school average ${c.school}%` : ""}.</li>)}</ul> : <p className="px-5 py-6 text-center text-[13px] text-slate-400">{d.chapters.length ? "No chapter is below 70%." : "No chapter results yet."}</p>}
                </Panel>
              </div>
              <DataTable title="Exam registrations" sub={`${d.registrations.length} exams`} name="exam-registrations" search head={[{ h: "Exam" }, { h: "Date" }, { h: "Fee" }, { h: "Status" }]} empty="No exam registrations yet." rows={d.registrations.map((x) => row([x.exam, x.exam_date, x.fee, x.status], [bold(x.exam), dmy(x.exam_date), inr(x.fee), <Status key="s" value={x.status} />]))} />
              {!d.programmes.length && <Note>{child?.first_name ?? "Your child"} is not in a preparation programme yet.</Note>}
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}
