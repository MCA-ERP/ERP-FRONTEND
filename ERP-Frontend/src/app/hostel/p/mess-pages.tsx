"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Head } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { Buttons, Done, Field, Status, StepStrip, Table, Tile, Tiles, dash, day, input, inr, note, num, pill, post, primary, useDesk } from "./ui";

type Meal = "Breakfast" | "Lunch" | "Snacks" | "Dinner";
const MEALS: Meal[] = ["Breakfast", "Lunch", "Snacks", "Dinner"];

// ═════════════ weekly menu (set by the School Admin) ═════════════
interface Menu { week: string; today: number; times: Record<Meal, string>; rows: { day: number; name: string; breakfast: string; lunch: string; snacks: string; dinner: string }[] }
const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function WeeklyMenu() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Menu>("/hostel/menu"), []);
  const dish = (s: string) => <span className="whitespace-nowrap">{dash(s)}</span>;
  return (
    <div data-report>
      <Head title="Weekly Menu" subtitle="The weekly hostel menu. Jain residents get their meals without onion, garlic or root vegetables." />
      <StepStrip active="mess" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Weekly menu" noun="days" exportName="hostel-weekly-menu" search={false} empty="No menu has been entered. The School Admin adds it under Mess Management." head={["Day", ...MEALS.map((m) => `${m} · ${x.times[m]}`)]}
        rows={x.rows.map((r) => ({ key: String(r.day), find: FULL[r.day]!, out: [FULL[r.day], r.breakfast, r.lunch, r.snacks, r.dinner], cells: [<span key="d" className="flex items-center gap-2 whitespace-nowrap"><b className="font-semibold text-slate-900">{FULL[r.day]}</b>{r.day === x.today && <Status s="Today" />}</span>, dish(r.breakfast), dish(r.lunch), dish(r.snacks), dish(r.dinner)] }))} />}
    </div>
  );
}

// ═════════════ meal count ═════════════
interface Count {
  date: string; day: string; residents: number; away: number; eating: number; diets: Record<"Veg" | "Non-veg" | "Jain" | "No plan", number>; day_scholars: number;
  meals: { meal: Meal; time: string; menu: string }[];
  special: { student_id: string; student: string; class_label: string; registration_no: string; diet: string; what_to_do: string; severe: boolean; plan: string; hostel: string; bed: string }[];
}
export function MealCount() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<Count>("/hostel/meal-count"), []);
  return (
    <div data-report>
      <Head title="Meal Count" subtitle="How many to cook for at each meal today, by plan, and who needs a special diet." />
      <StepStrip active="mess" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Residents eating" value={num(x.eating)} sub={`${num(x.away)} on home leave or out${x.diets["No plan"] ? ` · ${x.diets["No plan"]} without a plan` : ""}`} />
            <Tile label="Veg" value={num(x.diets.Veg)} />
            <Tile label="Non-veg" value={num(x.diets["Non-veg"])} />
            <Tile label="Jain" value={num(x.diets.Jain)} sub="No onion, garlic, root veg" />
          </Tiles>
          <Table title={`Meal count · ${x.day} ${day(x.date)}`} noun="meals" exportName="hostel-meal-count" search={false} empty="No meals." head={["Meal", "Menu", "Veg", "Non-veg", "Jain", "Total"]}
            rows={x.meals.map((m) => { const total = `${x.eating}${m.meal === "Lunch" && x.day_scholars ? ` + ${x.day_scholars} day scholars` : ""}`; return { key: m.meal, find: m.meal, out: [`${m.meal} ${m.time}`, m.menu, x.diets.Veg, x.diets["Non-veg"], x.diets.Jain, total], cells: [<span key="m"><b className="font-semibold text-slate-900">{m.meal}</b> <span className="text-slate-500">{m.time}</span></span>, dash(m.menu), x.diets.Veg, x.diets["Non-veg"], x.diets.Jain, <b key="t" className="font-semibold text-slate-900">{total}</b>] }; })} />
          <Table title="Special diets" noun="residents" exportName="hostel-special-diets" empty="No special diets are recorded." head={["Student name", "Diet", "Plan", "Hostel"]}
            rows={x.special.map((s) => ({ key: s.student_id, find: `${s.student} ${s.diet} ${s.plan} ${s.hostel}`, out: [s.student, [s.diet, s.what_to_do].filter(Boolean).join(" · "), s.plan, s.hostel],
              cells: [<span key="n">{s.student}<span className="block text-[11px] text-slate-500">{[s.class_label && `Class ${s.class_label}`, s.registration_no].filter(Boolean).join(" · ")}</span></span>, <span key="d"><b className={`font-semibold ${s.severe ? "text-[#ac2c28]" : "text-slate-900"}`}>{s.diet}</b>{s.what_to_do && <span className="block text-[11px] text-slate-500">What to do: {s.what_to_do}</span>}</span>, s.plan ? <Status key="p" s={s.plan} /> : "—", s.hostel] }))} />
        </div>
      )}
    </div>
  );
}

// ═════════════ meal plans ═════════════
interface Plans {
  billing: boolean; starts: string[];
  items: { id: string; name: string; meals: string; per_month: number | null; status: string; residents: number; monthly: number | null }[];
  residents: { id: string; name: string; bed: string; plan_id: string | null; plan: string; next: string }[];
}
export function MealPlans() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Plans>("/hostel/meal-plans"), []);
  const act = useDesk(reload);
  const [f, setF] = useState({ allocation_id: "", meal_plan_id: "", from: "" });
  const who = x?.residents.find((r) => r.id === f.allocation_id) ?? x?.residents[0];
  const active = x?.items.filter((p) => p.status === "Active") ?? [];
  const save = (e: FormEvent) => {
    e.preventDefault();
    void act.say(async () => { const r = await post<{ plan: string; from: string; cancelled: boolean }>("/hostel/meal-plans/change", { allocation_id: who!.id, meal_plan_id: f.meal_plan_id || active[0]!.id, from: f.from || x!.starts[0] }); return r.cancelled ? `${who!.name} stays on ${r.plan}.` : `${who!.name} moves to ${r.plan} from ${day(r.from)}.`; });
  };
  return (
    <div data-report>
      <Head title="Meal Plans" subtitle="Monthly mess plans. A change starts from the next month and the fee is updated in Fee & Finance." />
      <StepStrip active="mess" />
      <ErrorBanner message={error || act.error} />
      {act.done && <Done text={act.done} />}
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          {!x.billing && <p className={note}>Monthly mess billing is off, so these charges are not sent to Fee &amp; Finance yet. The School Admin turns it on under Hostel Attendance › Hostel rules.</p>}
          <Table title="Meal plans" noun="plans" exportName="hostel-meal-plans" search={false} empty="No plans." head={["Plan", "Meals", "Per month", "Residents", "Monthly billing"]}
            rows={x.items.map((p) => ({ key: p.id, find: p.name, out: [p.name, p.meals, p.per_month, p.residents, p.monthly], cells: [<Status key="p" s={p.name} />, p.meals, inr(p.per_month), p.residents, inr(p.monthly)] }))} />
          <Panel title="Change a resident's plan">
            {who && active.length ? (
              <form onSubmit={save} className="p-4">
                <div className="space-y-3">
                  <Field label="Resident"><SearchSelect className={input} value={who.id} onChange={(e) => setF({ ...f, allocation_id: e.target.value })}>{x.residents.map((r) => <option key={r.id} value={r.id}>{[r.name, r.bed, r.plan || "No plan", r.next && `(${r.next})`].filter(Boolean).join(" · ")}</option>)}</SearchSelect></Field>
                  <div className="grid gap-3 sm:grid-cols-[13rem_13rem]">
                    <Field label="New plan"><select className={input} value={f.meal_plan_id || active[0]!.id} onChange={(e) => setF({ ...f, meal_plan_id: e.target.value })}>{active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
                    <Field label="From"><select className={input} value={f.from || x.starts[0]} onChange={(e) => setF({ ...f, from: e.target.value })}>{x.starts.map((s) => <option key={s} value={s}>{day(s)}</option>)}</select></Field>
                  </div>
                </div>
                <Buttons><button type="submit" className={primary} disabled={act.busy}>Change plan</button></Buttons>
              </form>
            ) : <Empty text="Nobody is allocated yet." />}
          </Panel>
        </div>
      )}
    </div>
  );
}

// ═════════════ feedback ═════════════
interface Fb { ratings: { meal: Meal; average: number | null; count: number }[]; comments: { id: string; meal: Meal; rating: number; comment: string; date: string; raised: string }[] }
export function Feedback() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Fb>("/hostel/feedback"), []);
  const act = useDesk(reload);
  const raise = (id: string) => void act.say(async () => { const r = await post<{ code: string }>(`/hostel/feedback/${id}/raise`); return `Raised with the mess manager as ${r.code}.`; });
  return (
    <div data-report>
      <Head title="Feedback" subtitle="Average rating from residents for the last 7 days (out of 5) and what they said." />
      <StepStrip active="mess" />
      <ErrorBanner message={error || act.error} />
      {act.done && <Done text={act.done} />}
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Panel title="Ratings · last 7 days" sub="Out of 5">
            <ul className="space-y-2.5 px-4 py-4">{x.ratings.map((r) => (
              <li key={r.meal} className="grid grid-cols-[6rem_1fr_3.5rem] items-center gap-3 text-[12px] text-slate-800">
                <span>{r.meal}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-[#eef7fc]" aria-hidden="true"><span className="block h-full rounded-full bg-[#41afda]" style={{ width: `${((r.average ?? 0) / 5) * 100}%` }} /></span>
                <span className="text-right tabular-nums" title={`${r.count} rating${r.count === 1 ? "" : "s"}`}>{r.average === null ? "—" : `${r.average} ★`}</span>
              </li>
            ))}</ul>
          </Panel>
          <Table title="What residents said" noun="comments" exportName="hostel-mess-feedback" search={false} empty="No comments in the last 7 days. Residents' ratings come from the parent app." head={["Meal", "Rating", "Comment", ""]}
            rows={x.comments.map((c) => ({ key: c.id, find: `${c.meal} ${c.comment}`, out: [c.meal, c.rating, c.comment], cells: [<b key="m" className="font-semibold text-slate-900">{c.meal}</b>, `${c.rating} ★`, <span key="c">{c.comment}<span className="block text-[11px] text-slate-500">{day(c.date)}</span></span>,
              c.raised ? <span key="r" className="text-[12px] text-slate-500">Raised · {c.raised}</span> : <button key="r" type="button" className={pill} disabled={act.busy} onClick={() => raise(c.id)}>Raise with mess</button>] }))} />
        </div>
      )}
    </div>
  );
}
