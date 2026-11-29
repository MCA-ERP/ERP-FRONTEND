"use client";

import { useState } from "react";
import { Panel } from "@/components/admin/dash";
import { Head } from "../../teacher/t/head";
import { useParent } from "../context";
import { ChildBar, DataTable, Empty, Loaded, Note, Status, bold, row, useChildPath, useGet } from "./kit";

/** The school mess menu for one child: a day at a time, or the whole week, with the child's allergy marked. */
interface Day { day: number; breakfast: string; lunch: string; snacks: string; dinner: string }
interface Mess { allergy: string; plan: { meals: string; diet: string } | null; menu: Day[] }
const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MEALS = [["breakfast", "Morning snack"], ["lunch", "Lunch"], ["snacks", "Evening snack"], ["dinner", "Dinner"]] as const;
/** Today's weekday (Monday 0) and the date of each day of this week, in India. */
function week() {
  const now = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}T00:00:00Z`);
  const today = (now.getUTCDay() + 6) % 7;
  return { today, date: (i: number) => new Date(now.getTime() + (i - today) * 86400000).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }) };
}
const dishes = (text: string) => text.split(/[,+;]/).map((x) => x.trim()).filter(Boolean);
/** A dish that names what the child is allergic to is marked. Dishes whose name doesn't say so can't be detected. */
const ALLERGENS = [[/peanut|groundnut/i, "peanuts"], [/milk|paneer|curd|butter|cheese|ghee/i, "dairy"], [/egg/i, "egg"]] as const;
function Dish({ name, allergy, child }: { name: string; allergy: string; child: string }) {
  const hit = ALLERGENS.find(([re, word]) => re.test(name) && (re.test(allergy) || allergy.toLowerCase().includes(word)));
  return <span className="flex flex-wrap items-center gap-2">{name}{hit && <><Status value={`Contains ${hit[1]}`} /><span className="rounded-full bg-[#fce0df] px-2.5 py-0.5 text-xs font-semibold text-[#ac2c28]">Not for {child}</span></>}</span>;
}
function MessPage({ title, subtitle, children }: { title: string; subtitle: string; children: (m: Mess, child: string) => React.ReactNode }) {
  const { child } = useParent();
  const r = useGet<Mess>(useChildPath("/parent/mess"));
  const first = child?.first_name ?? "your child";
  return (
    <>
      <Head title={title} subtitle={subtitle} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(m) => (
          <>
            {(m.plan || m.allergy) && <Note tone={m.plan ? "green" : "amber"}>{m.plan ? `${first} has opted for the mess: ${m.plan.meals} · ${m.plan.diet}.` : `${first} has not opted for the mess.`}{m.allergy ? ` Allergy on record: ${m.allergy}.` : ""}</Note>}
            {!m.menu.length ? <Empty>The menu has not been published yet.</Empty> : children(m, first)}
          </>
        )}</Loaded>
      </div>
    </>
  );
}
export function DailyMenu() {
  const w = week();
  const [pick, setPick] = useState<number | null>(null);
  return (
    <MessPage title="Daily Menu" subtitle="What the school mess is serving each day this week. Tap a day to see its menu.">{(m, child) => {
      const days = NAMES.map((_, i) => i).filter((i) => i < 6 || m.menu.some((d) => d.day === i));
      const day = pick ?? Math.min(w.today, days.length - 1);
      const menu = m.menu.find((d) => d.day === day);
      const meals = MEALS.filter(([k]) => menu?.[k]);
      return (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{days.map((i) => <button key={i} type="button" aria-pressed={day === i} onClick={() => setPick(i)} className={`min-h-[4.25rem] rounded-xl border px-2 py-2 text-[13px] ${day === i ? "border-[#026f9b] bg-[#dceff9]" : "border-slate-200 bg-white hover:border-slate-400"}`}><b className="block text-slate-900">{NAMES[i]}</b><span className="block text-[11px] text-slate-500">{w.date(i)}</span>{w.today === i && <span className="block text-[11px] font-semibold text-[#026f9b]">Today</span>}</button>)}</div>
          {!meals.length ? <Empty>Nothing is listed for this day.</Empty> : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{meals.map(([k, label]) => <Panel key={k} title={label}><ul className="divide-y divide-dashed divide-slate-200 px-4 py-2 text-[13px] text-slate-900">{dishes(menu![k]).map((x) => <li key={x} className="py-2"><Dish name={x} allergy={m.allergy} child={child} /></li>)}</ul></Panel>)}</div>
          )}
        </>
      );
    }}</MessPage>
  );
}
export function WeeklyMenu() {
  const w = week();
  return (
    <MessPage title="Weekly Menu" subtitle="The whole week's mess menu. Today is marked.">{(m, child) => {
      const meals = MEALS.filter(([k]) => m.menu.some((d) => d[k]));
      const days = [...m.menu].sort((a, b) => a.day - b.day);
      return (
        <>
          <DataTable title="Weekly mess menu" sub={`${days.length} days`} name="mess-menu" head={[{ h: "Day" }, ...meals.map(([, label]) => ({ h: label }))]}
            rows={days.map((d) => row([`${NAMES[d.day]} ${w.date(d.day)}`, ...meals.map(([k]) => d[k])], [
              <span key="d" className="flex items-center gap-2">{bold(NAMES[d.day])}<span className="text-slate-500">{w.date(d.day)}</span>{w.today === d.day && <Status value="Today" />}</span>,
              ...meals.map(([k]) => (d[k] ? <span key={k} className="flex flex-col gap-1">{dishes(d[k]).map((x) => <Dish key={x} name={x} allergy={m.allergy} child={child} />)}</span> : "—")),
            ]))} />
          {m.allergy && <Note>Dishes are marked from their names. Please check with the mess about anything not marked.</Note>}
        </>
      );
    }}</MessPage>
  );
}
