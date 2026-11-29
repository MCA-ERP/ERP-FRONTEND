"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Chip } from "@/components/admin/dash-ui";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner } from "@/components/admin/ui";
import { StepStrip } from "./strip";
import { Done, pill, primary } from "../../gate/p/ui";

/** Small pieces shared by the Inventory & Assets portal's pages. */
export { Table, Tile, Tiles, pill, solid, name, post, input, Field, Avatar, Done, initials, primary } from "../../gate/p/ui";
export { StepStrip };

const TONE: Record<string, "good" | "warn" | "bad" | "info" | "mute"> = {
  "In stock": "good", "Low stock": "warn", "Out of stock": "bad", Received: "good", Issued: "warn", Sold: "info", Returned: "info", Adjusted: "mute",
  "Pending approval": "warn", Approved: "good", Ordered: "info", Sent: "warn", "Partly received": "warn", "Waiting for Principal": "warn",
  Active: "good", Inactive: "mute", Verified: "good", "Pending checks": "warn", Blacklisted: "bad", Pending: "warn", "At risk": "warn",
  Open: "warn", "Quotes in": "info", Awarded: "good", Paid: "good", "Rejected by Finance": "bad", "Not billed": "mute", Accepted: "good",
  Matched: "good", "Price differs": "bad", "Quantity short": "bad", "Part order billed": "warn", "Sent for payment": "good", Held: "bad",
  "In use": "good", "In store": "info", "Under repair": "warn", "In progress": "warn", "Waiting on you": "warn", "Due soon": "warn", Overdue: "bad", Scheduled: "mute", Done: "good",
  Cleared: "good", Collected: "mute", Resolved: "good", Urgent: "bad", Normal: "info", Expiring: "warn", Renewed: "mute", Upcoming: "info", "Ready to collect": "info", Packing: "mute", Exchange: "mute", Refund: "mute", Asset: "info", Recommended: "info", L1: "good", Expired: "bad", "Sent to Finance": "good", Rejected: "bad",
};
export const Status = ({ s }: { s: string }) => <Chip tone={TONE[s] ?? "mute"}>{s}</Chip>;

export const day = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const num = (n: number) => n.toLocaleString("en-IN");
export const todayIst = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
/** What a search hit asked to find on the page it opened (?q=). */
export const useFind = () => useSearchParams().get("q") ?? "";
export const note = "mb-4 rounded-xl border border-[#c0e4f3] bg-[#f3f9fd] px-3.5 py-2.5 text-[12.5px] text-slate-800";

/** The buttons at the foot of a dialog. */
export const Buttons = ({ children }: { children: ReactNode }) => <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">{children}</div>;

/** A saving action with its error and its "done" message. */
export function useSave(reload: () => void) {
  const [done, setDone] = useState("");
  const act = useAction(reload);
  const say = (fn: () => Promise<string>) => { setDone(""); let text = ""; return act.run(async () => { text = await fn(); }).then((ok) => { if (ok) setDone(text); return ok; }); };
  return { done, error: act.error, busy: act.busy, say };
}
export type Save = ReturnType<typeof useSave>;

/** A panel holding one form, with its button at the foot. */
export function FormPanel({ title, sub, save, button, onSubmit, children, clear }: { title: string; sub?: string; save: Save; button: string; onSubmit: () => void; children: ReactNode; clear?: () => void }) {
  return (
    <>
      <Done text={save.done} />
      <ErrorBanner message={save.error} />
      <Panel title={title} sub={sub}>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(); }}>
          <div className="space-y-3 p-4">{children}</div>
          <div className="flex justify-end gap-2 border-t border-slate-100 px-4 py-3">
            {clear && <button type="button" className={pill} onClick={clear}>Clear</button>}
            <button type="submit" className={primary} disabled={save.busy}>{button}</button>
          </div>
        </form>
      </Panel>
    </>
  );
}
export const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
/** A rating out of five as stars. */
export const Stars = ({ n }: { n: number | null }) => (n === null ? <span>—</span> : <span className="whitespace-nowrap" aria-label={`${n} out of 5`}><span aria-hidden="true" className="text-[#8a5a0b]">{"★".repeat(Math.floor(n))}</span><span aria-hidden="true" className="text-slate-300">{"★".repeat(5 - Math.floor(n))}</span> <span className="tabular-nums">{n.toFixed(1)}</span></span>);
