"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Panel } from "@/components/admin/dash";
import { Modal } from "@/components/admin/ui";
import { Row } from "../../school/s/dash-pages";
import { Head } from "../../teacher/t/head";
import { BLUE, BarRows, Empty, GREEN, Grid, KindFilter, Page, Pair, Status, Table, Tile, blueBtn, cell, money, num, pc, pillBtn, type Kind } from "./ui";

export interface Institution {
  number: number; name: string; code: string; kind: "School" | "College"; board: string; entity: string; head: string; since: number | null;
  branches: { id: string; label: string; city: string }[];
  sites: { school_id: string; name: string; lat: number | null; lng: number | null }[];
  students: number; capacity: number; staff: number; attendance: number | null; fees: number | null;
  result: { label: string; pct: number | null } | null;
  admissions: { admitted: number; seats: number } | null;
  satisfaction: number | null; surplus: number | null; surplus_pct: number | null; needs_look: boolean;
}
interface GroupData {
  name: string;
  counts: { schools: number; colleges: number; campuses: number; entities: number };
  tiles: { students: number; capacity_pct: number | null; staff: number; ratio: number | null; fees_pct: number | null; surplus: number | null; surplus_pct: number | null };
  institutions: Institution[];
  alerts: { tag: string; tone: "bad" | "warn" | "info"; text: string }[];
}

const drillHref = (name: string) => `/management/education-group/drill-down?tab=explore&institution=${encodeURIComponent(name)}`;
const badge = (kind: string) => (kind === "College" ? "bg-[#ece6f8] text-[#5b3fa0]" : "bg-[#dceff9] text-[#026f9b]");
const plural = (n: number, w: string, many = `${w}s`) => `${n} ${n === 1 ? w : many}`;
const TONE = { bad: "bg-[#fde3e1] text-[#ac2c28]", warn: "bg-[#f8ecd6] text-[#8a5a0b]", info: "bg-[#dceff9] text-[#026f9b]" };
const Code = ({ i }: { i: { code: string; kind: string } }) => <span className={`grid h-9 min-w-11 shrink-0 place-items-center rounded-lg px-1.5 text-[11px] font-bold ${badge(i.kind)}`}>{i.code}</span>;
const Line = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="flex justify-between gap-3 py-0.5"><dt className="text-slate-600">{k}</dt><dd className="font-semibold tabular-nums text-slate-900">{children}</dd></div>;

export function GroupDashboardPage() {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("All");
  return (
    <Page<GroupData> path="/management/group">
      {(d) => {
        const list = d.institutions.filter((i) => kind === "All" || i.kind === kind);
        const t = d.tiles; const c = d.counts;
        const parts = [c.schools ? plural(c.schools, "school") : "", c.colleges ? plural(c.colleges, "college") : ""].filter(Boolean).join(" and ");
        return (
          <>
            <Head title="Group Dashboard" subtitle={`${d.name}: ${parts} on ${plural(c.campuses, "campus", "campuses")}${c.entities ? `, run by ${plural(c.entities, "legal entity", "legal entities")}` : ""}. Open any institution to drill down to its campuses and classes.`} />
            <Grid min={220}>
              <Tile label="Students" value={num(t.students)} sub={t.capacity_pct === null ? undefined : `${t.capacity_pct}% of capacity`} bg={BLUE} />
              <Tile label="Staff" value={num(t.staff)} sub={t.ratio === null ? undefined : `1 : ${t.ratio} ratio`} bg={BLUE} />
              <Tile label="Fee collected" value={pc(t.fees_pct)} sub="Of dues to date" bg={GREEN} />
              <Tile label="Surplus" value={money(t.surplus)} sub={t.surplus_pct === null ? "No accounts yet" : `${t.surplus_pct}% of income`} bg={BLUE} />
            </Grid>
            <div className="mt-5"><KindFilter value={kind} onChange={setKind} /></div>
            <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))" }}>
              {list.map((i) => (
                <section key={i.name} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start gap-3"><Code i={i} /><div className="min-w-0"><h2 className="text-[15px] font-semibold text-slate-900">{i.name}</h2><p className="text-[11.5px] text-slate-500">{[i.board, plural(i.sites.length, "campus", "campuses"), i.since ? `since ${i.since}` : ""].filter(Boolean).join(" · ")}</p></div></div>
                  <dl className="mt-3 flex-1 text-[12.5px]">
                    <Line k="Students">{num(i.students)}{i.capacity ? <span className="font-normal text-slate-500"> / {num(i.capacity)}</span> : null}</Line>
                    <Line k="Attendance">{pc(i.attendance)}</Line>
                    <Line k="Fees collected">{pc(i.fees)}</Line>
                    <Line k={i.result?.label ?? "Exam pass"}>{pc(i.result?.pct)}</Line>
                    <Line k="Admissions">{i.admissions ? `${i.admissions.admitted} / ${i.admissions.seats}` : "—"}</Line>
                    <Line k="Satisfaction">{i.satisfaction === null ? "—" : `${i.satisfaction} / 5`}</Line>
                  </dl>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3"><Status status={i.needs_look ? "Needs a look" : "On track"} /><button type="button" className={blueBtn} onClick={() => router.push(drillHref(i.name))}>Drill down</button></div>
                </section>
              ))}
            </div>
            <Pair>
              <Panel title="Students by institution"><BarRows rows={list.map((i) => ({ label: i.code, value: i.students, max: Math.max(1, ...list.map((x) => x.students)), text: num(i.students) }))} /></Panel>
              <Panel title="Alerts across the group">
                {d.alerts.length ? <ul className="space-y-2.5 px-5 py-4 text-[13px] text-slate-900">{d.alerts.map((a, n) => <li key={n}><span className={`mr-1.5 inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${TONE[a.tone]}`}>{a.tag}</span>{a.text}</li>)}</ul> : <p className="p-6 text-center text-sm text-slate-400">Nothing needs attention.</p>}
              </Panel>
            </Pair>
          </>
        );
      }}
    </Page>
  );
}

export function InstitutionsPage() {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("All");
  const [view, setView] = useState<Institution | null>(null);
  return (
    <Page<GroupData> path="/management/group">
      {(d) => {
        const list = d.institutions.filter((i) => kind === "All" || i.kind === kind);
        return (
          <>
            <KindFilter value={kind} onChange={setKind} />
            <Table title="Institutions" noun="institutions" head={["Institution", "Legal entity", "Head", "Campuses", "Students", "Staff", "Since"]}
              rows={list.map((i) => [cell(i.name, <span className="block leading-tight">{i.name}<span className="block text-[11.5px] font-normal text-slate-500">{[i.kind, i.board].filter(Boolean).join(" · ")}</span></span>), cell(i.entity), cell(i.head), cell(i.sites.map((s) => s.name).join(", ")), cell(i.students), cell(i.staff), cell(i.since === null ? null : String(i.since))])}
              actions={list.map((i) => <span key={i.name} className="flex justify-end gap-2"><button type="button" className={blueBtn} onClick={() => router.push(drillHref(i.name))}>Open</button><button type="button" className={pillBtn} onClick={() => setView(i)}>View details</button></span>)} />
            <Modal open={!!view} title={view?.name ?? ""} onClose={() => setView(null)}>
              {view && <dl><Row k="Type" v={view.kind} /><Row k="Board or university" v={view.board || "—"} /><Row k="Legal entity" v={view.entity || "—"} /><Row k="Head" v={view.head || "—"} /><Row k="Campuses" v={view.sites.map((s) => s.name).join(", ")} /><Row k="Students" v={`${num(view.students)}${view.capacity ? ` of ${num(view.capacity)} seats` : ""}`} /><Row k="Staff" v={num(view.staff)} /><Row k="Since" v={view.since ?? "—"} /><Row k="Attendance today" v={pc(view.attendance)} /><Row k="Fees collected" v={pc(view.fees)} /></dl>}
            </Modal>
          </>
        );
      }}
    </Page>
  );
}

// ═════════════ campus map ═════════════
const W = 640, H = 390, PAD = 50;
export function CampusMapPage() {
  const router = useRouter();
  return (
    <Page<GroupData> path="/management/group">
      {(d) => {
        const pins = d.institutions.flatMap((i) => i.sites.filter((s) => s.lat !== null && s.lng !== null).map((s) => ({ i, s, lat: s.lat!, lng: s.lng! })));
        const lats = pins.map((p) => p.lat), lngs = pins.map((p) => p.lng);
        const [a, b, c, e] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
        const x = (lng: number) => (e === c ? W / 2 : PAD + ((lng - c) / (e - c)) * (W - 2 * PAD));
        const y = (lat: number) => (b === a ? H / 2 : PAD + ((b - lat) / (b - a)) * (H - 2 * PAD - 10));
        const placed: { x: number; y: number }[] = [];
        const missing = d.institutions.flatMap((i) => i.sites.filter((s) => s.lat === null || s.lng === null).map((s) => `${i.code} ${s.name}`));
        return (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            {pins.length ? (
              <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-2xl rounded-2xl bg-slate-50" role="img" aria-label="Campus locations">
                {pins.map(({ i, s, lat, lng }) => {
                  let px = x(lng); const py = y(lat);
                  // pins that would sit on top of each other are set side by side
                  const near = placed.filter((q) => Math.abs(q.x - px) < 24 && Math.abs(q.y - py) < 24).length;
                  placed.push({ x: px, y: py });
                  px += near * 28;
                  return (
                    <g key={`${i.name}-${s.school_id}-${s.name}`} role="button" tabIndex={0} aria-label={`${i.name}, ${s.name}`} className="cursor-pointer" onClick={() => router.push(drillHref(i.name))} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); router.push(drillHref(i.name)); } }}>
                      <circle cx={px} cy={py} r="14" fill={i.kind === "College" ? "#7c3aed" : "#026f9b"} stroke="#fff" strokeWidth="3" />
                      <text x={px} y={py + 4.5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">{i.number}</text>
                      {!near && <text x={px} y={py + 33} textAnchor="middle" fontSize="13" fill="#334155">{s.name}</text>}
                    </g>
                  );
                })}
              </svg>
            ) : <Empty title="No campus has a location yet" note="A campus appears here once its location is saved in the School Admin portal." />}
            <ul className="mt-4 space-y-2 text-[13px]">
              {d.institutions.map((i) => (
                <li key={i.name}><button type="button" onClick={() => router.push(drillHref(i.name))} className="flex items-center gap-2 text-left hover:underline"><span className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${badge(i.kind)}`}>{i.number}</span><span className="text-slate-900">{i.name}</span><span className="text-slate-500">· {i.sites.map((s) => s.name).join(", ")}</span></button></li>
              ))}
            </ul>
            {pins.length > 0 && missing.length > 0 && <p className="mt-3 text-[12px] text-slate-500">Not on the map (no location saved): {missing.join(", ")}.</p>}
          </section>
        );
      }}
    </Page>
  );
}

// ═════════════ drill-down: institution → campus → classes ═════════════
interface Drill { school: { id: string; label: string; institution: string }; students: number; classes: { id: string; name: string; students: number; capacity: number; sections: number; present_pct: number | null; avg_pct: number | null }[] }
export function ExplorePage() {
  const router = useRouter(); const params = useSearchParams();
  const at = params.get("institution") ?? ""; const school = params.get("school") ?? "";
  const go = (institution?: string, s?: string) => router.replace(`/management/education-group/drill-down?tab=explore${institution ? `&institution=${encodeURIComponent(institution)}` : ""}${s ? `&school=${s}` : ""}`, { scroll: false });
  const card = "rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm hover:border-[#41afda]";
  const link = "text-[#026f9b] hover:underline";
  return (
    <Page<GroupData> path="/management/group">
      {(d) => {
        const inst = d.institutions.find((i) => i.name === at);
        const branch = inst?.branches.find((b) => b.id === school);
        return (
          <>
            <nav aria-label="Drill-down path" className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[13px]">
              <button type="button" className={link} onClick={() => go()}>Whole group</button>
              {inst && <><span aria-hidden="true">›</span><button type="button" className={link} onClick={() => go(inst.name)}>{inst.name}</button></>}
              {inst && branch && <><span aria-hidden="true">›</span><span className="font-semibold text-slate-900">{branch.label}</span></>}
            </nav>
            {!inst && <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
              {d.institutions.map((i) => <button key={i.name} type="button" className={card} onClick={() => go(i.name)}><Code i={i} /><span className="mt-2.5 block text-[13.5px] font-semibold text-slate-900">{i.name}</span><span className="block text-[12px] text-slate-500">{num(i.students)} students · {plural(i.sites.length, "campus", "campuses")}</span></button>)}
            </div>}
            {inst && !branch && <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
              {inst.branches.map((b) => <button key={b.id} type="button" className={card} onClick={() => go(inst.name, b.id)}><span className="block text-[13.5px] font-semibold text-slate-900">{b.label}</span><span className="block text-[12px] text-slate-500">{b.city || "Open classes"}</span></button>)}
            </div>}
            {inst && branch && (
              <Page<Drill> key={branch.id} path={`/management/drill?school=${branch.id}`}>
                {(x) => <Table title="Classes" noun="classes" head={["Class", "Sections", "Students", "Seats", "Present today", "Exam average"]} rows={x.classes.map((c) => [cell(c.name), cell(c.sections), cell(c.students), cell(c.capacity || null), cell(c.present_pct, pc(c.present_pct)), cell(c.avg_pct, pc(c.avg_pct))])} empty="No classes yet." />}
              </Page>
            )}
          </>
        );
      }}
    </Page>
  );
}

export function ComparePage() {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("All");
  return (
    <Page<{ institutions: Institution[] }> path="/management/compare">
      {(d) => {
        const list = d.institutions.filter((i) => kind === "All" || i.kind === kind);
        const bars = (f: (i: Institution) => number | null, max: number, text: (n: number) => string) => list.filter((i) => f(i) !== null).map((i) => ({ label: i.code, value: f(i)!, max, text: text(f(i)!) }));
        const of = (i: Institution) => (i.admissions?.seats ? Math.round((i.admissions.admitted / i.admissions.seats) * 100) : null);
        return (
          <>
            <KindFilter value={kind} onChange={setKind} />
            <Table title="Comparison" noun="institutions" head={["Institution", "Type", "Students", "Full", "Attendance", "Fees collected", "Results", "Admissions", "Satisfaction", "Surplus"]}
              rows={list.map((i) => {
                const full = i.capacity ? Math.round((i.students / i.capacity) * 100) : null; const adm = of(i);
                return [cell(i.code), cell(i.kind), cell(i.students), cell(full, pc(full)), cell(i.attendance, pc(i.attendance)), cell(i.fees, pc(i.fees)),
                  cell(i.result?.pct === null || !i.result ? null : `${i.result.label}: ${i.result.pct}%`), cell(adm === null ? null : `${adm}% of seats`), cell(i.satisfaction === null ? null : `${i.satisfaction} / 5`), cell(i.surplus_pct, pc(i.surplus_pct))];
              })}
              actions={list.map((i) => <button key={i.name} type="button" className={blueBtn} onClick={() => router.push(drillHref(i.name))}>Open</button>)} />
            <Pair>
              <Panel title="Fees collected" sub="By institution"><BarRows rows={bars((i) => i.fees, 100, (n) => `${n}%`)} /></Panel>
              <Panel title="Attendance" sub="By institution"><BarRows rows={bars((i) => i.attendance, 100, (n) => `${n}%`)} /></Panel>
              <Panel title="Satisfaction" sub="By institution"><BarRows rows={bars((i) => i.satisfaction, 5, (n) => `${n} / 5`)} /></Panel>
            </Pair>
          </>
        );
      }}
    </Page>
  );
}
