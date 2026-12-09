"use client";

import { useRouter } from "next/navigation";
import { AlertsAndNotifications } from "@/components/admin/alerts-view";
import Link from "next/link";
import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { useManagement } from "../context";
import { AMBER, BLUE, BarRows, GREEN, Grid, Loading, Note, Page, Pair, SOURCE_NOTE, Status, Table, Tile, cell, dmy, money, num, pillBtn } from "./ui";

interface Alert { key: string; area: string; what: string; branch: string; status: string; href: string; read?: boolean }
interface Overview {
  year: string; as_of: string;
  tiles: {
    students: { total: number; split: { label: string; count: number }[] };
    present: { present: number; pct: number | null; absent: number } | null;
    fees: { collected: number; pct: number | null } | null;
    outstanding: { amount: number; overdue: number; students: number } | null;
    staff: { total: number; present: number };
    surplus: { surplus: number; income: number; spending: number } | null;
  };
  fee_months: { label: string; total: number }[];
  attendance_months: { label: string; pct: number }[];
  attention: Alert[];
}

const open = (a: Alert, after?: () => void) => <Link key={a.key} href={a.href} onClick={after} className={pillBtn}>Open</Link>;
const alertRows = (list: Alert[]) => list.map((a) => [cell(a.area), cell(a.what), cell(a.branch), cell(a.status, <Status status={a.status} />)]);
const time = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
const NONE = "Not in your schools' plans";

export function OverviewPage() {
  const { me } = useManagement();
  const [school, setSchool] = useState("");
  const { data, error } = useLoad(() => schoolFetch<Overview>(`/management/overview${school ? `?school=${school}` : ""}`), [school]);
  return (
    <div data-report>
      <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 print:hidden">
        <label className="flex items-center gap-2 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] py-0.5 pl-3.5 pr-2 text-[13px] text-[#026f9b]">
          Branch
          <SearchSelect aria-label="Branch" value={school} onChange={(e) => setSchool(e.target.value)} className="cursor-pointer bg-transparent py-1.5 font-semibold text-slate-900 outline-none">
            <option value="">All branches</option>
            {me.branches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </SearchSelect>
        </label>
        {data && <span className="ml-auto block pr-1 text-[12px] text-slate-500">{data.year ? `Academic year ${data.year} · ` : ""}as of {time(data.as_of)}</span>}
      </div>
      <ErrorBanner message={error} />
      {!data ? !error && <Loading /> : (() => {
          const d = data;
          const t = d.tiles;
          const top = Math.max(1, ...d.fee_months.map((m) => m.total));
          return (
            <>
              <Grid min={150}>
                <Tile label="Students" value={num(t.students.total)} sub={t.students.split.map((s) => `${s.label} ${num(s.count)}`).join(" · ")} bg={BLUE} />
                <Tile label="Present today" value={t.present ? `${num(t.present.present)}${t.present.pct === null ? "" : ` · ${t.present.pct}%`}` : "—"} sub={t.present ? (t.present.pct === null ? "Not marked yet" : `${num(t.present.absent)} absent`) : NONE} bg={GREEN} />
                <Tile label="Fees collected" value={money(t.fees?.collected)} sub={t.fees ? (t.fees.pct === null ? "Nothing due yet" : `${t.fees.pct}% of dues to date`) : NONE} bg={GREEN} />
                <Tile label="Outstanding" value={money(t.outstanding?.amount)} sub={t.outstanding ? `${num(t.outstanding.students)} students overdue` : NONE} bg={AMBER} tone="text-[#8a5a0b]" />
                <Tile label="Staff" value={num(t.staff.total)} sub={`Present ${num(t.staff.present)}`} bg={BLUE} />
                <Tile label="Surplus this year" value={money(t.surplus?.surplus)} sub={t.surplus ? `Income ${money(t.surplus.income)} · spend ${money(t.surplus.spending)}` : "No accounts yet"} bg={BLUE} />
              </Grid>
              <Pair>
                <Panel title="Fee collection by month" sub={`${d.year ? `${d.year} · ` : ""}₹`}><BarRows rows={d.fee_months.map((m) => ({ label: m.label, value: m.total, max: top, text: money(m.total) }))} /></Panel>
                <Panel title="Attendance by month" sub="% of students present"><BarRows rows={d.attendance_months.map((m) => ({ label: m.label, value: m.pct, max: 100, text: `${m.pct}%` }))} /></Panel>
              </Pair>
              <div className="mt-5"><Table title="Needs your attention" noun="items" search={false} head={["Area", "What", "Branch", "Status"]} rows={alertRows(d.attention)} actions={d.attention.map((a) => open(a))} empty="Nothing needs your attention." /></div>
              <Note>{SOURCE_NOTE}</Note>
            </>
          );
      })()}
    </div>
  );
}

interface Comparison { as_on: string; branches: string[]; rows: { measure: string; values: string[]; whole: string }[] }
export function ComparisonPage() {
  return (
    <Page<Comparison> path="/management/comparison">
      {(d) => (
        <>
          <Table title="Branch comparison" noun="measures" search={false} head={["Measure", ...d.branches, "Whole group"]} rows={d.rows.map((r) => [cell(r.measure), ...r.values.map((v) => cell(v)), cell(r.whole, <b>{r.whole}</b>)])} />
          <Note>As on {dmy(d.as_on)}. {SOURCE_NOTE}</Note>
        </>
      )}
    </Page>
  );
}

export function NotificationsPage() {
  const { refresh } = useManagement();
  const router = useRouter();
  const r = useLoad(() => schoolFetch<{ items: Alert[] }>("/management/notifications"), []);
  const read = (keys: string[]) => { if (keys.length) void schoolFetch("/management/notifications/read", json("POST", { keys })).then(() => { r.reload(); refresh(); }, () => undefined); };
  const items = r.data?.items ?? [];
  return (
    <div>
      <ErrorBanner message={r.error} />
      <AlertsAndNotifications loading={!r.data}
        items={items.map((a) => ({ key: a.key, title: a.what, detail: [a.area, a.branch, a.status].filter(Boolean).join(" · "), severity: "warning" as const, unread: !a.read }))}
        onOpen={(key) => { const a = items.find((x) => x.key === key); if (!a) return; read([a.key]); router.push(a.href); }}
        onReadAll={() => read(items.filter((a) => !a.read).map((a) => a.key))} />
    </div>
  );
}
