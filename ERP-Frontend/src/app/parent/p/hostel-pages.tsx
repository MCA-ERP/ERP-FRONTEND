"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { useParent } from "../context";
import { ChildBar, DataTable, Lbl, Loaded, Note, Pairs, Status, bluePill, bold, dmy, row, useChildPath, useGet } from "./kit";

/** A resident child's hostel: the bed, outings, and what a parent may send the hostel. */
interface Stay {
  resident: boolean; bed: string; hostel: string; warden: string; since: string | null; status: string; categories: string[];
  outings: { id: string; att_date: string; kind: string; out_time: string | null; in_time: string | null; status: string; back_on?: string | null; back_by?: string }[];
  complaints: { id: string; code: string; issue: string; status: string; raised_on: string; category?: string; resolution?: string }[];
  changes: { id: string; code: string; reason: string; asked_on: string; status: string; reply: string }[];
  ratings: { id: string; meal: string; rating: number; comment: string; meal_date: string }[];
}
const field = "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] outline-none focus:border-[#41afda]";

/** One small form: sends, says what happened, and reloads the page. */
function Send({ title, path, body, button, ready, reset, reload, done, children }: { title: string; path: string; body: object; button: string; ready: boolean; reset: () => void; reload: () => void; done: string; children: ReactNode }) {
  const act = useAction(() => reload());
  const [said, setSaid] = useState("");
  const send = (e: FormEvent) => { e.preventDefault(); setSaid(""); void act.run(() => schoolFetch(path, json("POST", body))).then((ok) => { if (ok) { reset(); setSaid(done); } }); };
  return (
    <Panel title={title}>
      <form onSubmit={send}>
        <ErrorBanner message={act.error} />
        <div className="space-y-3 p-4">{children}</div>
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-3">{said && <span role="status" className="mr-auto text-[13px] font-semibold text-emerald-700">{said}</span>}<button type="submit" className={bluePill} disabled={act.busy || !ready}>{button}</button></div>
      </form>
    </Panel>
  );
}

export function HostelStay() {
  const { child } = useParent();
  const r = useGet<Stay>(useChildPath("/parent/hostel"));
  const reload = () => r.reload();
  const [issue, setIssue] = useState(""); const [category, setCategory] = useState(""); const [reason, setReason] = useState("");
  const [meal, setMeal] = useState("Dinner"); const [rating, setRating] = useState("4"); const [comment, setComment] = useState("");
  return (
    <>
      <Head title="Hostel Stay" subtitle="Your child's hostel bed, outings, and what you send the hostel." />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(x) => (!x.resident ? <Note>{child?.first_name ?? "This child"} does not stay in the hostel. Apply under Hostel Application.</Note> : (
          <div className="space-y-4">
            <Panel title={x.hostel || "Hostel"}><div className="p-4"><Pairs rows={[["Bed", x.bed], ["Since", dmy(x.since)], ["Warden", x.warden || "—"], ["Now", x.status === "On home leave" ? "On home leave" : "In the hostel"]]} /></div></Panel>
            <DataTable title="Outings and home leave" sub={`${x.outings.length} entries`} name="hostel-leave" empty="None yet. Ask under Outing & Home Leave." head={[{ h: "Type" }, { h: "Leaves" }, { h: "Back" }, { h: "Status" }]}
              rows={x.outings.map((o) => { const leaves = `${dmy(o.att_date)} ${o.out_time ?? ""}`.trim(); const back = o.back_on ? `${dmy(o.back_on)} ${o.back_by ?? ""}`.trim() : o.in_time ?? "—"; return row([o.kind, leaves, back, o.status], [bold(o.kind), leaves, back, <Status key="s" value={o.status} />]); })} />
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <Send title="Hostel complaint" path="/parent/hostel/complaints" button="Send" done="Sent to the hostel." ready={issue.trim().length >= 3} reload={reload} reset={() => setIssue("")} body={{ student_id: child?.id, category: category || x.categories[0], issue }}>
                <Lbl label="About"><select className={field} value={category || x.categories[0]} onChange={(e) => setCategory(e.target.value)}>{x.categories.map((c) => <option key={c}>{c}</option>)}</select></Lbl>
                <Lbl label="Problem"><textarea className={`${field} min-h-20`} maxLength={160} value={issue} onChange={(e) => setIssue(e.target.value)} /></Lbl>
              </Send>
              <Send title="Room change" path="/parent/hostel/room-change" button="Ask" done="Request sent to the hostel." ready={reason.trim().length >= 5} reload={reload} reset={() => setReason("")} body={{ student_id: child?.id, reason }}>
                <Lbl label="Why is a change needed?"><textarea className={`${field} min-h-20`} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></Lbl>
              </Send>
              <Send title="Rate today's meal" path="/parent/hostel/meal-rating" button="Send rating" done="Thank you. The hostel sees your rating." ready reload={reload} reset={() => setComment("")} body={{ student_id: child?.id, meal, rating: Number(rating), comment }}>
                <Lbl label="Meal"><select className={field} value={meal} onChange={(e) => setMeal(e.target.value)}>{["Breakfast", "Lunch", "Snacks", "Dinner"].map((m) => <option key={m}>{m}</option>)}</select></Lbl>
                <Lbl label="Rating out of 5"><select className={field} value={rating} onChange={(e) => setRating(e.target.value)}>{["5", "4", "3", "2", "1"].map((n) => <option key={n}>{n}</option>)}</select></Lbl>
                <Lbl label="Comment (optional)"><input className={field} maxLength={200} value={comment} onChange={(e) => setComment(e.target.value)} /></Lbl>
              </Send>
            </div>
            {x.complaints.length > 0 && <DataTable title="Complaints" sub={`${x.complaints.length} complaints`} name="hostel-complaints" head={[{ h: "Number" }, { h: "Problem" }, { h: "Raised" }, { h: "Reply" }, { h: "Status" }]}
              rows={x.complaints.map((c) => row([c.code, c.issue, c.raised_on, c.resolution ?? "", c.status], [bold(c.code), c.issue, dmy(c.raised_on), c.resolution || "—", <Status key="s" value={c.status} />]))} />}
            {x.changes.length > 0 && <DataTable title="Room change requests" sub={`${x.changes.length} requests`} name="hostel-room-changes" head={[{ h: "Number" }, { h: "Reason" }, { h: "Asked" }, { h: "Reply" }, { h: "Status" }]}
              rows={x.changes.map((c) => row([c.code, c.reason, c.asked_on, c.reply, c.status], [bold(c.code), c.reason, dmy(c.asked_on), c.reply || "—", <Status key="s" value={c.status} />]))} />}
          </div>
        ))}</Loaded>
      </div>
    </>
  );
}
