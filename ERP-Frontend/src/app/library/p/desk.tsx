"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { schoolFetch } from "@/lib/school-api";
import { useAction } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { Row } from "../../school/s/dash-pages";
import { useLibrary } from "../context";
import { Field, Status, card, day, inr, input, pill, post, primary } from "./ui";

/** What the library's desks share: running a change, finding a copy, and taking a book back. */
export const L = "/library";
/** Runs a change, keeps what it said, and reloads the page and the sidebar counts. */
export function useDesk(reload: () => void) {
  const { refreshBadges } = useLibrary();
  const act = useAction(() => { reload(); refreshBadges(); });
  const [done, setDone] = useState("");
  const say = async (fn: () => Promise<string>) => { setDone(""); let text = ""; const ok = await act.run(async () => { text = await fn(); }); if (ok) setDone(text); return ok; };
  return { ...act, done, say };
}
export const Buttons = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">{children}</div>;
export const DeskCard = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => (
  <div className={card}><div className="flex items-baseline gap-3 border-b border-slate-100 px-5 py-3.5"><h2 className="text-base text-slate-900">{title}</h2>{sub && <span className="text-xs text-slate-500">{sub}</span>}</div><div className="space-y-3 p-5">{children}</div></div>
);
/** A scan box: the scanner types into it and presses Enter. */
export function ScanBox({ label, placeholder, value, onChange, onFind, busy, button = "Find", solidButton = false }: { label: string; placeholder: string; value: string; onChange: (v: string) => void; onFind: () => void; busy?: boolean; button?: string; solidButton?: boolean }) {
  return (
    <form className="flex gap-2" onSubmit={(e: FormEvent) => { e.preventDefault(); if (value.trim()) onFind(); }}>
      <input className={`${input} min-w-0 flex-1`} autoFocus maxLength={80} aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="submit" className={solidButton ? primary : `${pill} !px-5`} disabled={busy || !value.trim()}>{button}</button>
    </form>
  );
}
export const Tries = ({ items, pick }: { items: { key: string; label: string }[]; pick: (key: string) => void }) => (items.length ? (
  <p className="flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-slate-500">Try:{items.map((t, i) => <span key={t.key}><button type="button" className="font-medium text-[#026f9b] hover:underline" onClick={() => pick(t.key)}>{t.label}</button>{i < items.length - 1 && " ·"}</span>)}</p>
) : null);
export const useExamples = () => useLoad(() => schoolFetch<{ date: string; members: { id: string; name: string }[]; books: { acc_no: string; title: string }[] }>(`${L}/desk`), []);

export interface Found {
  copy: { id: string; accession_no: string; barcode: string; shelf: string; call_no: string; status: string };
  book: { title: string; author: string; publisher: string; category: string; price: number };
  loan: { id: string; member: string; group: string; code: string; issued_on: string; due_on: string; status: string; days_late: number; rate: number; fine: number; damage_fine: number; lost_fine: number } | null;
  damaged_pct: number; lost_rule: string;
  history: { id: string; member: string; issued_on: string; returned_on: string | null; status: string }[];
}
export const findCopy = (code: string) => schoolFetch<Found>(`${L}/lookup?code=${encodeURIComponent(code.trim())}`);

/** A copy that is out: what is owed, the condition it came back in, and the Return button. */
export function ReturnCard({ found, desk, done }: { found: Found; desk: ReturnType<typeof useDesk>; done: () => void }) {
  const [condition, setCondition] = useState("Good");
  const loan = found.loan!;
  const give = () => void desk.say(async () => {
    if (condition === "Lost") { const r = await post<{ fine: number }>(`${L}/issues/${loan.id}/lost`); return `${found.book.title} marked lost.${r.fine ? ` A fine of ${inr(r.fine)} was added.` : ""}`; }
    const r = await post<{ fine: number; reserved_for_next: boolean }>(`${L}/issues/${loan.id}/return`, { condition });
    return `${found.book.title} returned.${r.fine ? ` A fine of ${inr(r.fine)} was added.` : ""}${r.reserved_for_next ? " It is reserved: keep it aside for the next member." : ""}`;
  }).then((ok) => ok && done());
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3">
      <div className="flex items-start justify-between gap-3"><div><p className="text-[14px] text-slate-900">{found.book.title}</p><p className="text-[11.5px] text-slate-500">{found.book.publisher || found.book.author}</p></div><Status s={loan.status} /></div>
      <dl>
        <Row k="Acc. no." v={found.copy.accession_no} /><Row k="Borrowed by" v={[loan.member, loan.group].filter(Boolean).join(" · ")} /><Row k="Issued" v={day(loan.issued_on)} /><Row k="Due" v={day(loan.due_on)} />
        <Row k="Late" v={loan.days_late ? <>{loan.days_late} day{loan.days_late === 1 ? "" : "s"} × {inr(loan.rate)} = <b className="text-[#ac2c28]">{inr(loan.fine)}</b></> : "No"} />
      </dl>
      <Field label="Condition"><select className={input} value={condition} onChange={(e) => setCondition(e.target.value)}><option>Good</option><option>Damaged</option><option>Lost</option></select></Field>
      <p className="text-[11.5px] text-slate-500">Damaged: {found.damaged_pct}% of the price · Lost: price{found.lost_rule.includes("₹50") ? " + ₹50" : ""}</p>
      <ErrorBanner message={desk.error} />
      <div className="flex justify-end"><button type="button" className={primary} disabled={desk.busy} onClick={give}>Return book</button></div>
    </div>
  );
}
