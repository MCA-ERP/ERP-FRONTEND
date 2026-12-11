"use client";

import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Head } from "../../teacher/t/head";
import { Empty, Loading, day } from "../../teacher/t/dash-pages";
import { StepStrip } from "./strip";
import { Avatar, Done, Field, Status, Table, Tile, Tiles, dash, initials, input, name, post, primary } from "./ui";
import { useFlash } from "@/components/admin/toast";

export type MovementTab = "on-campus" | "staff-in-out" | "late-arrivals" | "gate-log";
const note = "mb-4 rounded-xl border border-[#c0e4f3] bg-[#f3f9fd] px-3.5 py-2.5 text-[12.5px] text-slate-800";
const num = (n: number) => n.toLocaleString("en-IN");
const classOf = (l: string) => `Class ${l.replace(/^(Grade|Class)\s+/i, "")}`;

// ═════════════ on campus now ═════════════
interface Head_ {
  time: string; students: number; absent: number; left_early: number; unmarked: number; staff: number; staff_leave: number; staff_pass: number; staff_not_in: number; visitors: number; badges_out: number; total: number;
  left: { id: string; name: string; class_label: string; reason: string; with: string; at: string }[]; away: { id: string; name: string; designation: string; now: string }[];
}
function OnCampus() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Head_>("/gate/movement/on-campus"), []);
  return (
    <div data-report>
      <Head title="On Campus Now" subtitle="Head count right now, for roll call in an emergency." />
      <StepStrip active="movement" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Students in school" value={num(x.students)} sub={`${num(x.absent)} absent · ${x.left_early} left early`} />
            <Tile label="Staff on campus" value={num(x.staff)} sub={`${x.staff_leave} on leave · ${x.staff_pass} out on pass`} />
            <Tile label="Visitors inside" value={num(x.visitors)} sub={`${x.badges_out} badge${x.badges_out === 1 ? "" : "s"} out`} />
            <Tile label="Total on campus" value={num(x.total)} sub={`As of ${x.time}`} />
          </Tiles>
          {(x.unmarked > 0 || x.staff_not_in > 0) && <p className={note}>Counts come from today&apos;s attendance. Not counted yet: {[x.unmarked > 0 && `${num(x.unmarked)} students with no mark`, x.staff_not_in > 0 && `${num(x.staff_not_in)} staff not marked in`].filter(Boolean).join(" and ")}.</p>}
          <div className="grid items-stretch gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Students left early">
              {x.left.length ? <ul className="divide-y divide-slate-100">{x.left.map((s) => (
                <li key={s.id} className="flex items-start gap-3 px-4 py-3">
                  <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#f8ecd6] text-[#8a5a0b]"><ArrowUpRight className="size-3.5" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900"><b>{s.name}</b> · {s.class_label}</span><span className="block text-[11.5px] text-slate-500">{[s.reason, s.with && `with ${s.with}`].filter(Boolean).join(" · ")}</span></span>
                  <span className="text-[11.5px] tabular-nums text-slate-500">{s.at}</span>
                </li>
              ))}</ul> : <Empty text="No student has left early today." />}
            </Panel>
            <Panel title="Staff out of campus">
              {x.away.length ? <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">{x.away.map((s) => (
                <li key={s.id} className="flex items-start gap-3 px-4 py-3">
                  <Avatar text={initials(s.name)} tone={s.now === "Out on pass" ? "amber" : "blue"} />
                  <span className="min-w-0 flex-1"><span className="block text-[13px] text-slate-900"><b>{s.name}</b> · {s.designation}</span><span className="block text-[11.5px] text-slate-500">{s.now}</span></span>
                  <Status s={s.now} />
                </li>
              ))}</ul> : <Empty text="No staff on leave or out on a pass." />}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

// ═════════════ staff in and out ═════════════
interface Staff { id: string; name: string; designation: string; emp_code: string; in_time: string; late: boolean; pass: string; now: string }
function StaffInOut() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ date: string; late_after: string; items: Staff[] }>("/gate/movement/staff"), []);
  return (
    <div data-report>
      <Head title="Staff In & Out" subtitle={`Staff arrival at the gate today. Arrival after ${x?.late_after ?? "08:00"} is marked late.`} />
      <StepStrip active="movement" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title={`Staff in and out · ${day(x.date)}`} noun="staff" exportName="staff-in-and-out" empty="No staff records." filter={{ all: "All", options: ["On campus", "Late", "Out on pass", "On leave", "Not in"] }} head={["Staff", "Came in", "Out on pass", "Now"]}
        rows={x.items.map((s) => ({ key: s.id, group: s.late ? [s.now, "Late"] : s.now, find: `${s.name} ${s.designation} ${s.emp_code}`, out: [s.name, s.late ? `${s.in_time} late`.trim() : s.in_time, s.pass, s.now],
          cells: [name(s.name, [s.designation, s.emp_code].filter(Boolean).join(" · ")), <span key="i" className="flex items-center gap-1.5">{dash(s.in_time)}{s.late && <Status s="Late" />}</span>, dash(s.pass), <Status key="n" s={s.now} />] }))} />}
    </div>
  );
}

// ═════════════ late arrivals ═════════════
interface Late { date: string; time: string; bell: string; school_wide: number; students: { id: string; name: string; class_label: string }[]; items: { id: string; student: string; class_label: string; admission_no: string; arrived_at: string; late_min: number; reason: string; parent_state: string; sms: boolean }[] }
function LateArrivals() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Late>("/gate/movement/late"), []);
  const act = useAction(reload);
  const [f, setF] = useState({ student_id: "", arrived_at: "", reason: "" }); const [done, setDone] = useFlash("");
  const student = f.student_id || x?.students[0]?.id || ""; const at = f.arrived_at || x?.time || "";
  const save = async (e: FormEvent) => {
    e.preventDefault(); setDone("");
    let r: { parent_state: string; sms: boolean } | null = null;
    if (await act.run(async () => { r = await post("/gate/movement/late", { student_id: student, arrived_at: at, reason: f.reason }); })) {
      const m = r as unknown as { parent_state: string; sms: boolean };
      setF({ student_id: "", arrived_at: "", reason: "" });
      setDone(`Recorded and marked Late in attendance. ${m.parent_state === "Sent" ? `The parent was told in the app${m.sms ? " and by SMS" : ""}.` : "No parent is linked to this student, so nobody was told."}`);
    }
  };
  return (
    <div data-report>
      <Head title="Late Arrivals" subtitle={`Students who came in after the ${x?.bell ?? "08:15"} bell. Parents are told by app message (and SMS once set up) and the class teacher sees it in attendance.`} />
      <StepStrip active="movement" />
      <Done text={done} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <p className={note}>School-wide today: <b>{x.school_wide} student{x.school_wide === 1 ? "" : "s"}</b> came in late.</p>
          <form onSubmit={save} data-noprint="">
            <Panel title="Record late arrival">
              <div className="grid gap-3 px-4 py-4 sm:grid-cols-3">
                <Field label="Student name"><SearchSelect className={input} aria-label="Student name" value={student} onChange={(e) => setF({ ...f, student_id: e.target.value })}>{x.students.map((s) => <option key={s.id} value={s.id}>{s.name} · {classOf(s.class_label)}</option>)}</SearchSelect></Field>
                <Field label="Arrived at"><input className={input} type="time" required value={at} onChange={(e) => setF({ ...f, arrived_at: e.target.value })} /></Field>
                <Field label="Reason"><input className={input} required minLength={2} maxLength={160} placeholder="For example, traffic" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
              </div>
              <div className="flex justify-end border-t border-slate-100 px-4 py-3"><button type="submit" className={primary} disabled={act.busy || !student}>Record and tell parent</button></div>
            </Panel>
          </form>
          <Table title="Late arrivals today" noun="students" exportName="late-arrivals" empty="No late arrivals recorded at the gate today." head={["Student name", "Arrived", "Late by", "Reason", "Parent"]}
            rows={x.items.map((l) => ({ key: l.id, find: `${l.student} ${l.class_label} ${l.admission_no} ${l.reason}`, out: [l.student, l.arrived_at, `${l.late_min} min`, l.reason, l.parent_state], cells: [name(l.student, [l.class_label, l.admission_no].filter(Boolean).join(" · ")), l.arrived_at, `${l.late_min} min`, l.reason, <Status key="p" s={l.parent_state === "Sent" ? "Delivered" : "Not delivered"} />] }))} />
        </div>
      )}
    </div>
  );
}

// ═════════════ gate log ═════════════
function GateLog() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ date: string; items: { key: string; time: string; movement: string; who: string; details: string }[] }>("/gate/movement/log"), []);
  return (
    <div data-report>
      <Head title="Gate Log" subtitle="Everything that went in or out of the main gate today, newest first." />
      <StepStrip active="movement" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title={`Gate log · ${day(x.date)}`} noun="entries" exportName="gate-log" empty="Nothing has gone through the gate today." head={["Time", "In / Out", "Who", "Details"]}
        rows={x.items.map((l) => ({ key: l.key, find: `${l.time} ${l.who} ${l.details}`, out: [l.time, l.movement, l.who, l.details], cells: [l.time, <Status key="m" s={l.movement} />, name(l.who), dash(l.details)] }))} />}
    </div>
  );
}

export function MovementPage({ tab }: { tab: MovementTab }) {
  if (tab === "on-campus") return <OnCampus />;
  if (tab === "staff-in-out") return <StaffInOut />;
  if (tab === "late-arrivals") return <LateArrivals />;
  return <GateLog />;
}
