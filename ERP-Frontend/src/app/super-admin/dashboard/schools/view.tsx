"use client";

import { useState } from "react";
import { adminFetch, json, type SchoolRow } from "@/lib/admin-api";
import { DashboardPage, Panel, PlanTag, SimpleTable, StatusPill, fmtDay, groupCount, isLive, num } from "@/components/admin/dash";
import { askConfirm, askText, showAlert } from "@/components/admin/dialog";
import { CountBars, Tag, Tiles, ViewButton } from "@/components/admin/dash-ui";
import { useRange } from "@/components/admin/range";
import { Toast, useFlash } from "@/components/admin/toast";

type Tab = "total" | "active" | "inactive" | "suspended" | "trial";
type Move = "activate" | "deactivate" | "suspend" | "reactivate";

/** What can be done to a school from where it stands. Reactivate and Activate both bring it back to Active. */
const MOVES: Record<string, { label: string; move: Move }[]> = {
  Active: [{ label: "Inactive", move: "deactivate" }],
  Trial: [{ label: "Activate", move: "activate" }, { label: "Suspend", move: "suspend" }],
  Inactive: [{ label: "Reactivate", move: "reactivate" }, { label: "Suspend", move: "suspend" }],
  Expired: [{ label: "Reactivate", move: "reactivate" }, { label: "Suspend", move: "suspend" }],
  Overdue: [{ label: "Reactivate", move: "activate" }, { label: "Suspend", move: "suspend" }],
  Suspended: [{ label: "Reactivate", move: "reactivate" }],
};
const WHY: Partial<Record<Move, string>> = {
  deactivate: "Why is this school being switched off? The reason is kept in its history.",
  suspend: "Why is this school being suspended? The reason is kept in its history.",
};
const quiet = "whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const main = "whitespace-nowrap rounded-lg bg-mca-blue px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-mca-blue-shade disabled:opacity-50";

const REASON: Record<string, string> = {
  Overdue: "Payment overdue",
  Suspended: "Suspended by platform team",
  Expired: "Subscription expired",
  Inactive: "Switched off",
};

const INACTIVE = ["Overdue", "Expired", "Inactive"];

export default function SchoolStatisticsPage({ tab = "total" }: { tab?: Tab }) {
  const range = useRange();
  const [note, setNote] = useFlash("");
  const [busy, setBusy] = useState("");
  const alertSchool = async (s: SchoolRow) => {
    setBusy(s.id);
    setNote("");
    try {
      const r = await adminFetch<{ school: number; platform: number }>(`/subscriptions/schools/${s.id}/trial-alert`, { method: "POST" });
      setNote(r.school + r.platform > 0
        ? `${s.name}: alert sent (${r.school} to the school, ${r.platform} to Super Admin).`
        : `${s.name}: nothing new was sent. It already went out today, or no email, SMS or WhatsApp provider is set up.`);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "The alert could not be sent.");
    } finally {
      setBusy("");
    }
  };

  const change = async (s: SchoolRow, move: Move, label: string, reload: () => void) => {
    let reason: string | undefined;
    const ask = WHY[move];
    if (ask) {
      const said = await askText(ask);
      if (said === null) return;
      reason = said.trim();
      if (!reason) { await showAlert("A reason is needed."); return; }
    } else if (!await askConfirm(`${label} ${s.name}?`)) return;
    setBusy(s.id);
    setNote("");
    try {
      await adminFetch(`/schools/${s.id}/status-action`, json("POST", { action: move, reason }));
      setNote(`${s.name}: ${move === "suspend" ? "suspended" : move === "deactivate" ? "switched off" : "active again"}.`);
      reload();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "That could not be done.");
    } finally {
      setBusy("");
    }
  };

  return (
    <DashboardPage title="School statistics" subtitle="Schools by status, board, state and plan.">
      {({ schools }, reload) => {
        const live = schools.filter(isLive);
        const inactive = schools.filter((s) => INACTIVE.includes(s.status));
        const suspended = schools.filter((s) => s.status === "Suspended");
        const trial = schools.filter((s) => s.status === "Trial");
        const fresh = schools.filter((s) => s.created_at.slice(0, 10) >= range.from && s.created_at.slice(0, 10) <= range.to).length;
        const count = (st: string) => schools.filter((s) => s.status === st).length;

        const table = (list: SchoolRow[], last: "joined" | "renews" | "reason", title: string, empty = "No schools in this group.") => (
          <Panel title={title} sub={`${list.length} school${list.length === 1 ? "" : "s"}`}>
            <SimpleTable
              head={[{ h: "School" }, { h: "Board" }, { h: "State" }, { h: "Plan" }, { h: "Students", right: true }, { h: "Status" }, { h: last === "reason" ? "Reason" : last === "renews" ? "Renews" : "Joined" }, { h: "" }]}
              empty={empty}
              rows={list.map((s) => [
                <div key="s"><p className="font-semibold text-slate-900">{s.name}</p><p className="text-xs text-slate-400">{s.code}{s.city ? ` · ${s.city}` : ""}</p></div>,
                s.board ? <Tag key="b">{s.board}</Tag> : "—",
                s.state || "—",
                <PlanTag key="p" code={s.plan_code} name={s.plan_name} />,
                num(s.students),
                <StatusPill key="st" status={s.status} />,
                last === "reason" ? REASON[s.status] ?? "—" : last === "renews" ? fmtDay(s.trial_ends_on ?? s.renews_on) : fmtDay(s.created_at.slice(0, 10)),
                <span key="v" className="flex items-center justify-end gap-1.5">
                  {s.status === "Trial" && <button type="button" disabled={busy === s.id} onClick={() => void alertSchool(s)} className={quiet}>Send alert</button>}
                  {(MOVES[s.status] ?? []).map((m) => <button key={m.label} type="button" disabled={busy === s.id} onClick={() => void change(s, m.move, m.label, reload)} className={m.move === "activate" || m.move === "reactivate" ? main : quiet}>{m.label}</button>)}
                  <ViewButton href={`/super-admin/schools/${s.id}`} />
                </span>,
              ])}
            />
          </Panel>
        );

        return (
          <>
            {note && <Toast>{note}</Toast>}
            {tab === "total" && (
              <>
                <Tiles items={[
                  { label: "Total schools", value: num(schools.length), sub: "Registered on the platform" },
                  { label: "Active", value: num(count("Active")), sub: "Paid and in use" },
                  { label: "Trial", value: num(count("Trial")), sub: "On a free trial" },
                  { label: "Inactive", value: num(inactive.length), sub: "Overdue, expired or switched off" },
                  { label: "Suspended", value: num(suspended.length), sub: "Turned off by the team" },
                  { label: "New in period", value: num(fresh), sub: range.label },
                ]} />
                <div className="grid gap-5 lg:grid-cols-2">
                  <Panel title="By board"><CountBars rows={groupCount(schools, (s) => s.board)} /></Panel>
                  <Panel title="By state"><CountBars rows={groupCount(schools, (s) => s.state)} /></Panel>
                </div>
                {table(schools, "joined", "All schools")}
              </>
            )}

            {tab === "active" && (
              <>
                <Tiles items={[
                  { label: "Active & trial", value: num(live.length), sub: "Live on the platform" },
                  { label: "Students", value: num(live.reduce((a, s) => a + s.students, 0)), sub: "In live schools" },
                  { label: "On trial", value: num(count("Trial")), sub: "Convert before the trial ends" },
                  { label: "Annual value", value: `₹${(live.reduce((a, s) => a + s.arr_paise, 0) / 100 / 100000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}L`, sub: "Before GST" },
                ]} />
                {table(live, "renews", "Active schools")}
              </>
            )}

            {tab === "inactive" && (
              <>
                <Tiles items={[
                  { label: "Inactive", value: num(inactive.length), sub: "Not using the platform" },
                  { label: "Overdue", value: num(count("Overdue")), sub: "Payment late" },
                  { label: "Expired", value: num(count("Expired")), sub: "Did not renew" },
                  { label: "Switched off", value: num(count("Inactive")), sub: "Turned off by the school or the team" },
                ]} />
                {table(inactive, "reason", "Inactive schools")}
              </>
            )}

            {tab === "suspended" && (
              <>
                <Tiles items={[
                  { label: "Suspended", value: num(suspended.length), sub: "Turned off by the platform team" },
                  { label: "Students affected", value: num(suspended.reduce((a, s) => a + s.students, 0)), sub: "Cannot sign in" },
                  { label: "Annual value", value: `₹${(suspended.reduce((a, s) => a + s.arr_paise, 0) / 100 / 100000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}L`, sub: "At risk while suspended" },
                ]} />
                {table(suspended, "reason", "Suspended schools", "No school is suspended.")}
              </>
            )}

            {tab === "trial" && (
              <>
                <Tiles items={[
                  { label: "On trial", value: num(trial.length), sub: "Free trial running" },
                  { label: "Students", value: num(trial.reduce((a, s) => a + s.students, 0)), sub: "In schools on trial" },
                  { label: "Potential value", value: `₹${(trial.reduce((a, s) => a + s.arr_paise, 0) / 100 / 100000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}L`, sub: "If all convert" },
                ]} />
                {table(trial, "renews", "Trial schools", "No school is on trial.")}
              </>
            )}
          </>
        );
      }}
    </DashboardPage>
  );
}
