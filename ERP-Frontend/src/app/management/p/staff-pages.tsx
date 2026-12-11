"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { useCan } from "./form";
import { AMBER, BLUE, BarRows, BranchBar, Empty, GREEN, Grid, Loading, Note, Page, Pair, Status, Table, Tile, blueBtn, cell, dmy, money, num, pc, pillBtn } from "./ui";
import { showAlert } from "@/components/admin/dialog";

const NO_HR = <Empty title="No school here has HR & Payroll" note="These figures come from each school's HR portal." />;

// ═════════════ staff ═════════════
interface Staff { total: number; present: number; on_leave: number; leave_waiting: number; open_posts: number; open_names: string[]; rows: { school: string; staff: number; teaching: number; non_teaching: number; ratio: number | null }[] }
export function StrengthStaffPage() {
  return (
    <Page<Staff> path="/management/staff-strength">
      {(d) => (
        <>
          <Grid min={240}>
            <Tile label="Staff" value={num(d.total)} sub={`Present today ${num(d.present)}`} bg={BLUE} />
            <Tile label="On leave" value={num(d.on_leave)} sub={`${d.leave_waiting} leave request${d.leave_waiting === 1 ? "" : "s"} waiting`} bg={AMBER} tone="text-[#8a5a0b]" />
            <Tile label="Open posts" value={num(d.open_posts)} sub={d.open_names.join(", ") || "None"} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Table title="Staff by branch" noun="branches" head={["Branch", "Staff", "Teaching", "Non-teaching", "Students per teacher"]} rows={d.rows.map((r) => [cell(r.school), cell(r.staff), cell(r.teaching), cell(r.non_teaching), cell(r.ratio, r.ratio === null ? "—" : `${r.ratio.toFixed(1)} : 1`)])} /></div>
        </>
      )}
    </Page>
  );
}

// ═════════════ payroll ═════════════
interface Run { month: string; label: string; staff: number; gross: number; net: number; status: string; paid_on: string }
interface Payroll { has_payroll: boolean; year: string; as_of: string; latest: Run | null; salaries: number | null; salaries_pct: number | null; months: Run[] }
export function PayrollPage() {
  const [school, setSchool] = useState("");
  const { data: d, error } = useLoad(() => schoolFetch<Payroll>(`/management/payroll${school ? `?school=${school}` : ""}`), [school]);
  return (
    <div data-report>
      <BranchBar value={school} onChange={setSchool} year={d?.year} asOf={d?.as_of} />
      <ErrorBanner message={error} />
      {!d ? !error && <Loading /> : !d.has_payroll ? NO_HR : (
        <>
          <Grid min={300}>
            <Tile label={d.latest ? `${d.latest.label} gross` : "Latest gross"} value={money(d.latest?.gross)} sub={d.latest ? `Net ${money(d.latest.net)}` : "No pay run yet"} bg={BLUE} />
            <Tile label="Salaries this year" value={money(d.salaries)} sub={d.salaries_pct === null ? "No accounts yet" : `${d.salaries_pct}% of all spending`} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Table title="Payroll runs" noun="runs" head={["Month", "Staff", "Gross", "Net pay", "Status", "Paid"]}
            rows={d.months.map((r) => [cell(r.month, r.label), cell(r.staff), cell(r.gross, money(r.gross)), cell(r.net, money(r.net)), cell(r.status, <Status status={r.status} />), cell(r.paid_on, r.paid_on ? dmy(r.paid_on) : "—")])} empty="No pay run yet." /></div>
          <Note>Totals only. Individual pay stays in each school&apos;s HR and Fee &amp; Finance portals.</Note>
        </>
      )}
    </div>
  );
}

// ═════════════ HR analytics ═════════════
interface Point { label: string; value: number }
interface Analytics { has_hr: boolean; year: string; headcount: number; teaching: number; non_teaching: number; exits: number; attrition: number | null; payroll: Point | null; leave_per_person: number | null; headcount_by_month: Point[]; payroll_by_month: Point[]; leave_by_month: Point[]; exits_by_dept: { label: string; count: number }[]; exit_reasons: { label: string; count: number }[] }
const series = (l: Point[], text: (n: number) => string) => l.map((x) => ({ label: x.label, value: x.value, max: Math.max(1, ...l.map((y) => y.value)), text: text(x.value) }));
const counts = (l: { label: string; count: number }[]) => l.map((x) => ({ label: x.label, value: x.count, max: Math.max(1, ...l.map((y) => y.count)), text: String(x.count) }));
export function AnalyticsPage() {
  return (
    <Page<Analytics> path="/management/hr-analytics">
      {(d) => !d.has_hr ? NO_HR : (
        <>
          <Grid min={220}>
            <Tile label="Headcount" value={num(d.headcount)} sub={`${num(d.teaching)} teaching · ${num(d.non_teaching)} non-teaching`} bg={BLUE} />
            <Tile label="Attrition · last 12 months" value={pc(d.attrition)} sub={`${d.exits} exit${d.exits === 1 ? "" : "s"}`} bg={BLUE} />
            <Tile label={`Payroll cost${d.payroll ? ` · ${d.payroll.label}` : ""}`} value={money(d.payroll?.value)} sub={d.payroll ? "Gross" : "No pay run yet"} bg={BLUE} />
            <Tile label="Leave per person" value={d.leave_per_person === null ? "—" : `${d.leave_per_person} days`} sub="A month, average" bg={BLUE} />
          </Grid>
          <Pair>
            <Panel title="Headcount by month" sub={d.year}><BarRows rows={series(d.headcount_by_month, num)} /></Panel>
            <Panel title="Payroll cost by month" sub="Gross"><BarRows rows={series(d.payroll_by_month, money)} /></Panel>
            <Panel title="Exits by department" sub="Last 12 months"><BarRows rows={counts(d.exits_by_dept)} /></Panel>
            <Panel title="Leave taken per person" sub="Days a month, all types"><BarRows rows={series(d.leave_by_month, (n) => `${n} days`)} /></Panel>
          </Pair>
          <div className="mt-5"><Panel title="Where staff leave from" sub="Exit reasons, last 12 months"><BarRows rows={counts(d.exit_reasons)} /></Panel></div>
        </>
      )}
    </Page>
  );
}

// ═════════════ statutory compliance ═════════════
interface Filing { id: string; school: string; writable: boolean; due_on: string; what: string; where_to: string; period: string; status: string; proof: string | null }
interface Compliance { items: Filing[]; soon: number; soon_note: string; overdue: number; filed: number; next: { what: string; due_on: string } | null }
function FileNow({ id, onDone }: { id: string; onDone: () => void }) {
  const [proof, setProof] = useState(""); const [busy, setBusy] = useState(false);
  const file = async () => {
    setBusy(true);
    try { await schoolFetch(`/management/compliance/${id}/filed`, json("POST", { proof })); onDone(); }
    catch (e) { await showAlert(e instanceof Error ? e.message : "That did not work."); setBusy(false); }
  };
  return (
    <span className="flex justify-end gap-2">
      <input aria-label="Challan or acknowledgement number" placeholder="Challan or ack no." value={proof} maxLength={80} onChange={(e) => setProof(e.target.value)} className="w-32 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[12.5px]" />
      <button type="button" disabled={busy || proof.trim().length < 2} className={blueBtn} onClick={() => void file()}>Mark filed</button>
    </span>
  );
}
export function CompliancePage() {
  const can = useCan()("compliance");
  return (
    <Page<Compliance> path="/management/compliance">
      {(d, reload) => (
        <>
          <Grid min={220}>
            <Tile label="Due in the next 14 days" value={d.soon} sub={d.soon_note || "none"} bg={AMBER} tone="text-[#8a5a0b]" />
            <Tile label="Overdue" value={d.overdue} sub={d.overdue ? "File these now" : "none"} bg={d.overdue ? "bg-[#fde3e1]" : GREEN} />
            <Tile label="Filed" value={d.filed} sub="On the calendar" bg={BLUE} />
            <Tile label="Next return" value={<span className="whitespace-normal">{d.next?.what ?? "—"}</span>} sub={d.next ? dmy(d.next.due_on) : undefined} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Table title="Compliance calendar" noun="items" head={["Due", "What", "Where", "For", "Branch", "Status", "Proof"]}
            rows={d.items.map((x) => [cell(x.due_on, dmy(x.due_on)), cell(x.what), cell(x.where_to), cell(x.period), cell(x.school), cell(x.status, <Status status={x.status} />), cell(x.proof)])}
            actions={d.items.map((x) => (can && x.writable && x.status !== "Filed" ? <FileNow key={x.id} id={x.id} onDone={reload} /> : null))}
            empty="No compliance calendar yet. HR sets it up in the HR portal." /></div>
        </>
      )}
    </Page>
  );
}

// ═════════════ the Principal's leave ═════════════
interface Leave { id: string; school: string; name: string; type: string; from: string; to: string; days: number; reason: string; status: string }
export function PrincipalLeavePage() {
  const can = useCan()("principal-leave");
  const [error, setError] = useState("");
  return (
    <Page<{ items: Leave[] }> path="/management/principal-leave">
      {(d, reload) => {
        const decide = async (id: string, action: "approve" | "reject") => {
          setError("");
          try { await schoolFetch(`/management/principal-leave/${id}`, json("POST", { action })); reload(); }
          catch (e) { setError(e instanceof Error ? e.message : "That did not work."); }
        };
        if (!d.items.length) return <p className="rounded-2xl border border-[#bfe3d5] bg-[#eef8f4] px-4 py-3 text-[13px] text-slate-800">No leave requests from the Principal.</p>;
        return (
          <>
            <ErrorBanner message={error} />
            <Table title="Principal's leave" noun="requests" head={["Principal", "Branch", "Type", "From", "To", "Days", "Reason", "Status"]}
              rows={d.items.map((l) => [cell(l.name), cell(l.school), cell(l.type), cell(l.from, dmy(l.from)), cell(l.to, dmy(l.to)), cell(l.days), cell(l.reason), cell(l.status, <Status status={l.status} />)])}
              actions={d.items.map((l) => (can && l.status === "Pending" ? <span key={l.id} className="flex justify-end gap-2"><button type="button" className={pillBtn} onClick={() => void decide(l.id, "reject")}>Reject</button><button type="button" className={blueBtn} onClick={() => void decide(l.id, "approve")}>Approve</button></span> : null))} />
          </>
        );
      }}
    </Page>
  );
}
