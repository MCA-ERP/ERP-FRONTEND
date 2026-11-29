"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, inputCls } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { useParent } from "../context";
import { ChildBar, DataTable, Empty, Lbl, Loaded, Note, Status, bluePill, bold, dmy, pill, row, useChildPath, useGet } from "./kit";
import { SearchSelect } from "@/components/ui/search-select";

interface Ev { id: string; title: string; date: string; type: string; for_label: string; how: string; rsvp: boolean; left: number | null; reply: string }
interface Events { can_reply: boolean; items: Ev[]; mine: { id: string; title: string; date: string; child: string; reply: string; details: string }[] }
const useEvents = () => useGet<Events>(useChildPath("/parent/school-events"));
const ROLES = ["Food stall", "Registration desk", "Stage and decoration", "Games and sports", "Photography", "First aid"];
const field = `${inputCls} !py-1.5 text-[12.5px]`;

export function UpcomingEvents() {
  const { child } = useParent();
  const r = useEvents();
  const act = useAction(r.reload);
  const reply = (event: string, answer: string) => act.run(() => schoolFetch("/parent/school-events/reply", json("POST", { student_id: child?.id, event_id: event, reply: answer })));
  return (
    <>
      <Head title="Upcoming" subtitle={`Reply to invitations, register ${child?.first_name ?? "your child"} for events and offer to volunteer.`} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={act.error} />
        <Loaded r={r}>{(d) => (!d.items.length ? <Empty>No events are coming up for this class.</Empty> : (
          <>
            {!d.can_reply && <Note tone="amber">Replies are not switched on yet. Please tell the school office.</Note>}
            <ul className="space-y-2.5">{d.items.map((e) => { const day = new Date(`${e.date}T00:00:00`); return (
              <li key={e.id} className="flex gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5">
                <span className="grid h-12 w-12 shrink-0 place-content-center rounded-xl bg-[#dceff9] text-center"><b className="text-[17px] leading-none text-slate-900">{day.getDate()}</b><span className="text-[11px] text-slate-600">{day.toLocaleDateString("en-IN", { month: "short" })}</span></span>
                <div className="min-w-0">
                  <h2 className="text-[14px] font-bold text-slate-900">{e.title}</h2>
                  <p className="text-[12px] text-slate-500">{[e.type, `for ${e.for_label}`, e.how, e.left === null ? "" : `${e.left} places left`].filter(Boolean).join(" · ")}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {e.rsvp ? (["Coming", "Not coming"] as const).map((a) => <button key={a} type="button" aria-pressed={e.reply === a} className={e.reply === a ? bluePill : pill} disabled={act.busy || !d.can_reply} onClick={() => void reply(e.id, a)}>{a}</button>)
                      : e.reply === "Registered" ? <Status value="Registered" /> : <button type="button" className={bluePill} disabled={act.busy || !d.can_reply || e.left === 0} onClick={() => void reply(e.id, "Registered")}>{e.left === 0 ? "Full" : "Register"}</button>}
                  </div>
                </div>
              </li>
            ); })}</ul>
            <Volunteer events={d.items} />
          </>
        ))}</Loaded>
      </div>
    </>
  );
}
function Volunteer({ events }: { events: Ev[] }) {
  const { child } = useParent();
  const [event, setEvent] = useState("");
  const [role, setRole] = useState(ROLES[0]);
  const [done, setDone] = useState("");
  const act = useAction(() => undefined);
  return (
    <form onSubmit={(e) => { e.preventDefault(); setDone(""); void act.run(async () => { await schoolFetch("/parent/school-events/volunteer", json("POST", { student_id: child?.id, event_id: event || events[0].id, role })); setDone("Thank you. The school will confirm."); }); }}>
      <Panel title="Volunteer" sub="Help at school events">
        <ErrorBanner message={act.error} />
        <div className="grid gap-3.5 p-4 sm:grid-cols-2">
          <Lbl label="Event"><SearchSelect className={field} value={event || events[0].id} onChange={(e) => setEvent(e.target.value)}>{events.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</SearchSelect></Lbl>
          <Lbl label="I can help with"><SearchSelect className={field} value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((x) => <option key={x}>{x}</option>)}</SearchSelect></Lbl>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-3">{done && <span role="status" className="mr-auto text-[13px] font-semibold text-emerald-700">{done}</span>}<button type="submit" className={bluePill} disabled={act.busy}>Sign up to volunteer</button></div>
      </Panel>
    </form>
  );
}
export function MyRegistrations() {
  const r = useEvents();
  return (
    <>
      <Head title="My Registrations" subtitle="Everything you've registered for, replied to or volunteered for." />
      <Loaded r={r}>{(d) => <DataTable title="My registrations" sub={`${d.mine.length} registrations`} name="event-registrations" search head={[{ h: "Event" }, { h: "Date" }, { h: "For" }, { h: "Status" }, { h: "Details" }]} empty="You haven't replied to any event yet."
        rows={d.mine.map((x) => row([x.title, x.date, x.child, x.reply, x.details], [bold(x.title), x.date ? dmy(x.date) : "—", x.child, <Status key="s" value={x.reply === "Coming" ? "Attending" : x.reply} />, x.details || "—"]))} />}</Loaded>
    </>
  );
}
