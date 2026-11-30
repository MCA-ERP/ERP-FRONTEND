"use client";

import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { Chip } from "@/components/admin/dash-ui";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { SearchSelect } from "@/components/ui/search-select";
import { Head, redBtn } from "../../teacher/t/head";
import { useCan } from "./form";
import { BLUE, BarRows, Empty, Grid, Loading, Note, Page, Table, Tile, blueBtn, cell, dmy, num, pillBtn } from "./ui";

const NONE = "No school here has admissions in its plan.";

// ═════════════ funnel ═════════════
interface Funnel { year: string; schools: string[]; steps: { step: string; by: number[]; whole: number }[]; conversion: { label: string; pct: number | null }[]; seats: { class_name: string; seats: number }[] }
export function FunnelPage() {
  const { data: d, error } = useLoad(() => schoolFetch<Funnel>("/management/funnel"), []);
  return (
    <div data-report>
      <Head title={`Funnel${d?.year ? ` ${d.year}` : ""}`} subtitle="Admissions by branch, from the Admissions portal." />
      <ErrorBanner message={error} />
      {!d ? !error && <Loading /> : !d.schools.length ? <Empty title="No admissions yet" note={NONE} /> : (
        <>
          <Table title={`Admission funnel ${d.year}`.trim()} noun="steps" head={["Step", ...d.schools, "Whole group"]} rows={d.steps.map((s) => [cell(s.step), ...s.by.map((n) => cell(n)), cell(s.whole, <b>{num(s.whole)}</b>)])} />
          <div className="mt-5"><Panel title="Conversion" sub="Admitted as % of enquiries"><BarRows rows={d.conversion.filter((c) => c.pct !== null).map((c) => ({ label: c.label, value: c.pct!, max: 100, text: `${c.pct}%` }))} /></Panel></div>
          <Note>{d.seats.length ? `Seats${d.year ? ` for ${d.year}` : ""}: ${d.seats.map((s) => `${s.class_name} ${s.seats}`).join(", ")}.` : "No class seats are set in the Admissions portal yet."}</Note>
        </>
      )}
    </div>
  );
}

export function StrengthPage() {
  return (
    <Page<{ schools: string[]; rows: { class_name: string; by: (number | null)[]; total: number }[]; total: number }> path="/management/student-strength">
      {(d) => (
        <>
          <Table title="Student strength by class" noun="classes" head={["Class", ...d.schools, "Whole group"]} rows={d.rows.map((r) => [cell(r.class_name), ...r.by.map((n) => cell(n)), cell(r.total, <b>{num(r.total)}</b>)])} empty="No students yet." />
          <Note>{num(d.total)} students on the rolls this academic year.</Note>
        </>
      )}
    </Page>
  );
}

// ═════════════ seat matrix ═════════════
interface Seats { year: string; categories: string[]; tiles: { category: string; confirmed: number; seats: number; open: number }[]; rows: { name: string; total: number; open: number; categories: Record<string, { seats: number; confirmed: number }> }[] }
export function SeatMatrixPage() {
  return (
    <Page<Seats> path="/management/seat-matrix">
      {(d) => !d.rows.length ? <Empty title="No seat matrix yet" note="It appears once a school sets up its admission programmes in the Admissions portal." /> : (
        <>
          <Grid min={200}>{d.tiles.map((t) => <Tile key={t.category} label={t.category} value={`${num(t.confirmed)} / ${num(t.seats)}`} sub={`${num(t.open)} open`} bg={BLUE} />)}</Grid>
          <div className="mt-5"><Table title="Seat matrix · confirmed / seats" search={false} head={["Class", "Total", ...d.categories, "Open"]}
            rows={d.rows.map((r) => [cell(r.name), cell(r.total), ...d.categories.map((c) => { const x = r.categories[c]; return cell(x ? `${x.confirmed} / ${x.seats}` : "", x && x.seats ? `${x.confirmed} / ${x.seats}` : <span className="text-slate-400">—</span>); }), cell(r.open, <b>{r.open}</b>)])} /></div>
          <Note>Updates as offers are confirmed. Seats, categories and their rules are set in each school&apos;s admission settings.</Note>
        </>
      )}
    </Page>
  );
}

// ═════════════ seat tracking ═════════════
interface Offer { id: string; school: string; code: string; child: string; class_name: string; category: string; offered_on: string; accept_by: string; status: string; releasable: boolean; writable: boolean }
interface Tracking { year: string; items: Offer[]; counts: { status: string; count: number }[]; releasable: number }
const TONE: Record<string, "good" | "warn" | "bad" | "info" | "mute"> = { Confirmed: "good", "Fee paid": "good", Accepted: "info", Offered: "info", Expired: "bad" };
export function TrackingPage() {
  const can = useCan()("admissions");
  const { data: d, error, reload } = useLoad(() => schoolFetch<Tracking>("/management/seat-tracking"), []);
  const [busy, setBusy] = useState(""); const [problem, setProblem] = useState(""); const [done, setDone] = useState("");
  const act = async (key: string, path: string, body: unknown, say: (r: { school?: string; expired?: number; offered?: number }) => string) => {
    setBusy(key); setProblem(""); setDone("");
    try { setDone(say(await schoolFetch(path, json("POST", body)))); reload(); }
    catch (e) { setProblem(e instanceof Error ? e.message : "That did not work."); }
    setBusy("");
  };
  const release = () => { if (window.confirm("Mark every offer past its date as expired and offer those seats to the next waitlisted families?")) void act("release", "/management/offers/release", {}, (r) => `${r.expired} expired, ${r.offered} offered to the next family.`); };
  const button = (o: Offer) => {
    if (!can || !o.writable) return null;
    if (o.releasable) return <button type="button" disabled={!!busy} className={blueBtn} onClick={release}>Release and offer next</button>;
    if (o.status === "Fee paid") return <button type="button" disabled={!!busy} className={blueBtn} onClick={() => void act(o.id, `/management/offers/${o.id}`, { action: "confirm" }, () => `${o.code} confirmed.`)}>Confirm admission</button>;
    if (o.status === "Accepted") return <button type="button" disabled={!!busy} className={pillBtn} onClick={() => void act(o.id, `/management/offers/${o.id}`, { action: "fee_link" }, (r) => `Asked the Admissions team of ${r.school} to send the fee link.`)}>Send fee link</button>;
    if (o.status === "Offered") return <button type="button" disabled={!!busy} className={pillBtn} onClick={() => void act(o.id, `/management/offers/${o.id}`, { action: "remind" }, (r) => `Asked the Admissions team of ${r.school} to follow up.`)}>Remind</button>;
    return <span className="text-slate-400">—</span>;
  };
  return (
    <div data-report>
      <Head title="Seat Tracking" subtitle="Every seat offered, from offer to confirmed admission. An offer past its date can be released to the next family on the waitlist." action={can && d?.releasable ? <button type="button" disabled={!!busy} className={redBtn} onClick={release}>Release expired and offer next ({d.releasable})</button> : undefined} />
      <ErrorBanner message={error || problem} />
      {done && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</p>}
      {!d ? !error && <Loading /> : (
        <>
          <Grid min={150}>{d.counts.map((c) => <div key={c.status} className={`rounded-2xl border px-4 py-3.5 ${c.status === "Expired" ? "border-[#f5c2c0] bg-[#fff5f5]" : "border-slate-200 bg-white"}`}><p className="text-[21px] font-bold tabular-nums text-slate-900">{c.count}</p><p className="text-xs text-slate-500">{c.status}</p></div>)}</Grid>
          <div className="mt-5"><Table title={`Seat offers${d.year ? ` · ${d.year}` : ""}`} noun="offers" head={["Application", "Child", "Class", "Branch", "Category", "Offered", "Accept by", "Status"]}
            rows={d.items.map((o) => [cell(o.code), cell(o.child), cell(o.class_name), cell(o.school), cell(o.category), cell(o.offered_on, dmy(o.offered_on)), cell(o.accept_by, dmy(o.accept_by)), cell(o.status, <Chip tone={TONE[o.status] ?? "mute"}>{o.status}</Chip>)])}
            actions={d.items.map((o) => <span key={o.id}>{button(o)}</span>)} empty="No seat has been offered yet." /></div>
          <Note>Reminders and fee links are asked of the school&apos;s Admissions team through its help desk. Confirming needs the family&apos;s sign-ins and fee plan, as in the Admissions portal.</Note>
        </>
      )}
    </div>
  );
}

// ═════════════ merit lists ═════════════
interface Merit {
  schools: { id: string; label: string }[]; school_id: string; programmes: string[]; cutoff: number | null;
  programme: { name: string; test_weight: number; interview_weight: number; seats_on_merit: number; tie_break: string } | null;
  rows: { id: string; rank: number; code: string; child: string; category: string; test: number | null; interview: number | null; score: number | null; state: string }[];
}
export function MeritPage() {
  const can = useCan()("admissions");
  const [school, setSchool] = useState(""); const [programme, setProgramme] = useState("");
  const { data: d, error } = useLoad(() => schoolFetch<Merit>(`/management/merit-list?school=${school}&programme=${encodeURIComponent(programme)}`), [school, programme]);
  const [busy, setBusy] = useState(false); const [problem, setProblem] = useState(""); const [done, setDone] = useState("");
  const p = d?.programme;
  const publish = async () => {
    if (!d || !p || !window.confirm(`No portal publishes merit lists to families yet. Ask the school's Admissions team to publish the ${p.name} list?`)) return;
    setBusy(true); setProblem(""); setDone("");
    try { const r = await schoolFetch<{ school: string }>("/management/merit-list/publish", json("POST", { school: d.school_id, programme: p.name })); setDone(`Asked the Admissions team of ${r.school}.`); }
    catch (e) { setProblem(e instanceof Error ? e.message : "That did not work."); }
    setBusy(false);
  };
  const offered = d?.rows.filter((r) => /Offered|Accepted|Fee paid|Confirmed|Eligible/.test(r.state)).length ?? 0;
  const waiting = d?.rows.filter((r) => r.state === "Waitlist").length ?? 0;
  const weights = p ? [p.test_weight ? `test ${p.test_weight}%` : "", p.interview_weight ? `interview ${p.interview_weight}%` : ""].filter(Boolean).join(" · ") : "";
  const pick = "cursor-pointer bg-transparent py-1.5 font-semibold text-slate-900 outline-none";
  const wrap = "flex items-center gap-2 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] py-0.5 pl-3.5 pr-2 text-[13px] text-[#026f9b]";
  return (
    <div data-report>
      <Head title="Merit Lists" subtitle="Ranked automatically from the assessment results. Seats on merit go from the top; everyone else is on the waitlist." action={can && p ? <button type="button" disabled={busy} className={redBtn} onClick={() => void publish()}>Publish merit list</button> : undefined} />
      <ErrorBanner message={error || problem} />
      {done && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</p>}
      {!d ? !error && <Loading /> : !p ? <Empty title="No merit list yet" note="It appears once a school sets up its admission programmes in the Admissions portal." /> : (
        <>
          <div className="mb-1 flex flex-wrap gap-2.5">
            {d.schools.length > 1 && <label className={wrap}>Branch<SearchSelect aria-label="Branch" className={pick} value={d.school_id} onChange={(e) => { setSchool(e.target.value); setProgramme(""); }}>{d.schools.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</SearchSelect></label>}
            <label className={wrap}>Programme<SearchSelect aria-label="Programme" className={pick} value={p.name} onChange={(e) => { setSchool(d.school_id); setProgramme(e.target.value); }}>{d.programmes.map((n) => <option key={n} value={n}>{n}</option>)}</SearchSelect></label>
          </div>
          <p className="mb-4 text-[12.5px] text-slate-500">Score = {weights} · {p.seats_on_merit} seats on merit · ties: {p.tie_break.toLowerCase()}</p>
          <Grid min={200}>
            <Tile label="Ranked" value={d.rows.filter((r) => r.score !== null).length} sub="Assessment done" bg={BLUE} />
            <Tile label="Offered on merit" value={offered} sub={`Top ${p.seats_on_merit}`} bg={BLUE} />
            <Tile label="Waitlist" value={waiting} sub="In rank order" bg={BLUE} />
            <Tile label="Cut-off score" value={d.cutoff ?? "—"} sub={d.cutoff === null ? undefined : "Last seat on merit"} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Table title={`Merit list · ${p.name}`} noun="candidates" head={["Rank", "Application", "Child", "Category", "Test", "Interview", "Score", "Status"]}
            rows={d.rows.map((r) => [cell(r.rank), cell(r.code), cell(r.child), cell(r.category), cell(r.test), cell(r.interview), cell(r.score, <b>{r.score ?? "—"}</b>), cell(r.state, <Chip tone={r.state === "Waitlist" ? "warn" : r.state === "Not assessed" || r.state === "Expired" ? "mute" : "info"}>{r.state}</Chip>)])} empty="No candidate yet." /></div>
        </>
      )}
    </div>
  );
}
