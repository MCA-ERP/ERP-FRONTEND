"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, inputCls } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head, whiteBtn } from "../../teacher/t/head";
import { MonthView } from "../../teacher/t/cal-pages";
import { useParent } from "../context";
import { PctBars } from "./academic-more";
import { ChildBar, DataTable, Empty, Lbl, Loaded, Note, Select, Status, Tiles, bluePill, bold, dmy, pill, row, useChildPath, useGet } from "./kit";
import { SearchSelect } from "@/components/ui/search-select";
import { Toast, useFlash } from "@/components/admin/toast";

interface Tally { days: number; present: number; absent: number; late: number; leave: number; pct: number | null }
interface Att {
  year_name: string; year: Tally; months: (Tally & { key: string; label: string })[]; records: { date: string; status: string }[];
  leaves: { id: string; code: string; leave_type: string; from_date: string; to_date: string; days: number; status: string }[];
  min_required: number; class_average: number | null; school_average: number | null; student: { first_name: string; class_label: string };
}
const useAttendance = () => useGet<Att>(useChildPath("/parent/attendance"));
const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
const monthName = (key: string) => new Date(`${key}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const thisMonth = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);

export function DailyAttendance() {
  const { child } = useParent();
  const r = useAttendance();
  const [pick, setPick] = useState("");
  return (
    <>
      <Head title="Daily Attendance" subtitle={`Day-by-day attendance for ${child?.first_name ?? "your child"}. Choose a month to see it.`} />
      <div className="space-y-4">
        <Loaded r={r}>{(a) => {
          const month = pick || a.months[a.months.length - 1]?.key || thisMonth();
          const keys = [...new Set([...a.months.map((m) => m.key), month])].sort();
          const m = a.months.find((x) => x.key === month);
          const marks = Object.fromEntries(a.records.map((x) => [x.date, x.status]));
          return (
            <>
              <ChildBar><Select label="Month" value={month} onChange={setPick} options={keys.map((k) => [k, monthName(k)])} /></ChildBar>
              <Tiles items={[
                { label: "Working days", value: m?.days ?? 0, sub: monthName(month) },
                { label: "Present", value: m?.present ?? 0, sub: pct(m?.pct ?? null), tone: "green" },
                { label: "Absent", value: m?.absent ?? 0, tone: "red" },
                { label: "Late", value: m?.late ?? 0, sub: "Counted as present", tone: "amber" },
                { label: "Leave", value: m?.leave ?? 0, sub: "Approved" },
              ]} />
              <MonthView bare month={month} onMonth={setPick} marks={marks} />
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

export function MonthlySummary() {
  const { child } = useParent();
  const r = useAttendance();
  return (
    <>
      <Head title="Monthly Summary" subtitle={`Month-by-month summary for ${child?.first_name ?? "your child"}${r.data?.year_name ? `, ${r.data.year_name}` : ""}.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(a) => <DataTable title="Monthly summary" sub={`${a.months.length} months`} name="monthly-summary" search head={[{ h: "Month" }, { h: "Working days" }, { h: "Present" }, { h: "Absent" }, { h: "Late" }, { h: "Leave" }, { h: "Attendance" }]} empty="No attendance marked yet."
          rows={a.months.map((m) => { const name = monthName(m.key); return row([name, m.days, m.present, m.absent, m.late, m.leave, pct(m.pct)], [bold(name), m.days, m.present, m.absent, m.late, m.leave, bold(pct(m.pct))]); })} />}</Loaded>
      </div>
    </>
  );
}

export const LEAVE_TYPES = ["Fever", "Sick leave", "Medical appointment", "Family function", "Travel", "Other"];
export function LeaveHistory() {
  const { child } = useParent();
  const r = useAttendance();
  const blank = { leave_type: LEAVE_TYPES[0], from_date: "", to_date: "", note: "" };
  const [f, setF] = useState(blank);
  const [done, setDone] = useFlash("");
  const act = useAction(r.reload);
  const field = `${inputCls} !py-1.5 text-[12.5px]`;
  const send = () => act.run(async () => {
    const { note, ...leave } = f;
    const x = await schoolFetch<{ code: string }>("/parent/requests", json("POST", { type: "leave", student_id: child?.id, ...leave, to_date: leave.to_date || leave.from_date }));
    let told = "";
    // the note travels as a message to the class teacher; the leave stands even if the message can't be sent
    if (note.trim() && child) told = await (async () => {
      const m = await schoolFetch<{ teachers: { id: string; role: string }[] }>(`/parent/messages?child=${child.id}`);
      const teacher = m.teachers.find((t) => t.role.startsWith("Class teacher"));
      if (!teacher) throw new Error("no class teacher");
      await schoolFetch("/parent/messages", json("POST", { student_id: child.id, teacher_id: teacher.id, subject: `Leave ${x.code}: ${leave.leave_type}`, body: note.trim() }));
      return " Your note went to the class teacher.";
    })().catch(() => " Your note could not be sent; use Message a Teacher.");
    setF(blank); setDone(`Leave ${x.code} applied.${told}`);
  });
  return (
    <>
      <Head title="Leave History" subtitle={`Leave and absences for ${child?.first_name ?? "your child"}. Apply for leave here and the class teacher approves it.`} />
      <div className="space-y-4">
        <ChildBar />
        <form onSubmit={(e) => { e.preventDefault(); setDone(""); void send(); }}>
          <Panel title="Apply for leave">
            <ErrorBanner message={act.error} />
            <div className="grid gap-3.5 p-4 sm:grid-cols-3">
              <Lbl label="From"><WheelDatePicker required className={field} value={f.from_date} onChange={(e) => setF({ ...f, from_date: e.target.value })} /></Lbl>
              <Lbl label="To"><WheelDatePicker className={field} min={f.from_date} value={f.to_date} onChange={(e) => setF({ ...f, to_date: e.target.value })} /></Lbl>
              <Lbl label="Reason"><SearchSelect className={field} value={f.leave_type} onChange={(e) => setF({ ...f, leave_type: e.target.value })}>{LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}</SearchSelect></Lbl>
              <Lbl label={f.leave_type === "Other" ? "Reason for the leave *" : "Note for the class teacher"} className="sm:col-span-3"><textarea className={`${field} min-h-20`} required={f.leave_type === "Other"} maxLength={1000} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Lbl>
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-4 py-3">{done && <Toast>{done}</Toast>}<button type="button" className={pill} onClick={() => { setF(blank); setDone(""); }}>Discard</button><button type="submit" className={bluePill} disabled={act.busy || !child || !f.from_date}>Apply for leave</button></div>
          </Panel>
        </form>
        <Loaded r={r}>{(a) => {
          // leave applied for, and days marked absent without any leave
          const covered = (d: string) => a.leaves.some((l) => l.status !== "Rejected" && l.from_date <= d && l.to_date >= d);
          const items = [
            ...a.leaves.map((l) => ({ date: l.from_date, when: l.from_date === l.to_date ? dmy(l.from_date) : `${dmy(l.from_date)} – ${dmy(l.to_date)}`, type: "Leave", reason: l.leave_type, status: l.status })),
            ...a.records.filter((x) => x.status === "Absent" && !covered(x.date)).map((x) => ({ date: x.date, when: dmy(x.date), type: "Absent", reason: "Not informed", status: "" })),
          ].sort((x, y) => y.date.localeCompare(x.date));
          return <DataTable title={`Leave history · ${a.student.first_name}`} sub={`${items.length} entries`} name="leave-history" search head={[{ h: "Date" }, { h: "Type" }, { h: "Reason" }, { h: "Status" }]} empty="No leave or absence yet."
            rows={items.map((x) => row([x.date, x.type, x.reason, x.status || "—"], [bold(x.when), <Status key="t" value={x.type} />, x.reason, x.status ? <Status key="s" value={x.status} /> : "—"]))} />;
        }}</Loaded>
      </div>
    </>
  );
}

export function AttendancePercentage() {
  const { child } = useParent();
  const r = useAttendance();
  const min = r.data?.min_required;
  return (
    <>
      <Head title="Attendance Percentage" subtitle={`Attendance percentage for ${child?.first_name ?? "your child"}.${min ? ` Students need ${min}% to sit the final exams.` : ""}`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(a) => (!a.year.days ? <Empty>No attendance marked yet.</Empty> : (
          <>
            <Tiles items={[
              { label: "This year", value: pct(a.year.pct), sub: `${a.year.present} of ${a.year.days} working days` },
              { label: "Minimum required", value: `${a.min_required}%`, sub: (a.year.pct ?? 0) >= a.min_required ? "On track" : "Below the minimum" },
              { label: "Days absent", value: a.year.absent, tone: "red" },
              { label: "Days on leave", value: a.year.leave, sub: "Approved" },
            ]} />
            <Panel title="Attendance by month" sub="%"><PctBars rows={a.months.map((m) => ({ label: monthName(m.key), pct: m.pct }))} /></Panel>
            <Panel title="Compared with the class" sub={a.student.class_label}><PctBars rows={[{ label: a.student.first_name, pct: a.year.pct }, { label: "Class average", pct: a.class_average }, { label: "School average", pct: a.school_average }]} /></Panel>
          </>
        ))}</Loaded>
      </div>
    </>
  );
}

interface Live { date: string; events: { time: string; title: string; where: string }[]; alerts: { key: string; label: string; app: boolean; sms: boolean }[] }
export function LiveAlerts() {
  const { child } = useParent();
  const r = useGet<Live>(useChildPath("/parent/attendance/arrivals"));
  const [error, setError] = useState("");
  const [local, setLocal] = useState<Live["alerts"] | null>(null);
  const first = child?.first_name ?? "your child";
  const toggle = async (list: Live["alerts"], key: string, way: "app" | "sms") => {
    const next = list.map((x) => (x.key === key ? { ...x, [way]: !x[way] } : x));
    setLocal(next); setError("");
    try { await schoolFetch("/parent/attendance/alerts", json("PUT", { student_id: child?.id, prefs: Object.fromEntries(next.map((x) => [x.key, { app: x.app, sms: x.sms }])) })); }
    catch (e) { setLocal(list); setError(e instanceof Error ? e.message : "Could not save."); }
  };
  return (
    <>
      <Head title="Live Arrival Alerts" subtitle={`Every tap of ${first}'s ID card at the bus, the gate and in class today. Choose the alerts you want below.`} action={<button type="button" className={whiteBtn} onClick={r.reload}>Refresh</button>} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={error} />
        <Loaded r={r}>{(d) => {
          const last = d.events[d.events.length - 1];
          const alerts = local ?? d.alerts;
          return (
            <>
              <Note>{last ? <><b>Latest</b> · {first}: {last.title.toLowerCase()}{last.time ? ` at ${last.time}` : ""}</> : `No tap has been recorded for ${first} today.`}</Note>
              <Panel title={`Today · ${first}`} sub={new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}>
                {!d.events.length ? <p className="px-5 py-8 text-center text-[13px] text-slate-400">Nothing yet today.</p> : (
                  <ol className="space-y-4 px-5 py-4">{d.events.map((e, i) => <li key={i} className="grid grid-cols-[0.6rem_3.5rem_1fr] items-start gap-3"><span className="mt-1.5 size-2 rounded-full bg-[#026f9b]" aria-hidden="true" /><span className="text-[12.5px] text-slate-600">{e.time || "—"}</span><span><span className="block text-[13px] font-bold text-slate-900">{e.title}</span><span className="block text-[12px] text-slate-500">{e.where}</span></span></li>)}</ol>
                )}
              </Panel>
              <DataTable title="Alerts I want" head={[{ h: "When" }, { h: "App" }, { h: "SMS" }]}
                rows={alerts.map((x) => row([x.label, x.app ? "Yes" : "No", x.sms ? "Yes" : "No"], [bold(x.label), ...(["app", "sms"] as const).map((w) => <input key={w} type="checkbox" className="size-4 accent-[#0294CE]" aria-label={`${x.label}: ${w === "app" ? "App" : "SMS"}`} checked={x[w]} onChange={() => void toggle(alerts, x.key, w)} />)]))} />
              <p className="px-1 text-[12px] text-slate-500">Your choices are saved for when the school switches on app and SMS alerts.</p>
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}
