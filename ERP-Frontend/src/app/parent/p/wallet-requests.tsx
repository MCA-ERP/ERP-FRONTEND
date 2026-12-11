"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { json } from "@/lib/admin-api";
import { API_BASE, getAuthHeaders } from "@/lib/api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, inputCls } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { Head, redBtn } from "../../teacher/t/head";
import { useParent } from "../context";
import { DataTable, ChildBar, Lbl, Loaded, Note, Status, Tiles, bluePill, bold, dmy, inr, row, useChildPath, useGet } from "./kit";
import { checkout, type Order } from "./pay";
import { SearchSelect } from "@/components/ui/search-select";
import { Toast, useFlash } from "@/components/admin/toast";

const field = `${inputCls} !py-1.5 text-[12.5px]`;
const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// ═════════════ canteen wallet ═════════════
interface Wallet {
  student: { id: string; name: string; first_name: string; class_label: string }; online: boolean; can_save: boolean; balance: number; daily_limit: number; spent_today: number;
  month: { spent: number; purchases: number }; blocked: string[]; own_blocked: string; items: { when: string; type: string; details: string; amount: number }[];
}
const useWallet = () => useGet<Wallet>(useChildPath("/parent/wallet"));
const AMOUNTS = [200, 500, 1000, 2000];

export function WalletBalance() {
  const { school, user, child } = useParent();
  const r = useWallet();
  const [amount, setAmount] = useState(500);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useFlash("");
  const d = r.data;
  const pay = async () => {
    setError(""); setDone(""); setBusy(true);
    try {
      const o = await schoolFetch<Order>("/parent/wallet/order", json("POST", { student_id: child?.id, amount }));
      await checkout(o, "/parent/wallet/verify", school.name, `Canteen wallet · ${o.name}`, user.email);
      setDone(`${inr(amount)} added to the wallet.`); r.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "The payment could not be completed."); } finally { setBusy(false); }
  };
  return (
    <>
      <Head title="Balance and Top-up" subtitle={`A cashless canteen wallet for ${child?.first_name ?? "your child"}. Top up online and the canteen counter charges the wallet.`} action={d ? <button type="button" className={redBtn} disabled={busy || !d.online} onClick={() => void pay()}>{busy ? "Opening…" : `Top up ${inr(amount)}`}</button> : undefined} />
      <div className="space-y-4">
        <ChildBar />
        <ErrorBanner message={error} />
        {done && <Toast>{done}</Toast>}
        <Loaded r={r}>{(w) => (
          <>
            <Tiles items={[
              { label: "Balance", value: inr(w.balance), sub: [w.student.name, w.student.class_label].filter(Boolean).join(" · ") },
              { label: "Spent today", value: inr(w.spent_today), sub: `daily limit ${inr(w.daily_limit)}` },
              { label: "This month", value: inr(w.month.spent), sub: `${w.month.purchases} purchases` },
              { label: "Blocked items", value: w.blocked.length, sub: w.blocked.join(", ") || "None", tone: w.blocked.length ? "red" : "blue" },
            ]} />
            <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
              <Panel title="Top up">
                <div className="space-y-3 px-4 py-4">
                  <div className="flex flex-wrap gap-2">{AMOUNTS.map((a) => <button key={a} type="button" aria-pressed={amount === a} onClick={() => setAmount(a)} className={`rounded-full border px-3.5 py-1 text-xs font-semibold ${amount === a ? "border-[#026f9b] bg-[#026f9b] text-white" : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"}`}>{inr(a)}</button>)}</div>
                  <p className="text-[13px] text-slate-600">{w.online ? "Paid by UPI, card or net banking through the school's payment gateway." : "Online top-up is not set up for this school yet. Please top up at the school office."}</p>
                </div>
              </Panel>
              <Limits key={`${w.student.id}:${w.daily_limit}:${w.own_blocked}`} w={w} reload={r.reload} />
            </div>
          </>
        )}</Loaded>
      </div>
    </>
  );
}
function Limits({ w, reload }: { w: Wallet; reload: () => void }) {
  const [limit, setLimit] = useState(String(w.daily_limit));
  const [blocked, setBlocked] = useState(w.own_blocked);
  const [done, setDone] = useFlash("");
  const act = useAction(reload);
  return (
    <form onSubmit={(e) => { e.preventDefault(); setDone(""); void act.run(async () => { await schoolFetch("/parent/wallet", json("PUT", { student_id: w.student.id, daily_limit: Number(limit), blocked })); setDone("Saved."); }); }}>
      <Panel title="Limits and allergies">
        <ErrorBanner message={act.error} />
        <div className="grid gap-3.5 p-4 sm:grid-cols-2">
          <Lbl label="Daily spending limit (₹)"><input type="number" min={0} max={5000} required className={field} value={limit} onChange={(e) => setLimit(e.target.value)} /></Lbl>
          <Lbl label={`Items ${w.student.first_name} can't buy`}><input maxLength={200} placeholder="For example, Peanuts" className={field} value={blocked} onChange={(e) => setBlocked(e.target.value)} /></Lbl>
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-3">{done && <Toast>{done}</Toast>}<button type="submit" className={bluePill} disabled={act.busy || !w.can_save}>Save</button></div>
      </Panel>
    </form>
  );
}
export function WalletTransactions() {
  const r = useWallet();
  return (
    <>
      <Head title="Transactions" subtitle="Every top-up and purchase." />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(w) => <DataTable title="Wallet transactions" sub={`${w.items.length} transactions`} name="wallet-transactions" head={[{ h: "When" }, { h: "Type" }, { h: "Details" }, { h: "Amount" }]} empty="No top-up or purchase yet."
          rows={w.items.map((x) => row([x.when, x.type, x.details, x.amount], [x.when, <Status key="t" value={x.type} />, bold(x.details), <span key="a" className={x.amount < 0 ? "text-[#ac2c28]" : "text-[#065740]"}>{x.amount < 0 ? "−" : "+"}{inr(Math.abs(x.amount))}</span>]))} />}</Loaded>
      </div>
    </>
  );
}

// ═════════════ requests ═════════════
type F = { k: string; label: string; type: "select" | "date" | "time" | "text" | "tel"; options?: string[]; placeholder?: string; optional?: boolean };
function OfficeForm({ kind, title, to, subtitle, fields, children }: { kind: string; title: string; to: string; subtitle: string; fields: F[]; children?: (set: (k: string, v: unknown) => void, v: Record<string, unknown>) => ReactNode }) {
  const { me, child } = useParent();
  const start = () => Object.fromEntries(fields.map((f) => [f.k, f.type === "select" ? f.options?.[0] ?? "" : ""]));
  const [v, setV] = useState<Record<string, unknown>>(start);
  const [who, setWho] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [round, setRound] = useState(0);
  const [done, setDone] = useFlash("");
  const act = useAction(() => undefined);
  const set = (k: string, x: unknown) => { setV((o) => ({ ...o, [k]: x })); setDone(""); };
  const send = () => act.run(async () => {
    const body = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== "" && x !== undefined));
    const missing = fields.find((f) => !f.optional && !body[f.k]);
    if (missing) throw new Error(`Fill in "${missing.label}".`);
    if (file && (!["application/pdf", "image/png", "image/jpeg"].includes(file.type) || file.size > 5 * 1024 * 1024)) throw new Error("Attach a PDF, JPG or PNG file up to 5 MB.");
    const x = await schoolFetch<{ id: string; code: string }>("/parent/office-requests", json("POST", { ...body, kind, student_id: who || child?.id }));
    let proof = "";
    if (file) {
      const base = (await getAuthHeaders()) as Record<string, string>;
      const res = await fetch(`${API_BASE}/parent/office-requests/${x.id}/document`, { method: "POST", headers: { Authorization: base.Authorization ?? "", "Content-Type": file.type, "x-file-name": encodeURIComponent(file.name) }, body: file });
      if (!res.ok) proof = ` The prescription was not attached: ${(await res.json().catch(() => ({}))).error ?? "upload failed"}`;
    }
    setV(start()); setFile(null); setRound((n) => n + 1); setDone(`Request ${x.code} sent.${proof}`);
  });
  return (
    <>
      <Head title={title} subtitle={subtitle} />
      <form onSubmit={(e) => { e.preventDefault(); setDone(""); void send(); }}>
        <Panel title={title[0] + title.slice(1).toLowerCase()} sub={`Goes to ${to}`}>
          <ErrorBanner message={act.error} />
          <div className="grid gap-3.5 p-4 sm:grid-cols-3 lg:grid-cols-5">
            <Lbl label="Child name"><SearchSelect className={field} value={who || child?.id || ""} onChange={(e) => setWho(e.target.value)}>{me.children.map((c) => <option key={c.id} value={c.id}>{[c.name, c.class_label].filter(Boolean).join(" · ")}</option>)}</SearchSelect></Lbl>
            {fields.map((f) => <Lbl key={f.k} label={f.label}>{
              f.type === "select" ? <SearchSelect className={field} value={String(v[f.k] ?? "")} onChange={(e) => set(f.k, e.target.value)}>{f.options?.map((o) => <option key={o}>{o}</option>)}</SearchSelect>
              : f.type === "date" ? <WheelDatePicker required={!f.optional} min={todayIso()} className={field} value={String(v[f.k] ?? "")} onChange={(e) => set(f.k, e.target.value)} />
              : <input type={f.type} required={!f.optional} maxLength={80} placeholder={f.placeholder} className={field} value={String(v[f.k] ?? "")} onChange={(e) => set(f.k, e.target.value)} />}</Lbl>)}
            {fields.some((x) => x.type === "select" && v[x.k] === "Other") && !fields.some((x) => x.k === "note") && <Lbl label="Please say what it is *" className="sm:col-span-3 lg:col-span-5"><input required minLength={2} maxLength={80} className={field} value={String(v.note ?? "")} onChange={(e) => set("note", e.target.value)} /></Lbl>}
            {kind === "medication" && <>
              <Lbl label="Doctor's prescription" className="sm:col-span-3 lg:col-span-5"><input key={round} type="file" accept="application/pdf,image/png,image/jpeg" className={field} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Lbl>
              <label className="flex items-center gap-2.5 text-[13px] text-slate-900 sm:col-span-3 lg:col-span-5"><input type="checkbox" required className="size-4 accent-[#0294CE]" checked={v.consent === true} onChange={(e) => set("consent", e.target.checked || undefined)} />I give consent for the school nurse to give this medicine as prescribed.</label>
            </>}
            {kind === "hostel_leave" && <label className="flex items-center gap-2.5 text-[13px] text-slate-900 sm:col-span-3 lg:col-span-5"><input type="checkbox" required className="size-4 accent-[#0294CE]" checked={v.consent === true} onChange={(e) => set("consent", e.target.checked || undefined)} />I agree to my child leaving the hostel on these dates with the person named.</label>}
            {children?.(set, v)}
            <Lbl label="Anything else we should know" className="sm:col-span-3 lg:col-span-5"><textarea maxLength={200} className={`${field} min-h-20`} value={String(v.note ?? "")} onChange={(e) => set("note", e.target.value)} /></Lbl>
          </div>
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-3">{done && <Toast>{done}</Toast>}<button type="submit" className={bluePill} disabled={act.busy || !child}>Send</button></div>
        </Panel>
      </form>
    </>
  );
}

export function TransportChange() {
  const { hasModule } = useParent();
  const stops = useGet<{ stops: string[] }>(hasModule("transport") ? "/parent/office-requests/stops" : null);
  const list = stops.data?.stops ?? [];
  const fields: F[] = [{ k: "need", label: "What you need", type: "select", options: ["Different stop", "School transport", "Stop using the bus"] },
    list.length ? { k: "stop", label: "Stop", type: "select", options: list } : { k: "stop", label: "Stop", type: "text", optional: true },
    { k: "from", label: "From", type: "date" }];
  return <OfficeForm key={list.length} kind="transport" title="Transport Change" to="the transport office" subtitle="Ask for school transport, a different stop or to stop using the bus." fields={fields} />;
}
export function HostelApplication() {
  const year = Number(todayIso().slice(0, 4));
  return <OfficeForm kind="hostel" title="Hostel Application" to="the hostel office" subtitle="Apply for a hostel place." fields={[
    { k: "boarding", label: "Boarding", type: "select", options: ["Weekly boarding", "Full boarding", "Day boarding"] },
    { k: "from", label: "From", type: "select", options: ["As soon as possible", `Term 3 (January ${year + 1})`, `Next year (June ${year + 1})`] },
    { k: "room", label: "Room", type: "select", options: ["Twin room", "Four-bed room", "Dormitory"] },
    { k: "food", label: "Food", type: "select", options: ["Vegetarian", "Non-vegetarian", "Jain"] },
    { k: "town", label: "Home town", type: "text", optional: true }]} />;
}
export const HostelLeave = () => <OfficeForm kind="hostel_leave" title="Outing & Home Leave" to="the hostel warden" subtitle="Ask for your hostel child to go out or come home. The warden approves it and the gate gets the pass." fields={[
  { k: "outing", label: "Type", type: "select", options: ["Home leave", "Outing"] },
  { k: "from", label: "Leaves on", type: "date" }, { k: "out", label: "Time out", type: "time" },
  { k: "back_on", label: "Back on", type: "date" }, { k: "back", label: "Back by", type: "time" },
  { k: "collector", label: "Who will take your child", type: "text", placeholder: "Name and relation" }]} />;
export const Counselling = () => <OfficeForm kind="counselling" title="Counselling" to="the counsellor" subtitle="Book a session with the school counsellor for your child. Everything discussed stays confidential." fields={[
  { k: "about", label: "What it's about", type: "select", options: ["Studies and exam stress", "Friendships and behaviour", "Career guidance", "Something at home", "Other"] },
  { k: "who", label: "Who will come", type: "select", options: ["Parent and child", "Parent only", "Child only"] },
  { k: "day", label: "Preferred day", type: "date" },
  { k: "time", label: "Preferred time", type: "select", options: ["Afternoon", "Morning"] }]} />;
export const MedicationConsent = () => <OfficeForm kind="medication" title="Medication Consent" to="the school nurse" subtitle="Give consent for the school nurse to give your child medicine during school hours." fields={[
  { k: "medicine", label: "Medicine and strength", type: "text", placeholder: "For example, Montelukast 10 mg" },
  { k: "dose", label: "Dose and time at school", type: "text", placeholder: "For example, 1 tablet at 1 pm" },
  { k: "from", label: "From", type: "date" }, { k: "to", label: "To", type: "date" }]} />;
export const EarlyPickup = () => <OfficeForm kind="pickup" title="Early Pickup" to="the front office and security" subtitle="Tell the school someone will collect your child early. The front office issues the gate pass." fields={[
  { k: "date", label: "Date", type: "date" }, { k: "time", label: "Time", type: "time" },
  { k: "collector", label: "Who will collect", type: "text", placeholder: "Name and relation" },
  { k: "phone", label: "Their phone", type: "tel", placeholder: "10-digit mobile" }]} />;

export function MyOfficeRequests() {
  const r = useGet<{ items: { id: string; code: string; type: string; details: string; child: string; date: string; status: string }[] }>("/parent/office-requests");
  return (
    <>
      <Head title="My Requests" subtitle="Everything you've asked for and the school's reply." />
      <Loaded r={r}>{(d) => (!d.items.length ? <Note>Nothing sent yet.</Note> : (
        <DataTable title="My requests" sub={`${d.items.length} requests`} name="my-requests" search head={[{ h: "Number" }, { h: "Request" }, { h: "Child name" }, { h: "Details" }, { h: "Sent" }, { h: "Status" }]}
          rows={d.items.map((x) => row([x.code, x.type, x.child, x.details, x.date, x.status], [bold(x.code), x.type, x.child || "—", x.details, dmy(x.date), <Status key="s" value={x.status} />]))} />
      ))}</Loaded>
    </>
  );
}

/** Gate passes the front office raises for the child: the parent approves or rejects each one. */
export function GatePasses() {
  const r = useGet<{ items: { id: string; code: string; child: string; kind: string; date: string; out_time: string; in_time: string; reason: string; status: string }[] }>("/parent/gate-passes");
  const act = useAction(() => r.reload());
  const [done, setDone] = useFlash("");
  const decide = (id: string, decision: "approve" | "reject") => act.run(async () => {
    await schoolFetch(`/parent/gate-passes/${id}/decision`, json("POST", { decision }));
    setDone(decision === "approve" ? "Approved. The security desk has been told." : "Rejected. The school has been told.");
    r.reload();
  });
  return (
    <>
      <Head title="Gate Pass" subtitle="When the school asks to let your child leave during the day, approve or reject it here." />
      <ErrorBanner message={act.error} />
      {done && <Toast>{done}</Toast>}
      <Loaded r={r}>{(d) => (!d.items.length ? <Note>No gate passes yet.</Note> : (
        <DataTable title="Gate passes" sub={`${d.items.length} passes`} name="gate-passes" head={[{ h: "Number" }, { h: "Child name" }, { h: "Type" }, { h: "Date" }, { h: "Out" }, { h: "Back by" }, { h: "Reason" }, { h: "Status" }]}
          rows={d.items.map((x) => row([x.code, x.child, x.kind, x.date, x.out_time, x.in_time || "—", x.reason, x.status], [bold(x.code), x.child, x.kind, dmy(x.date), x.out_time || "—", x.in_time || "—", x.reason, x.status === "Waiting for you" ? (
            <span key="a" className="flex items-center gap-1.5"><button type="button" className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#ac2c28] hover:border-slate-400 disabled:opacity-50" disabled={act.busy} onClick={() => void decide(x.id, "reject")}>Reject</button><button type="button" className={bluePill} disabled={act.busy} onClick={() => void decide(x.id, "approve")}>Approve</button></span>
          ) : <Status key="s" value={x.status} />]))} />
      ))}</Loaded>
    </>
  );
}
