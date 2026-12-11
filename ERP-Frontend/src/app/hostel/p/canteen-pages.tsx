"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Done, Status, Table, input, inr, pill, post, primary, useDesk } from "./ui";

interface Item { id: string; name: string; price: number; peanuts: boolean }
interface Canteen { students: { id: string; name: string }[]; items: Item[]; sales: { student: string; items: string; amount: number; sold_at: string }[] }
interface Card { name: string; class_label: string; registration_no: string; balance: number; daily_limit: number; spent_today: number; blocked: string[] }
/** The same test the server applies before it takes money from the wallet. */
const isBlocked = (i: Item, blocked: string[]) => blocked.some((b) => (/^peanuts?$/i.test(b) && i.peanuts) || i.name.toLowerCase().includes(b.toLowerCase().replace(/s$/, "")));
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

export function Sell() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Canteen>("/hostel/canteen"), []);
  const [sid, setSid] = useState(""); const [scan, setScan] = useState(""); const [bill, setBill] = useState<Record<string, number>>({}); const [unknown, setUnknown] = useState("");
  const card = useLoad(() => (sid ? schoolFetch<Card>(`/hostel/canteen/card/${sid}`) : Promise.resolve(null)), [sid]);
  const act = useDesk(() => { reload(); card.reload(); });
  const c = card.data && sid ? card.data : null;
  const q = scan.trim().toLowerCase();
  // a student is listed as "name · class · admission no."
  const matches = q.length < 2 ? [] : (x?.students ?? []).filter((s) => s.name.toLowerCase().includes(q)).slice(0, 8);
  const pick = (id: string) => { setSid(id); setScan(""); setBill({}); setUnknown(""); act.clear(); };
  const find = (e: FormEvent) => { e.preventDefault(); const exact = (x?.students ?? []).find((s) => s.name.toLowerCase().split(" · ").pop() === q); if (exact || matches.length === 1) pick((exact ?? matches[0]!).id); else if (q) setUnknown(matches.length ? "Choose the student from the list." : "No student has that card or name."); };
  const lines = Object.entries(bill).filter(([, n]) => n > 0);
  const total = lines.reduce((n, [id, k]) => n + k * (x?.items.find((i) => i.id === id)?.price ?? 0), 0);
  const sell = () => void act.say(async () => { const r = await post<{ amount: number; balance: number }>("/hostel/canteen/sell", { student_id: sid, lines: lines.map(([item_id, qty]) => ({ item_id, qty })) }); setBill({}); return `Charged ${inr(r.amount)}. Wallet is now ${inr(r.balance)}.`; });
  return (
    <div data-report>
      <Head title="Sell" subtitle="Sell at the canteen counter. Scan the student's ID card; the amount comes off their wallet, with the parent's limit and blocked items checked first." />
      <ErrorBanner message={error || card.error || act.error || unknown} />
      {act.done && <Done text={act.done} />}
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel title="Student" sub={c ? "ID card scanned" : "Scan the ID card"}>
              <div className="space-y-3 p-4 text-[13px]">
                <form onSubmit={find} data-noprint="">
                  <input className={input} autoFocus maxLength={80} aria-label="Scan the ID card, or type a name or admission number" placeholder="Scan the ID card, or type a name or admission no." value={scan} onChange={(e) => { setScan(e.target.value); setUnknown(""); }} />
                  {!!matches.length && <ul className="mt-1 overflow-hidden rounded-xl border border-slate-200">{matches.map((s) => <li key={s.id}><button type="button" className="block w-full px-3 py-1.5 text-left hover:bg-slate-50" onClick={() => pick(s.id)}>{s.name}</button></li>)}</ul>}
                </form>
                {c && <>
                  <p><b className="text-slate-900">{c.name}</b> · {c.class_label} · {c.registration_no}</p>
                  <p className="text-slate-600">Wallet {inr(c.balance)} · daily limit {inr(c.daily_limit)}{c.spent_today ? ` · spent today ${inr(c.spent_today)}` : ""}{c.blocked.length ? ` · blocked: ${c.blocked.join(", ")}` : ""}</p>
                  <div className="flex flex-wrap gap-2">{x.items.map((i) => { const no = isBlocked(i, c.blocked); return <button key={i.id} type="button" disabled={no} title={no ? "Blocked for this student" : ""} onClick={() => { act.clear(); setBill({ ...bill, [i.id]: (bill[i.id] ?? 0) + 1 }); }} className={`${pill} disabled:line-through`}>{i.name} · {inr(i.price)}</button>; })}{!x.items.length && <p className="text-slate-400">No items yet. The School Admin adds them at the canteen counter.</p>}</div>
                </>}
              </div>
            </Panel>
            <Panel title="Bill">
              <div className="space-y-2 p-4 text-[13px]">
                {!lines.length ? <p className="text-slate-500">Tap items to add them.</p> : lines.map(([id, n]) => { const i = x.items.find((y) => y.id === id); return <div key={id} className="flex items-center justify-between gap-2"><span>{i?.name} × {n}</span><span>{inr(n * (i?.price ?? 0))} <button type="button" className="ml-2 text-xs text-[#ac2c28]" onClick={() => setBill({ ...bill, [id]: n - 1 })}>Remove one</button></span></div>; })}
                {!!lines.length && <div className="flex items-center justify-between border-t border-slate-100 pt-2 font-semibold"><span>Total {inr(total)}</span><button type="button" className={primary} disabled={act.busy || !sid} onClick={sell}>Charge wallet</button></div>}
              </div>
            </Panel>
          </div>
          <Table title="Today's canteen sales" noun="sales" exportName="canteen-sales" search={false} empty="No sales yet today." head={["Time", "Student name", "Items", "Amount"]}
            rows={x.sales.map((s, n) => ({ key: `${s.sold_at}-${n}`, find: `${s.student} ${s.items}`, out: [clock(s.sold_at), s.student, s.items, s.amount], cells: [clock(s.sold_at), <b key="s" className="font-semibold text-slate-900">{s.student}</b>, s.items, inr(s.amount)] }))} />
        </div>
      )}
    </div>
  );
}

interface Txn { when: string; type: string; student: string; details: string; amount: number }
const signed = (n: number) => `${n < 0 ? "−" : "+"}${inr(Math.abs(n))}`;
export function WalletPurchases() {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ items: Txn[] }>("/hostel/canteen/transactions"), []);
  return (
    <div data-report>
      <Head title="Wallet Purchases" subtitle="Every top-up and purchase." />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Wallet transactions" noun="transactions" exportName="canteen-wallet" empty="No top-ups or purchases in the last 30 days." head={["When", "Type", "Details", "Amount"]}
        rows={x.items.map((t, n) => ({ key: `${t.when}-${n}`, find: `${t.when} ${t.type} ${t.student} ${t.details}`, out: [t.when, t.type, [t.details, t.student].filter(Boolean).join(" · "), t.amount], cells: [t.when, <Status key="t" s={t.type} />, <span key="d"><b className="font-semibold text-slate-900">{t.details}</b><span className="block text-[11px] text-slate-500">{t.student}</span></span>, <span key="a" className={`tabular-nums ${t.amount < 0 ? "text-[#ac2c28]" : "text-slate-900"}`}>{signed(t.amount)}</span>] }))} />}
    </div>
  );
}
