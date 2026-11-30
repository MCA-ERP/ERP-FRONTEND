"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, Field, inputCls } from "@/components/admin/ui";
import { AddButton, FormDialog, useCan } from "./form";
import { BLUE, Grid, Note, Page, Status, Table, Tile, cell, dmy, money, num, pc, pillBtn } from "./ui";

// ═════════════ demand and seats ═════════════
interface Demand { years: number[]; items: { name: string; code: string; growth: number | null; years: { year: number; students: number | null; seats: number }[] }[]; short: { code: string; year?: number }[] }
const tone = (students: number, seats: number) => (!seats ? "bg-slate-100 text-slate-700" : students > seats ? "bg-[#fce0df] text-[#ac2c28]" : students > seats * 0.95 ? "bg-[#f8ecd6] text-[#8a5a0b]" : "bg-[#d9efe8] text-[#065740]");
export function DemandPage() {
  return (
    <Page<Demand> path="/management/demand">
      {(d) => (
        <>
          <Table title="Students expected against seats" noun="institutions" search={false} head={["Institution", "Growth a year", ...d.years.map(String)]}
            rows={d.items.map((i) => [cell(i.code, <span title={i.name}>{i.code}</span>), cell(i.growth, pc(i.growth)), ...i.years.map((y) => cell(y.students, y.students === null ? "—" : (
              <span className={`inline-block rounded-md px-2 py-0.5 text-[12.5px] font-semibold ${tone(y.students, y.seats)}`}>{num(y.students)}<span className="font-normal opacity-70"> / {y.seats ? num(y.seats) : "—"}</span></span>)))])} />
          <p className="mt-2 text-[12px] text-slate-500">Growth comes from each institution&apos;s enrolment over the last 3 academic years; with only one year on record nothing is projected. Seats are section seats plus those of approved capital projects.</p>
          {d.short.length > 0 && <p className="mt-4 rounded-2xl border border-[#f1d9a6] bg-[#fff8e6] px-4 py-3 text-[12.5px] text-slate-800">{d.short.map((s, n) => <span key={s.code}>{n > 0 && " and "}<b>{s.code}</b> runs out of seats in {s.year}</span>)}. Plan a block or a campus at least 2 years ahead.</p>}
        </>
      )}
    </Page>
  );
}

// ═════════════ capital projects ═════════════
interface Project { id: string; title: string; institution_name: string; where: string; budget: number; spent: number; progress: number; milestone: string; milestone_on: string | null; status: string; loan_pct: number; adds_seats: number; ready_year: number | null; recovery_asked_on: string | null }
interface Projects { institutions: string[]; tiles: { budget: number; count: number; spent: number; troubled: number; loan_pct: number | null }; items: Project[] }
export function ProjectsPage() {
  const can = useCan()("projects");
  const [edit, setEdit] = useState<Partial<Project> | null>(null);
  const [error, setError] = useState("");
  return (
    <Page<Projects> path="/management/projects">
      {(d, reload) => {
        const ask = async (id: string) => {
          setError("");
          try { await schoolFetch(`/management/projects/${id}/recovery`, json("POST", {})); reload(); }
          catch (e) { setError(e instanceof Error ? e.message : "That did not work."); }
        };
        return (
          <>
            <ErrorBanner message={error} />
            <Grid min={220}>
              <Tile label="Capital budget" value={money(d.tiles.budget)} sub={`${d.tiles.count} project${d.tiles.count === 1 ? "" : "s"}`} bg={BLUE} />
              <Tile label="Spent so far" value={money(d.tiles.spent)} bg={BLUE} />
              <Tile label="At risk or delayed" value={d.tiles.troubled} bg="bg-[#fde3e1]" tone="text-[#ac2c28]" />
              <Tile label="Funded by" value={d.tiles.loan_pct === null ? "—" : `Reserves ${100 - d.tiles.loan_pct}% · loan ${d.tiles.loan_pct}%`} bg={BLUE} />
            </Grid>
            <div className="mt-5">
              {can && <AddButton label="+ Add project" onClick={() => setEdit({})} />}
              <Table title="Capital projects" noun="projects" head={["Project", "Budget", "Spent", "Progress", "Next milestone", "Status"]}
                rows={d.items.map((p) => [
                  cell(p.title, <span className="block leading-tight">{p.title}<span className="block text-[11.5px] font-normal text-slate-500">{p.where}</span></span>),
                  cell(p.budget, money(p.budget)),
                  cell(p.spent, <span className="block leading-tight">{money(p.spent)}<span className="block text-[11.5px] text-slate-500">{p.budget ? Math.round((p.spent / p.budget) * 100) : 0}% of budget</span></span>),
                  cell(p.progress, <span className="flex items-center gap-2"><span className="h-1.5 w-16 overflow-hidden rounded-full bg-sky-50 ring-1 ring-sky-100"><span className="block h-full bg-[#026f9b]" style={{ width: `${p.progress}%` }} /></span>{p.progress}%</span>),
                  cell(p.milestone, <span className="block leading-tight">{p.milestone || "—"}{p.milestone_on && <span className="block text-[11.5px] text-slate-500">{dmy(p.milestone_on)}</span>}</span>),
                  cell(p.status, <Status status={p.status} />),
                ])}
                actions={d.items.map((p) => (
                  <span key={p.id} className="flex justify-end gap-2">
                    {can && (p.status === "At risk" || p.status === "Delayed") && (p.recovery_asked_on ? <span className="self-center text-[11.5px] text-slate-500">Plan asked {dmy(p.recovery_asked_on)}</span> : <button type="button" className={pillBtn} onClick={() => void ask(p.id)}>Ask for a recovery plan</button>)}
                    {can && <button type="button" className={pillBtn} onClick={() => setEdit(p)}>Edit</button>}
                  </span>))}
                empty="No capital projects yet." />
            </div>
            {edit && <FormDialog title={edit.id ? "Edit project" : "Add project"} path="/management/projects" extra={edit.id ? { id: edit.id } : undefined} deletePath={edit.id ? `/management/projects/${edit.id}` : undefined}
              start={{ status: "Planning", spent: 0, progress: 0, loan_pct: 0, adds_seats: 0, ...edit }} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }}
              inputs={[
                { k: "title", label: "Project" }, { k: "institution_name", label: "Institution", type: "select", optional: true, options: d.institutions.map((n): [string, string] => [n, n]), hint: "Leave as — for the whole group" },
                { k: "budget", label: "Budget (₹)", type: "number" }, { k: "spent", label: "Spent so far (₹)", type: "number" },
                { k: "progress", label: "Progress (%)", type: "number" }, { k: "status", label: "Status", type: "select", options: ["Planning", "On track", "At risk", "Delayed", "Completed"].map((s): [string, string] => [s, s]) },
                { k: "milestone", label: "Next milestone", optional: true }, { k: "milestone_on", label: "Milestone date", type: "date", optional: true },
                { k: "loan_pct", label: "Funded by loan (%)", type: "number", hint: "The rest is from reserves" }, { k: "adds_seats", label: "Seats it adds", type: "number" },
                { k: "ready_year", label: "Seats ready in (year)", type: "number", optional: true },
              ]} />}
          </>
        );
      }}
    </Page>
  );
}

// ═════════════ new campus planner (a calculator: nothing is saved) ═════════════
const START = { students: 1200, fee: 180000, per_room: 30, area: 65, cost: 3200, land: 150000000, per_staff: 14, staff_cost: 540000, other: 22 };
type Plan = typeof START;
const LABELS: [keyof Plan, string][] = [["students", "Students at full strength"], ["fee", "Average fee a year (₹)"], ["per_room", "Students per classroom"], ["area", "Built-up area per student (sq ft)"], ["cost", "Building cost per sq ft (₹)"], ["land", "Land (₹)"], ["per_staff", "Students per staff member"], ["staff_cost", "Average cost per staff member a year (₹)"], ["other", "Other running costs (% of fees)"]];
/** A new campus fills 40%, 60%, 80% and then 95% of full strength; the numbers follow from what is typed in. */
export function campusPlan(p: Plan) {
  const rooms = Math.ceil(p.students / p.per_room), area = p.students * p.area, building = area * p.cost, investment = building + p.land;
  let total = -investment;
  const years = Array.from({ length: 10 }, (_, i) => {
    const students = Math.round(p.students * [0.4, 0.6, 0.8, 0.95][Math.min(i, 3)]);
    const staff = Math.ceil(students / p.per_staff), income = students * p.fee, running = staff * p.staff_cost + (income * p.other) / 100, surplus = income - running;
    total += surplus;
    return { year: i + 1, students, staff, income, running: Math.round(running), surplus: Math.round(surplus), cumulative: Math.round(total) };
  });
  return { rooms, area, building, investment, years, payback: years.find((y) => y.cumulative >= 0)?.year ?? null };
}
export function PlannerPage() {
  const [draft, setDraft] = useState<Record<keyof Plan, string>>(() => Object.fromEntries(LABELS.map(([k]) => [k, String(START[k])])) as Record<keyof Plan, string>);
  const [plan, setPlan] = useState<Plan>(START);
  const [error, setError] = useState("");
  const calculate = (e: FormEvent) => {
    e.preventDefault();
    const next = Object.fromEntries(LABELS.map(([k]) => [k, Number(draft[k])])) as Plan;
    if (Object.values(next).some((v) => !Number.isFinite(v) || v < 0) || !next.per_room || !next.per_staff) return setError("Enter a number in every box; the per-classroom and per-staff numbers cannot be zero.");
    setError(""); setPlan(next);
  };
  const reset = () => { setError(""); setPlan(START); setDraft(Object.fromEntries(LABELS.map(([k]) => [k, String(START[k])])) as Record<keyof Plan, string>); };
  const r = campusPlan(plan);
  return (
    <div data-report>
      <Panel title="New campus planner">
        <form onSubmit={calculate}>
          <div className="grid gap-4 p-4 sm:grid-cols-3 lg:grid-cols-5">{LABELS.map(([k, label]) => <Field key={k} label={label}><input className={inputCls} type="number" min={0} step="any" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></Field>)}</div>
          <div className="px-4"><ErrorBanner message={error} /></div>
          <div className="flex justify-end gap-2 border-t border-slate-100 p-4"><button type="button" className="rounded-full border border-slate-200 bg-white px-5 py-2 text-[13px] font-semibold text-slate-900 hover:border-slate-400" onClick={reset}>Reset</button><button type="submit" className="rounded-full bg-[#026f9b] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#014a67]">Recalculate</button></div>
        </form>
      </Panel>
      <div className="mt-5"><Grid min={220}>
        <Tile label="Classrooms" value={num(r.rooms)} sub="Plus labs, library and halls" bg={BLUE} />
        <Tile label="Built-up area" value={`${num(r.area)} sq ft`} bg={BLUE} />
        <Tile label="Total investment" value={money(r.investment)} sub={`Building ${money(r.building)} · land ${money(plan.land)}`} bg={BLUE} />
        <Tile label="Payback" value={r.payback === null ? "Over 10 years" : `${r.payback} year${r.payback === 1 ? "" : "s"}`} sub={r.payback !== null && r.payback <= 8 ? "Within 8 years" : "Longer than 8 years"} bg={BLUE} />
      </Grid></div>
      <div className="mt-5"><Table title="10-year view" noun="years" search={false} head={["Year", "Students", "Staff", "Fee income", "Running costs", "Surplus", "Cumulative after investment"]}
        rows={r.years.map((y) => [cell(`Year ${y.year}`), cell(y.students), cell(y.staff), cell(y.income, money(y.income)), cell(y.running, money(y.running)), cell(y.surplus, money(y.surplus)), cell(y.cumulative, <span className={y.cumulative < 0 ? "text-[#ac2c28]" : "text-[#065740]"}>{money(y.cumulative)}</span>)])} /></div>
      <Note>A worked estimate from the numbers above. Nothing here is saved.</Note>
    </div>
  );
}
