"use client";

import { useEffect, useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { usePoll } from "@/lib/use-poll";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { AMBER, BLUE, BarRows, BranchBar, Empty, GREEN, Grid, Loading, Note, Page, Pair, Table, Tile, amounts, cell, dmy, money, num, pc } from "./ui";

const NO_FEES = <Empty title="No school here has Fee Management" note="These figures come from each school's Fee & Finance portal." />;
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" });

// ═════════════ live dashboard ═════════════
interface Live {
  has_fees: boolean; today: string; stamp: string;
  tiles: { today: { amount: number; receipts: number }; month: { amount: number; receipts: number }; outstanding: { amount: number; overdue_students: number }; revenue: { amount: number; pct_of_budget: number | null }; concessions: { amount: number; pct_of_billed: number | null } };
  by_hour: { label: string; total: number }[]; buckets: { label: string; total: number }[]; concessions: { label: string; total: number }[];
  recent: { amount: number; student: string; mode: string; at: string; school: string }[];
  revenue_table: { head: string; budget: number | null; actual: number; variance: number | null }[];
}
export function LivePage() {
  const { data: d, error, reload } = useLoad(() => schoolFetch<Live>("/management/finance-live"), []);
  usePoll(reload, 30_000);
  const [first, setFirst] = useState<number | null>(null); // today's receipts when the page was opened
  useEffect(() => { if (d && first === null) setFirst(d.tiles.today.receipts); }, [d, first]); // eslint-disable-line react-hooks/set-state-in-effect
  if (!d) return error ? <ErrorBanner message={error} /> : <Loading />;
  if (!d.has_fees) return NO_FEES;
  const t = d.tiles; const fresh = first === null ? 0 : Math.max(0, t.today.receipts - first);
  const max = (l: { total: number }[]) => Math.max(1, ...l.map((x) => x.total));
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <p role="status" className="mb-5 flex items-center gap-2 rounded-full bg-[#d9efe8] px-4 py-2.5 text-[12.5px] font-semibold text-[#065740]"><span className="size-2 rounded-full bg-[#065740]" aria-hidden="true" />Live · last updated {clock(d.stamp)} · {fresh} new payment{fresh === 1 ? "" : "s"} since you opened this</p>
      <Grid min={170}>
        <Tile label="Collected today" value={rupees(t.today.amount)} sub={`${num(t.today.receipts)} receipts`} bg={GREEN} />
        <Tile label="This month" value={money(t.month.amount)} sub={`${num(t.month.receipts)} receipts`} bg={BLUE} />
        <Tile label="Outstanding" value={money(t.outstanding.amount)} sub={`${num(t.outstanding.overdue_students)} students overdue`} bg={AMBER} tone="text-[#8a5a0b]" />
        <Tile label="Revenue this year" value={money(t.revenue.amount)} sub={t.revenue.pct_of_budget === null ? "No budget set" : `${t.revenue.pct_of_budget}% of budget to date`} bg={BLUE} />
        <Tile label="Concessions given" value={money(t.concessions.amount)} sub={t.concessions.pct_of_billed === null ? undefined : `${t.concessions.pct_of_billed}% of billed fees`} bg={BLUE} />
      </Grid>
      <Pair>
        <Panel title="Today by the hour" sub={dmy(d.today)}><BarRows rows={d.by_hour.map((h) => ({ label: h.label, value: h.total, max: max(d.by_hour), text: money(h.total) }))} /></Panel>
        <Panel title="Payments as they land" sub="From the gateway, counter and bank">
          {d.recent.length ? <ul className="px-4 py-2">{d.recent.map((r, i) => <li key={i} className="flex items-center gap-2 border-t border-slate-100 py-2.5 text-[12.5px] first:border-t-0"><b className="text-[13px] text-slate-900">{rupees(r.amount)}</b><span className="min-w-0 flex-1 truncate text-slate-600">{[r.student, r.school, r.mode].filter(Boolean).join(" · ")}</span><span className="text-[11.5px] text-slate-500">{r.at}</span></li>)}</ul> : <p className="p-6 text-center text-sm text-slate-400">No payment yet today.</p>}
        </Panel>
        <Panel title="Outstanding by age" sub="All fee heads"><BarRows rows={d.buckets.map((b) => ({ label: b.label, value: b.total, max: max(d.buckets), text: money(b.total) }))} /></Panel>
        <Panel title="Concessions given this year" sub="By type"><BarRows rows={d.concessions.map((c) => ({ label: c.label, value: c.total, max: max(d.concessions), text: money(c.total) }))} /></Panel>
      </Pair>
      <div className="mt-5"><Table title="Revenue against budget" noun="heads" search={false} head={["Head", "Budget to date", "Actual", "Variance"]}
        rows={d.revenue_table.map((r) => [cell(r.head), cell(r.budget, money(r.budget)), cell(r.actual, money(r.actual)), cell(r.variance, r.variance === null ? "—" : <span className={r.variance < 0 ? "text-[#ac2c28]" : "text-[#065740]"}>{r.variance > 0 ? "+" : ""}{money(r.variance)}</span>)])} empty="No budget or collection yet." /></div>
    </div>
  );
}

// ═════════════ fee collection ═════════════
interface Collection { has_fees: boolean; year: string; as_of: string; billed: number; collected: number; collected_pct: number | null; outstanding: number; overdue_students: number; this_month: number; today: number; months: { label: string; total: number }[] }
export function CollectionPage() {
  const [school, setSchool] = useState("");
  const { data: d, error } = useLoad(() => schoolFetch<Collection>(`/management/fee-collection${school ? `?school=${school}` : ""}`), [school]);
  return (
    <div data-report>
      <BranchBar value={school} onChange={setSchool} year={d?.year} asOf={d?.as_of} />
      <ErrorBanner message={error} />
      {!d ? !error && <Loading /> : !d.has_fees ? NO_FEES : (
        <>
          <Grid min={200}>
            <Tile label="Billed for the year" value={money(d.billed)} sub="All fee heads" bg={BLUE} />
            <Tile label="Collected" value={money(d.collected)} sub={d.collected_pct === null ? "Nothing due yet" : `${d.collected_pct}% of dues to date`} bg={GREEN} />
            <Tile label="Outstanding" value={money(d.outstanding)} sub={`${num(d.overdue_students)} students overdue`} bg={AMBER} tone="text-[#8a5a0b]" />
            <Tile label="This month" value={money(d.this_month)} sub={`Today ${money(d.today)}`} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Panel title="Collected by month" sub="₹"><BarRows rows={d.months.map((m) => ({ label: m.label, value: m.total, max: Math.max(1, ...d.months.map((x) => x.total)), text: money(m.total) }))} /></Panel></div>
        </>
      )}
    </div>
  );
}

// ═════════════ outstanding ═════════════
interface Out { items: { school: string; outstanding: number; students: number; note: string }[]; reminder: { on: string; students: number } | null; concessions_waiting: number }
export function OutstandingPage() {
  return (
    <Page<Out> path="/management/outstanding">
      {(d) => (
        <>
          <Table title="Outstanding by branch" noun="branches" head={["Branch", "Outstanding", "Students overdue", "Note"]} rows={d.items.map((x) => [cell(x.school), cell(x.outstanding, money(x.outstanding)), cell(x.students), cell(x.note)])} empty="No school here has Fee Management." />
          <Note>{d.reminder ? `Last reminder: ${dmy(d.reminder.on)}, for ${num(d.reminder.students)} students. ` : "No fee reminder has been sent yet. "}Concessions waiting for approval: {d.concessions_waiting}.</Note>
        </>
      )}
    </Page>
  );
}

// ═════════════ income and expenditure ═════════════
interface Income { has_books: boolean; year: string; as_of: string; income: number; concessions: number; spending: number; surplus: number; surplus_pct: number | null; salaries_pct: number | null; income_lines: { name: string; amount: number }[]; expense_lines: { name: string; amount: number }[] }
export function IncomePage() {
  const [school, setSchool] = useState("");
  const { data: d, error } = useLoad(() => schoolFetch<Income>(`/management/income-spending${school ? `?school=${school}` : ""}`), [school]);
  return (
    <div data-report>
      <BranchBar value={school} onChange={setSchool} year={d?.year} asOf={d?.as_of} />
      <ErrorBanner message={error} />
      {!d ? !error && <Loading /> : !d.has_books ? <Empty title="No accounts yet" note="This fills in from each school's Fee & Finance accounts once money is recorded." /> : (
        <>
          <Grid min={240}>
            <Tile label="Income" value={money(d.income)} sub={`After ${money(d.concessions)} concessions`} bg={BLUE} />
            <Tile label="Expenditure" value={money(d.spending)} sub={d.salaries_pct === null ? undefined : `Salaries are ${pc(d.salaries_pct)} of spend`} bg={BLUE} />
            <Tile label="Surplus" value={money(d.surplus)} sub={d.surplus_pct === null ? undefined : `${d.surplus_pct}% of income`} bg={BLUE} />
          </Grid>
          <Pair>
            <Panel title="Income by head" sub="₹"><BarRows rows={amounts(d.income_lines)} /></Panel>
            <Panel title="Expenditure by head" sub="₹"><BarRows rows={amounts(d.expense_lines)} /></Panel>
          </Pair>
        </>
      )}
    </div>
  );
}
