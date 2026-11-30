"use client";

import { useState } from "react";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { useManagement } from "../context";
import { AMBER, BLUE, BarRows, BranchBar, Empty, Grid, Loading, Note, Page, Table, Tile, cell, dmy, num, pc } from "./ui";

interface Academics {
  schools: string[];
  tests: { name: string; held: string; by: (number | null)[] }[];
  pass: { exam: string; rows: { label: string; pct: number | null }[] } | null;
  attendance: { month: string; whole: number | null; by: (number | null)[] }[];
}
interface Cards { term: string; year: string; complete: number; total: number; parents: number; reflections: number; cards: number; stages: { name: string; pct: number }[] }
const month = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
const PATH = "/management/academics";

export function ResultsByBranchPage() {
  const { me } = useManagement();
  const [school, setSchool] = useState("");
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 print:hidden">
        <label className="flex items-center gap-2 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] py-0.5 pl-3.5 pr-2 text-[13px] text-[#026f9b]">
          Branch
          <SearchSelect aria-label="Branch" value={school} onChange={(e) => setSchool(e.target.value)} className="cursor-pointer bg-transparent py-1.5 font-semibold text-slate-900 outline-none">
            <option value="">All branches</option>
            {me.branches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
          </SearchSelect>
        </label>
      </div>
      <Page<Academics> key={school} path={`${PATH}${school ? `?school=${school}` : ""}`}>
        {(d) => (
          <>
            <Table title="Test averages" noun="tests" head={["Test", "Held", ...d.schools]} rows={d.tests.map((t) => [cell(t.name), cell(t.held, dmy(t.held)), ...t.by.map((v) => cell(v, v === null ? "Not held" : `${v}%`))])} empty="No test with marks yet this year." />
            {d.pass && <div className="mt-5"><Panel title={`${d.pass.exam} · pass rate`} sub="% of students passing"><BarRows rows={d.pass.rows.filter((r) => r.pct !== null).map((r) => ({ label: r.label, value: r.pct!, max: 100, text: `${r.pct}%` }))} /></Panel></div>}
          </>
        )}
      </Page>
    </>
  );
}
export function AttendanceByBranchPage() {
  return (
    <Page<Academics> path={PATH}>
      {(d) => (
        <>
          <Table title="Attendance by month" noun="months" head={["Month", ...(d.schools.length > 1 ? ["Whole group"] : []), ...d.schools]}
            rows={d.attendance.map((m) => [cell(month(m.month)), ...(d.schools.length > 1 ? [cell(m.whole, pc(m.whole))] : []), ...m.by.map((v) => cell(v, pc(v)))])} empty="No attendance yet." />
          <Note>The current month is month to date.</Note>
        </>
      )}
    </Page>
  );
}
export function HolisticPage() {
  const [school, setSchool] = useState("");
  const { data: d, error } = useLoad(() => schoolFetch<Cards>(`/management/progress-cards${school ? `?school=${school}` : ""}`), [school]);
  const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}% of cards` : "No card yet");
  return (
    <div data-report>
      <BranchBar value={school} onChange={setSchool} />
      <ErrorBanner message={error} />
      {!d ? !error && <Loading /> : !d.total ? <Empty title="No students to show" note="Progress cards come from the teachers' portals and the School Admin's examinations." /> : (
        <>
          <Grid min={220}>
            <Tile label="Cards complete" value={num(d.complete)} sub={`of ${num(d.total)} students`} bg={BLUE} />
            <Tile label="Parent observations" value={num(d.parents)} sub={share(d.parents, d.cards)} bg={BLUE} />
            <Tile label="Student reflections" value={num(d.reflections)} sub={share(d.reflections, d.cards)} bg={BLUE} />
            <Tile label="Due" value="—" sub="No due date is recorded" bg={AMBER} tone="text-[#8a5a0b]" />
          </Grid>
          <div className="mt-5"><Panel title="By stage" sub={[d.term, d.year].filter(Boolean).join(", ")}><BarRows rows={d.stages.map((s) => ({ label: s.name, value: s.pct, max: 100, text: `${s.pct}%` }))} /></Panel></div>
        </>
      )}
    </div>
  );
}
