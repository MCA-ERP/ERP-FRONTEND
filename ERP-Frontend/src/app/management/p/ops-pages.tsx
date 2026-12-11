"use client";

import { Panel } from "@/components/admin/dash";
import { Head } from "../../teacher/t/head";
import { AMBER, BLUE, BarRows, Empty, Grid, Note, Page, Table, Tile, cell, dmy, money, num } from "./ui";

const missing = (what: string, portal: string) => <Empty title={`No school here has ${what}`} note={`These figures come from ${portal}.`} />;

interface Transport { has: boolean; riders: number; vehicles: number; income: number | null; late: number; last_late: { on: string; route: string } | null; routes: { id: string; school: string; route: string; area: string; students: number; bus: string }[] }
export function TransportPage() {
  return (
    <Page<Transport> path="/management/transport">
      {(d) => !d.has ? missing("Transport", "the Transport portal") : (
        <>
          <Grid min={240}>
            <Tile label="Students on buses" value={num(d.riders)} sub={`${d.routes.length} routes · ${d.vehicles} vehicles`} bg={BLUE} />
            <Tile label="Transport income" value={money(d.income)} sub={d.income === null ? "No accounts yet" : "This year"} bg={BLUE} />
            <Tile label="Late this month" value={`${d.late} trip${d.late === 1 ? "" : "s"}`} sub={d.last_late ? `${d.last_late.route} on ${dmy(d.last_late.on)}` : "None"} bg={AMBER} tone="text-[#8a5a0b]" />
          </Grid>
          <div className="mt-5"><Table title="Routes" noun="routes" head={["Route", "Area", "Branch", "Students", "Bus"]} rows={d.routes.map((r) => [cell(r.route), cell(r.area), cell(r.school), cell(r.students), cell(r.bus)])} empty="No active route yet." /></div>
        </>
      )}
    </Page>
  );
}

interface Hostel { has: boolean; schools: string[]; residents: number; away: number; beds: number; free: number; blocked: number; open: number; overdue: number; income: number | null; occupancy: { label: string; used: number; usable: number }[] }
export function HostelOpsPage() {
  return (
    <Page<Hostel> path="/management/hostel">
      {(d) => !d.has ? missing("a Hostel", "the Hostel portal") : (
        <>
          <Grid min={220}>
            <Tile label="Residents" value={num(d.residents)} sub={`${d.away} on home leave`} bg={BLUE} />
            <Tile label="Beds" value={num(d.beds)} sub={`${d.free} free · ${d.blocked} blocked`} bg={BLUE} />
            <Tile label="Complaints open" value={num(d.open)} sub={`${d.overdue} overdue`} bg={BLUE} />
            <Tile label="Hostel income" value={money(d.income)} sub={d.income === null ? "No accounts yet" : "Fees and mess this year"} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Panel title="Occupancy" sub="Beds used"><BarRows rows={d.occupancy.map((h) => ({ label: h.label, value: h.used, max: h.usable || 1, text: `${h.used} of ${h.usable}` }))} /></Panel></div>
        </>
      )}
    </Page>
  );
}

/** Whole rupees, as the store and canteen pages show them. */
const rs = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN")}`;
const some = (n: number, word: string) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l.join(""));
const RED = "bg-[#fde0de]";

interface Library { has: boolean; schools: string[]; copies: number; members: number; on_loan: number; overdue: number; fines: number; rates: number[] }
export function LibraryOpsPage() {
  return (
    <Page<Library> path="/management/library">
      {(d) => !d.has ? missing("a Library", "the Library portal") : (
        <Grid min={220}>
          <Tile label="Copies" value={num(d.copies)} sub={some(d.members, "member")} bg={BLUE} />
          <Tile label="On loan" value={num(d.on_loan)} sub={d.schools.length === 1 ? d.schools[0] : d.schools.length === 2 ? "Both campuses" : `${d.schools.length} campuses`} bg={BLUE} />
          <Tile label="Overdue" value={num(d.overdue)} sub={d.rates.length ? `Fine ${d.rates.length > 1 ? `₹${d.rates[0]}–₹${d.rates[d.rates.length - 1]}` : `₹${d.rates[0]}`} a day` : undefined} bg={RED} tone="text-[#9b1c1c]" />
          <Tile label="Fines this year" value={rs(d.fines)} sub="Paid" bg={BLUE} />
        </Grid>
      )}
    </Page>
  );
}

interface Store { has: boolean; sales: number; bills: number; purchases: number; margin: number; margin_pct: number | null; suppliers: string[]; months: { label: string; total: number }[] }
export function StoreOpsPage() {
  return (
    <Page<Store> path="/management/store">
      {(d) => !d.has ? missing("Inventory", "the Inventory & Assets portal") : (
        <>
          <Grid min={240}>
            <Tile label="Sales this year" value={rs(d.sales)} sub={some(d.bills, "bill")} bg={BLUE} />
            <Tile label="Purchases" value={rs(d.purchases)} sub={d.suppliers.length ? `From ${d.suppliers.length > 2 ? `${d.suppliers.slice(0, 2).join(", ")} and ${d.suppliers.length - 2} more` : and(d.suppliers)}` : "Goods received this year"} bg={BLUE} />
            <Tile label="Margin" value={rs(d.margin)} sub={d.margin_pct === null ? "No sales yet" : `${d.margin_pct}% of sales`} bg={BLUE} />
          </Grid>
          <div className="mt-5"><Panel title="Sales by month" sub="₹"><BarRows rows={d.months.map((m) => ({ label: m.label, value: Math.max(0, m.total), max: Math.max(1, ...d.months.map((x) => x.total)), text: rs(m.total) }))} /></Panel></div>
        </>
      )}
    </Page>
  );
}

interface Safety { sick: number | null; vaccines_due: number | null; late: number | null; late_told: number; on_campus: number | null; serious: number; drills_missing: string[]; drills_checked: number }
export function SafetyPage() {
  return (
    <Page<Safety> path="/management/safety">
      {(d) => (
        <>
          <Grid min={220}>
            <Tile label="In the sick room" value={num(d.sick)} sub={d.sick === null ? "No Health portal" : "Right now · names stay in the school"} bg={BLUE} />
            <Tile label="Vaccinations due" value={num(d.vaccines_due)} sub={d.vaccines_due === null ? "No Health portal" : "Doses recorded as due"} bg={AMBER} tone="text-[#8a5a0b]" />
            <Tile label="Late arrivals today" value={num(d.late)} sub={d.late === null ? "No Security portal" : `${some(d.late_told, "parent")} told by SMS`} bg={AMBER} tone="text-[#8a5a0b]" />
            <Tile label="On campus now" value={num(d.on_campus)} sub={d.on_campus === null ? "No Security portal" : "Students, staff and visitors"} bg={BLUE} />
          </Grid>
          <Note>
            {d.serious ? `${some(d.serious, "serious incident")} this month.` : "No serious incidents this month."}
            {d.drills_checked > 0 && (d.drills_missing.length ? ` No fire drill recorded this month at ${and(d.drills_missing)}.` : " Fire drill held this month.")}
          </Note>
        </>
      )}
    </Page>
  );
}

interface Wallet { has: boolean; wallets: number; balance: number; low: number; low_under: number; topped: number; topups: number; spent: number; days: { date: string; topups: number; purchases: number }[] }
export function WalletPage() {
  return (
    <Page<Wallet> path="/management/canteen">
      {(d) => !d.has ? missing("a Cafeteria", "the school canteen") : (
        <>
          <Grid min={220}>
            <Tile label="Held in wallets" value={rs(d.balance)} sub={some(d.wallets, "student")} bg={BLUE} />
            <Tile label="Topped up this month" value={rs(d.topped)} sub={some(d.topups, "top-up")} bg={BLUE} />
            <Tile label="Spent this month" value={rs(d.spent)} sub="Canteen purchases" bg={BLUE} />
            <Tile label="Low balances" value={num(d.low)} sub={`Under ${rs(d.low_under)}`} bg={AMBER} tone="text-[#8a5a0b]" />
          </Grid>
          <div className="mt-5"><Table title="Daily posting" sub="No journal is posted to the accounts yet" search={false} tools="none" head={["Date", "Top-ups (to wallet liability)", "Purchases (to canteen income)", "Journal"]}
            rows={d.days.map((x) => [cell(x.date, dmy(x.date)), cell(x.topups, rs(x.topups)), cell(x.purchases, rs(x.purchases)), cell(null)])} empty="No top-up or purchase in the last two weeks." /></div>
        </>
      )}
    </Page>
  );
}

const COLOURS = ["#b4561f", "#2563a8", "#2e8560", "#b0307f", "#7c5cbf", "#a17c12"];
const place = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
interface Houses { has: boolean; year: string; standings: { name: string; points: number }[]; recent: { id: string; date: string; student: string; house: string; school: string; points: number; reason: string; by: string }[] }
export function HousesPage() {
  return (
    <Page<Houses> path="/management/houses">
      {(d) => (
        <>
          <Head title="Houses" subtitle={`House standings${d.year ? ` for ${d.year}` : ""}. Points come from sports, competitions, academics and kindness, awarded by teachers.`} />
          {!d.has ? missing("Houses", "Activities in the School Admin portal") : (
            <>
              {d.standings.length ? (
                <Grid min={220}>
                  {d.standings.map((h, i) => (
                    <div key={h.name} className="rounded-2xl border border-t-[3px] border-slate-200 bg-white px-3.5 py-3.5" style={{ borderTopColor: COLOURS[i % COLOURS.length] }}>
                      <p className="text-xs text-slate-500">{place(i + 1)}</p>
                      <p className="mt-0.5 text-[17px] font-bold text-slate-900">{h.name}</p>
                      <p className="mt-0.5 text-[13px] tabular-nums text-slate-700">{num(h.points)} points</p>
                    </div>
                  ))}
                </Grid>
              ) : <Empty title="No house yet" note="Houses are added in Activities in the School Admin portal." />}
              <div className="mt-5"><Table title="Recent awards" noun="awards" search={false} tools="export" head={["Date", "Student name", "House", "Points", "For", "By"]}
                rows={d.recent.map((r) => [cell(r.date, dmy(r.date)), cell(r.student, <b>{r.student}</b>), cell(r.school ? `${r.house} · ${r.school}` : r.house), cell(r.points, <b>+{r.points}</b>), cell(r.reason), cell(r.by)])} empty="No points awarded this year." /></div>
            </>
          )}
        </>
      )}
    </Page>
  );
}
