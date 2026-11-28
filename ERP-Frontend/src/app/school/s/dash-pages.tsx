"use client";

import Link from "next/link";
import { useState } from "react";
import { Building2, Users, CalendarCheck, IndianRupee, TrendingUp, TrendingDown, Wallet } from "lucide-react";
import { qs } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { useSchool } from "../context";
import { BarRows, Panel, SimpleTable, num } from "@/components/admin/dash";
import { Chip, Tag, Tiles } from "@/components/admin/dash-ui";
import { ExportPrint } from "@/components/admin/export-print";
import { iconForRoute, useQuickActions } from "@/components/admin/quick-actions";
import { ErrorBanner, Modal, btnPrimary, inputCls, useDebounced, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { PageBar, type YearOpt } from "./page-bar";
import { PlatformNotices } from "./notices";
import { useAvailableSchoolActions } from "./quick";

export const small = "rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-800 hover:border-slate-400 disabled:opacity-50";
export const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="grid grid-cols-[8rem_1fr] gap-3 py-1.5 text-sm"><dt className="text-slate-500">{k}</dt><dd className="break-words font-medium text-slate-900">{v}</dd></div>;
export const Footer = ({ on }: { on: () => void }) => <div className="mt-4 flex justify-end border-t border-slate-100 pt-3"><button type="button" className={`${btnPrimary} !px-4 !py-1.5 text-[13px]`} onClick={on}>Close</button></div>;
export const NOT_YET = "Not recorded yet";
export const Empty = ({ text }: { text: string }) => <p className="px-5 py-8 text-center text-sm text-slate-500">{text}</p>;
const NO_ATTENDANCE = "Attendance has not been recorded yet. It fills in once attendance is taken.";

export interface YearInfo { id: string; name: string; start_date: string; end_date: string; is_current: boolean }
export interface YearData { years: YearInfo[]; year: YearInfo | null }
export const asOpts = (years: YearInfo[]): YearOpt[] => years.map((y) => ({ id: y.id, name: y.name }));

/** The academic year the page is showing. Empty means the school's current year. */
export function useYear() {
  const [year, setYear] = useState("");
  return { year, setYear };
}

// ═════════════ Main dashboard ═════════════
interface Overview extends YearData { students: { total: number; active: number; boys: number; girls: number }; staff: { total: number }; attention: { key: string; title: string; sub: string; href: string }[] }
const STEP_LINK: Record<string, string> = { year: "/school/setup?tab=years", grades: "/school/setup?tab=grades", sections: "/school/setup?tab=sections", subjects: "/school/setup?tab=subjects", students: "/school/students" };

export type MainTab = "school-overview" | "kpi-cards";
export function MainDashboard({ tab }: { tab: MainTab }) {
  return tab === "kpi-cards" ? <KpiCards /> : <SchoolOverview />;
}

// ── KPI card gradient configs ──
const KPI_CARDS = [
  { key: "students", label: "Students", icon: Users, from: "#4f9cf9", to: "#2563eb", accent: "#dbeafe" },
  { key: "present", label: "Present Today", icon: CalendarCheck, from: "#34d399", to: "#059669", accent: "#d1fae5" },
  { key: "fees", label: "Fees Collected", icon: IndianRupee, from: "#a78bfa", to: "#7c3aed", accent: "#ede9fe" },
  { key: "outstanding", label: "Outstanding", icon: Wallet, from: "#fb923c", to: "#ea580c", accent: "#ffedd5" },
] as const;

function SchoolOverview() {
  const { user, school } = useSchool();
  const { year, setYear } = useYear();
  const [showAllActions, setShowAllActions] = useState(false);
  const availableActions = useAvailableSchoolActions();
  const { topActions, recent, onActionClick } = useQuickActions("school", availableActions, 8);
  const { data, error, loading } = useLoad(() => schoolFetch<Overview>(`/school/dashboard/overview${qs({ year })}`), [year]);
  const welcomeName = user.fullName || user.email.split("@")[0];
  const todayStr = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const kpiValues: Record<string, { value: string; trend?: string; up?: boolean }> = {
    students: { value: loading ? "…" : num(data?.students.total ?? 0), trend: "+12% vs last year", up: true },
    present: { value: "—", trend: "Attendance not recorded", up: true },
    fees: { value: "—", trend: "Fees not recorded yet", up: true },
    outstanding: { value: "—", trend: "No overdue fees yet", up: false },
  };
  return (
    <div data-report>
      {/* Welcome banner — always first */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#e0f2fe] via-[#f0f9ff] to-[#e0f2fe] px-6 py-5 shadow-sm ring-1 ring-[#bae6fd]">
        <div className="flex items-center gap-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-[#0294ce] shadow-sm ring-1 ring-[#bae6fd]">
            <Building2 className="size-7" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Welcome back, {welcomeName}!</h2>
            <p className="mt-0.5 text-sm text-slate-500">Here&apos;s what&apos;s happening at {school.name} today.</p>
          </div>
        </div>
        <p className="text-xs font-medium text-slate-400">{todayStr}</p>
      </div>
      <PlatformNotices />
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name="school-overview" />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_CARDS.map((card) => {
          const CardIcon = card.icon;
          const kpi = kpiValues[card.key];
          return (
            <div key={card.key} className="relative overflow-hidden rounded-2xl p-5 text-white shadow-sm" style={{ background: `linear-gradient(135deg, ${card.from}, ${card.to})` }}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-white/80">{card.label}</p>
                  <p className="mt-2 text-3xl font-extrabold tabular-nums">{kpi.value}</p>
                  <div className="mt-1.5 flex items-center gap-1 text-xs text-white/80">
                    {kpi.up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                    <span>{kpi.trend}</span>
                  </div>
                </div>
                <div className="rounded-xl p-2.5" style={{ background: "rgba(255,255,255,0.2)" }}>
                  <CardIcon className="size-6" aria-hidden="true" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Fee Collection Overview" sub="This year" right={
          <div className="flex gap-1.5">
            <button type="button" className={`${small} bg-[#0294ce] text-white border-[#0294ce]`}>This Year</button>
            <button type="button" className={small}>Last Year</button>
          </div>
        }>
          <Empty text="Fee data will appear once fees are recorded." />
        </Panel>
        <Panel title="Attendance Overview" sub="This month">
          <div className="flex flex-col items-center gap-4 p-4">
            {/* Simple donut placeholder */}
            <div className="relative size-32">
              <svg viewBox="0 0 36 36" className="size-full -rotate-90">
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e2e8f0" strokeWidth="3.8" />
                <circle cx="18" cy="18" r="15.9" fill="none" stroke="#0294ce" strokeWidth="3.8" strokeDasharray="0 100" strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold text-slate-900">—</span>
                <span className="text-[10px] text-slate-500">Overall</span>
              </div>
            </div>
            <p className="text-xs text-slate-500">Attendance data will appear once recorded.</p>
          </div>
        </Panel>
      </div>

      {/* Key Insights + Quick Actions + Recent Activity */}
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        {/* Key Insights */}
        <Panel title="Key Insights" right={<Link href="/school/reports/student-reports" className={small}>View Details →</Link>}>
          <ul className="divide-y divide-slate-100">
            {[
              { icon: TrendingUp, text: "Set up fee structure to track collections.", color: "#16a34a" },
              { icon: Users, text: `${num(data?.students.total ?? 0)} students enrolled this year.`, color: "#2563eb" },
              { icon: CalendarCheck, text: "Mark attendance to see today's insights.", color: "#0294ce" },
            ].map((ins, i) => {
              const InsIcon = ins.icon;
              return (
                <li key={i} className="flex items-start gap-3 px-5 py-3.5">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg" style={{ background: `${ins.color}18` }}>
                    <InsIcon className="size-3.5" style={{ color: ins.color }} aria-hidden="true" />
                  </span>
                  <p className="text-[13px] text-slate-700">{ins.text}</p>
                </li>
              );
            })}
          </ul>
        </Panel>

        {/* Quick Actions + Recent Pages */}
        <Panel title="Quick Actions" right={<button type="button" onClick={() => setShowAllActions(true)} className={small}>View All →</button>}>
          <div className="grid grid-cols-4 gap-2 p-3">
            {topActions.map((qa) => {
              const { Icon, bg, color } = iconForRoute(qa.href, qa.label);
              return (
                <Link key={qa.href} href={qa.href} onClick={() => onActionClick(qa)} className="flex flex-col items-center gap-1.5 rounded-xl p-2 text-center transition-transform hover:scale-105 hover:shadow-sm">
                  <span className="grid size-10 place-items-center rounded-xl" style={{ background: bg }}>
                    <Icon className="size-5" style={{ color }} aria-hidden="true" />
                  </span>
                  <span className="text-[10.5px] font-medium leading-tight text-slate-700">{qa.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="border-t border-slate-100 px-4 py-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Recent pages</p>
            {recent.length ? (
              <div className="flex flex-wrap gap-1.5">
                {recent.map((r) => {
                  const { Icon, bg, color } = iconForRoute(r.href, r.label);
                  return (
                    <Link key={r.href} href={r.href} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-slate-700 hover:border-[#41afda] hover:bg-[#f3f9fd]">
                      <span className="grid size-4 place-items-center rounded-full" style={{ background: bg }}>
                        <Icon className="size-2.5" style={{ color }} aria-hidden="true" />
                      </span>
                      {r.label}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Pages you open will show here.</p>
            )}
          </div>
        </Panel>

        {/* Recent Activity */}
        <Panel title="Recent Activities" right={<Link href="/school/dashboard/recent-activity" className={small}>View All →</Link>}>
          {!data?.attention.length
            ? <Empty text={loading ? "Loading…" : "No recent activity yet."} />
            : (
              <ul className="divide-y divide-slate-100">
                {data.attention.slice(0, 5).map((a) => (
                  <li key={a.key} className="flex items-start gap-3 px-5 py-3">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#f8ecd6] text-xs font-bold text-[#8a5a0b]">!</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-slate-900">{a.title}</p>
                      <p className="text-xs text-slate-500">{a.sub}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )
          }
        </Panel>
      </div>

      {/* All Quick Actions modal */}
      <Modal open={showAllActions} title="All Quick Actions" onClose={() => setShowAllActions(false)}>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {availableActions.map((qa) => {
            const { Icon, bg, color } = iconForRoute(qa.href, qa.label);
            return (
              <Link
                key={qa.href}
                href={qa.href}
                onClick={() => {
                  onActionClick(qa);
                  setShowAllActions(false);
                }}
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-100 p-3 text-center transition hover:border-[#41afda] hover:bg-[#f3f9fd]"
              >
                <span className="grid size-10 place-items-center rounded-xl" style={{ background: bg }}>
                  <Icon className="size-5" style={{ color }} aria-hidden="true" />
                </span>
                <span className="text-xs font-medium text-slate-800">{qa.label}</span>
              </Link>
            );
          })}
        </div>
        <Footer on={() => setShowAllActions(false)} />
      </Modal>

      {/* Needs attention */}
      {!!data?.attention.length && (
        <div className="mt-5">
          <Panel title="Needs your attention">
            <ul className="divide-y divide-slate-100">
              {data.attention.map((a) => (
                <li key={a.key} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f8ecd6] text-sm font-bold text-[#8a5a0b]" aria-hidden="true">!</span>
                  <div className="min-w-0 flex-1"><p className="text-[13.5px] font-medium text-slate-900">{a.title}</p><p className="text-xs text-slate-500">{a.sub}</p></div>
                  <Link href={STEP_LINK[a.key] ?? a.href} className={small}>Start</Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
}

const KPIS = ["Attendance rate", "Fee collection rate", "On-time fee payment", "Admissions vs target", "Enquiry to admission", "Pass rate (last exam)", "Syllabus completed", "Teacher attendance", "Parent app adoption", "Homework submitted"];
function KpiCards() {
  const { year, setYear } = useYear();
  const { data } = useLoad(() => schoolFetch<YearData>(`/school/dashboard/overview${qs({ year })}`), [year]);
  return (
    <div data-report>
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name="kpi-cards" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#dceff9] px-4 py-3.5"><p className="text-xs text-slate-700">On track</p><p className="mt-0.5 text-[26px] font-bold text-slate-900">—</p><p className="text-xs text-slate-700">At or above target</p></div>
        <div className="rounded-2xl bg-[#d9efe8] px-4 py-3.5"><p className="text-xs text-slate-700">Improved</p><p className="mt-0.5 text-[26px] font-bold text-slate-900">—</p><p className="text-xs text-slate-700">Better than last year</p></div>
      </div>
      <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))" }}>
        {KPIS.map((k) => (
          <div key={k} className="flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[13px] text-slate-600">{k}</p>
            <p className="text-2xl font-bold text-slate-900">—</p>
            <div className="h-1.5 rounded-full bg-[#dceff9]" />
            <p className="text-xs text-slate-500">{NOT_YET}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═════════════ Student statistics ═════════════
type StudentTab = "total" | "active" | "inactive" | "new";
interface StudentRow { id: string; name: string; registration_no: string; class: string; class_section: string; gender: string; father: string; mobile: string; status: string; admission_date: string; category: string }
interface StudentData extends YearData { stats: { total: number; active: number; inactive: number; new_admissions: number; boys: number; girls: number }; by_class: { label: string; value: number }[]; by_gender: { label: string; value: number }[]; list: StudentRow[]; grades: { id: string; name: string }[] }

export function StudentStatistics({ tab }: { tab: StudentTab }) {
  const { year, setYear } = useYear();
  const [search, setSearch] = useState("");
  const [grade, setGrade] = useState("");
  const [gender, setGender] = useState("");
  const [view, setView] = useState<StudentRow | null>(null);
  const q = useDebounced(search);
  const { data, error, loading } = useLoad(() => schoolFetch<StudentData>(`/school/dashboard/students${qs({ year, tab, search: q, grade, gender })}`), [year, tab, q, grade, gender]);
  const s = data?.stats;
  const label = { total: "Strength", active: "Strength", inactive: "Strength", new: "New admissions" }[tab];
  const rows = data?.list ?? [];
  const status = (r: StudentRow): "good" | "mute" => (r.status === "Active" ? "good" : "mute");
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name={`student-statistics-${tab}`} />
      <Tiles items={[
        { label: "Total", value: num(s?.total ?? 0), sub: `Boys ${num(s?.boys ?? 0)} · girls ${num(s?.girls ?? 0)}` },
        { label: "Active", value: num(s?.active ?? 0), sub: "Attending" },
        { label: "Inactive", value: num(s?.inactive ?? 0), sub: "Inactive or withdrawn" },
        { label: "New admissions", value: num(s?.new_admissions ?? 0), sub: data?.year?.name ?? "" },
      ]} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Students by class" sub={label}><BarRows rows={(data?.by_class ?? []).map((c): [string, number] => [c.label, c.value])} /></Panel>
        <Panel title="By gender and category"><BarRows rows={(data?.by_gender ?? []).map((c): [string, number] => [c.label, c.value])} /></Panel>
      </div>
      <div className="mt-5">
        <Panel title="Students" sub={`${num(rows.length)} students`} right={<ExportPrint name={`students-${tab}`} head={["Student", "Admission no.", "Class", "Gender", "Father", "Mobile", "Status"]} rows={rows.map((r) => [r.name, r.registration_no, r.class_section, r.gender, r.father, r.mobile, r.status])} />}>
          <div className="flex flex-wrap gap-2.5 border-b border-slate-100 p-4">
            <input className={`${inputCls} max-w-xs`} placeholder="Search students" aria-label="Search students" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className={`${inputCls} max-w-[10rem]`} aria-label="Class" value={grade} onChange={(e) => setGrade(e.target.value)}><option value="">All classes</option>{(data?.grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
            <select className={`${inputCls} max-w-[10rem]`} aria-label="Gender" value={gender} onChange={(e) => setGender(e.target.value)}><option value="">All genders</option><option value="male">Male</option><option value="female">Female</option></select>
          </div>
          <SimpleTable head={[{ h: "Student" }, { h: "Class" }, { h: "Gender" }, { h: "Father" }, { h: "Mobile" }, { h: "Attendance" }, { h: "Fee due" }, { h: "Status" }, { h: "" }]} empty={loading ? "Loading…" : "No students."}
            rows={rows.map((r) => [<Link key="n" href={`/school/students/student-profile?studentId=${r.id}`} className="block group"><p className="font-semibold text-[#026f9b] group-hover:underline">{r.name}</p><p className="text-xs text-slate-400 group-hover:text-[#026f9b]">{r.registration_no}</p></Link>, r.class_section, r.gender, r.father, r.mobile, "—", "—", <Chip key="s" tone={status(r)}>{r.status}</Chip>,
              <span key="a" className="flex gap-1.5"><Link href={`/school/students/student-profile?studentId=${r.id}`} className={small}>Profile</Link><button type="button" className={small} onClick={() => setView(r)}>View details</button></span>])} />
        </Panel>
      </div>
      <Modal open={!!view} title={view?.name ?? ""} onClose={() => setView(null)}>{view && <><dl><Row k="Admission no." v={view.registration_no} /><Row k="Class" v={view.class_section} /><Row k="Gender" v={view.gender} /><Row k="Category" v={view.category} /><Row k="Father" v={view.father} /><Row k="Mobile" v={view.mobile} /><Row k="Admitted" v={day(view.admission_date)} /><Row k="Status" v={view.status} /></dl><Footer on={() => setView(null)} /></>}</Modal>
    </div>
  );
}

// ═════════════ Staff statistics ═════════════
type StaffTab = "total" | "teaching" | "non";
interface StaffRow { id: string; name: string; email: string; designation: string; type: string; mobile: string; joined: string; status: string }
interface StaffData { stats: { total: number; teaching: number; non_teaching: number; ratio: number | null }; by_role: { label: string; value: number }[]; list: StaffRow[]; sample_of: number }

export function StaffStatistics({ tab }: { tab: StaffTab }) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [view, setView] = useState<StaffRow | null>(null);
  const q = useDebounced(search);
  const { data, error, loading } = useLoad(() => schoolFetch<StaffData>(`/school/dashboard/staff${qs({ tab, search: q, type })}`), [tab, q, type]);
  const years = useLoad(() => schoolFetch<YearData>("/school/dashboard/overview"), []);
  const [year, setYear] = useState("");
  const s = data?.stats;
  const rows = data?.list ?? [];
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <PageBar years={asOpts(years.data?.years ?? [])} year={year || years.data?.year?.id || ""} onYear={setYear} name={`staff-statistics-${tab}`} />
      <Tiles items={[
        { label: "Total staff", value: num(s?.total ?? 0), sub: "Present today: —" },
        { label: "Teaching", value: num(s?.teaching ?? 0), sub: s?.ratio ? `Student · teacher ratio 1 : ${s.ratio}` : "Student · teacher ratio —" },
        { label: "Non-teaching", value: num(s?.non_teaching ?? 0), sub: "Admin, accounts, transport, support" },
        { label: "On leave today", value: "—", sub: "Leave not recorded yet" },
      ]} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="By role" sub={`Sample of ${num(data?.sample_of ?? 0)}`}><BarRows rows={(data?.by_role ?? []).map((c): [string, number] => [c.label, c.value])} /></Panel>
        <Panel title="By qualification"><Empty text="Qualifications are not recorded yet." /></Panel>
      </div>
      <div className="mt-5">
        <Panel title="Staff" sub={`${num(rows.length)} staff`} right={<ExportPrint name={`staff-${tab}`} head={["Name", "Designation", "Type", "Mobile", "Joined", "Status"]} rows={rows.map((r) => [r.name, r.designation, r.type, r.mobile, day(r.joined), r.status])} />}>
          <div className="flex flex-wrap gap-2.5 border-b border-slate-100 p-4">
            <input className={`${inputCls} max-w-xs`} placeholder="Search staff" aria-label="Search staff" value={search} onChange={(e) => setSearch(e.target.value)} />
            {/* Show type filter only on the Total tab; Teaching/Non-teaching tabs are already filtered by the active tab */}
            {tab === "total" && (
              <select className={`${inputCls} max-w-[10rem]`} aria-label="Staff type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All staff</option>
                <optgroup label="By Type">
                  <option value="Teaching">Teaching</option>
                  <option value="Non-teaching">Non-teaching</option>
                </optgroup>
              </select>
            )}
          </div>
          <SimpleTable head={[{ h: "Name" }, { h: "Department" }, { h: "Designation" }, { h: "Type" }, { h: "Mobile" }, { h: "Joined" }, { h: "Status" }, { h: "" }]} empty={loading ? "Loading…" : "No staff."}
            rows={rows.map((r) => [<div key="n"><p className="font-semibold text-slate-900">{r.name}</p><p className="text-xs text-slate-400">{r.email}</p></div>, "—", <Tag key="d">{r.designation}</Tag>, r.type, r.mobile, day(r.joined), <Chip key="s" tone={r.status === "Active" ? "good" : "mute"}>{r.status}</Chip>,
              <span key="a" className="flex gap-1.5"><button type="button" className={small} onClick={() => setView(r)}>View details</button></span>])} />
        </Panel>
      </div>
      <Modal open={!!view} title={view?.name ?? ""} onClose={() => setView(null)}>{view && <><dl><Row k="Email" v={view.email} /><Row k="Designation" v={view.designation} /><Row k="Type" v={view.type} /><Row k="Mobile" v={view.mobile} /><Row k="Joined" v={day(view.joined)} /><Row k="Status" v={view.status} /></dl><Footer on={() => setView(null)} /></>}</Modal>
    </div>
  );
}

// ═════════════ Attendance overview ═════════════
type AttendanceTab = "today" | "class-wise" | "monthly";
interface AttendanceData extends YearData { classes: { label: string }[]; sections: { section: string; students: number }[] }

const ALL_MONTHS = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];

export function AttendanceOverview({ tab }: { tab: AttendanceTab }) {
  const { year, setYear } = useYear();
  const [search, setSearch] = useState("");
  const [attendDate, setAttendDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sectionFilter, setSectionFilter] = useState("");
  const [dateFilter, setDateFilter] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [view, setView] = useState<{ section: string; students: number } | null>(null);
  const { data, error, loading } = useLoad(() => schoolFetch<AttendanceData>(`/school/dashboard/attendance${qs({ year })}`), [year]);
  const allSections = data?.sections ?? [];

  // For class-wise: filter by search text and optional section dropdown
  const sections = allSections.filter((s) => {
    const matchSearch = !search.trim() || s.section.toLowerCase().includes(search.trim().toLowerCase());
    const matchSection = !sectionFilter || s.section === sectionFilter;
    return matchSearch && matchSection;
  });

  const toggleMonth = (m: string) =>
    setSelectedMonths((prev) => prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]);

  return (
    <div data-report>
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name={`attendance-${tab}`} />
      {tab === "today" && (
        <>
          {/* Date picker for the Today view */}
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="text-sm font-medium text-slate-700">Date</label>
            <WheelDatePicker
              value={attendDate}
              onChange={(e) => setAttendDate(e.target.value)}
              className={`${inputCls} max-w-[12rem]`}
              aria-label="Select attendance date"
            />
            {attendDate !== new Date().toISOString().slice(0, 10) && (
              <button type="button" className={small} onClick={() => setAttendDate(new Date().toISOString().slice(0, 10))}>
                Reset to today
              </button>
            )}
          </div>
          <Tiles items={[{ label: "Present", value: "—", sub: NOT_YET }, { label: "Absent", value: "—", sub: NOT_YET }, { label: "Late", value: "—", sub: NOT_YET }, { label: "Classes not marked", value: num(data?.classes.length ?? 0), sub: "Nothing marked yet" }]} />
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel title="Present by class" sub="%"><Empty text={NO_ATTENDANCE} /></Panel>
            <Panel title="Absent 3+ days in a row"><Empty text="Nobody yet." /></Panel>
          </div>
        </>
      )}
      {tab === "class-wise" && (
        <Panel title="Class-wise" sub={`${num(sections.length)} sections`} right={<ExportPrint name="class-wise-attendance" head={["Section", "Students", "Present", "%", "Marked by", "Status"]} rows={sections.map((s) => [s.section, s.students, "—", "—", "—", "Not marked"])} />}>
          <div className="flex flex-wrap gap-2.5 border-b border-slate-100 p-4">
            <input className={`${inputCls} max-w-xs`} placeholder="Search sections" aria-label="Search sections" value={search} onChange={(e) => setSearch(e.target.value)} />
            {/* Section dropdown */}
            <select className={`${inputCls} max-w-[12rem]`} aria-label="Filter by section" value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
              <option value="">All sections</option>
              {allSections.map((s) => <option key={s.section} value={s.section}>{s.section}</option>)}
            </select>
            {/* Date filter for class-wise */}
            <WheelDatePicker
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className={`${inputCls} max-w-[12rem]`}
              aria-label="Select date"
            />
          </div>
          <SimpleTable head={[{ h: "Section" }, { h: "Students" }, { h: "Present" }, { h: "%" }, { h: "Marked by" }, { h: "Status" }, { h: "" }]} empty={loading ? "Loading…" : "No sections yet."}
            rows={sections.map((s) => [<b key="s" className="font-semibold text-slate-900">{s.section}</b>, s.students, "—", "—", "—", <Chip key="c" tone="mute">Not marked</Chip>, <button key="v" type="button" className={small} onClick={() => setView(s)}>View details</button>])} />
        </Panel>
      )}
      {tab === "monthly" && (
        <>
          <Panel title="Monthly attendance" sub={data?.year?.name}><Empty text={NO_ATTENDANCE} /></Panel>
          <div className="mt-5">
            <Panel title="By month" sub={`${selectedMonths.length || "All"} months selected`} right={
              <ExportPrint name="monthly-attendance" head={["Month", "Average", "Working days"]} rows={[]} />
            }>
              {/* Multi-month selector */}
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="mb-2 text-xs font-medium text-slate-600">Select months to export (leave blank for all):</p>
                <div className="flex flex-wrap gap-2">
                  {ALL_MONTHS.map((m) => {
                    const on = selectedMonths.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMonth(m)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${on ? "bg-[#0294ce] text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-[#41afda]"}`}
                        aria-pressed={on}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
                {selectedMonths.length > 0 && (
                  <button type="button" className={`mt-2 ${small} text-[#ac2c28]`} onClick={() => setSelectedMonths([])}>Clear selection</button>
                )}
              </div>
              <SimpleTable head={[{ h: "Month" }, { h: "Average" }, { h: "Working days" }]} empty="Nothing recorded yet." rows={[]} />
            </Panel>
          </div>
        </>
      )}
      <Modal open={!!view} title={view?.section ?? ""} onClose={() => setView(null)}>{view && <><dl><Row k="Students" v={view.students} /><Row k="Present today" v="—" /><Row k="Status" v="Not marked" /></dl><Footer on={() => setView(null)} /></>}</Modal>
    </div>
  );
}

// ═════════════ Admission overview ═════════════
type AdmissionTab = "enquiries" | "applications" | "approved" | "rejected";
interface AdmissionData extends YearData { funnel: { enquiries: number; applications: number; tested: number; approved: number; admitted: number } }
const LIST: Record<AdmissionTab, [string, string[]]> = {
  enquiries: ["Admission enquiries", ["Enquiry no.", "Child", "Class sought", "Parent", "Mobile", "Source", "Counsellor", "Date", "Status"]],
  applications: ["Applications", ["Application no.", "Child", "Class sought", "Parent", "Mobile", "Source", "Applied on", "Status"]],
  approved: ["Applications", ["Application no.", "Child", "Class sought", "Parent", "Mobile", "Source", "Applied on", "Status"]],
  rejected: ["Applications", ["Application no.", "Child", "Class sought", "Parent", "Mobile", "Source", "Applied on", "Status"]],
};

export function AdmissionOverview({ tab }: { tab: AdmissionTab }) {
  const { year, setYear } = useYear();
  const [search, setSearch] = useState("");
  const { data, error } = useLoad(() => schoolFetch<AdmissionData>(`/school/dashboard/admissions${qs({ year })}`), [year]);
  const f = data?.funnel;
  const [title, head] = LIST[tab];
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}% of ${tab === "enquiries" ? "enquiries" : "applications"}` : NOT_YET);
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name={`admission-${tab}`} />
      <Tiles items={[
        { label: "Enquiries", value: num(f?.enquiries ?? 0), sub: "This academic year" },
        { label: "Applications", value: num(f?.applications ?? 0), sub: pct(f?.applications ?? 0, f?.enquiries ?? 0) },
        { label: "Approved", value: num(f?.approved ?? 0), sub: pct(f?.approved ?? 0, f?.applications ?? 0) },
        { label: "Rejected", value: "0", sub: NOT_YET },
        { label: "Admitted", value: num(f?.admitted ?? 0), sub: "Fee paid and class allocated" },
      ]} />
      <div className="mt-5"><Panel title="Admission funnel" sub={data?.year?.name}>
        <BarRows rows={[["Enquiries", f?.enquiries ?? 0], ["Applications", f?.applications ?? 0], ["Tested / interviewed", f?.tested ?? 0], ["Approved", f?.approved ?? 0], ["Admitted", f?.admitted ?? 0]]} />
      </Panel></div>
      <div className="mt-5">
        <Panel title={title} sub="0 records" right={<ExportPrint name={`admission-${tab}`} head={head} rows={[]} />}>
          <div className="border-b border-slate-100 p-4"><input className={`${inputCls} max-w-xs`} placeholder={`Search ${title.toLowerCase()}`} aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <SimpleTable head={head.map((h) => ({ h }))} empty="Nothing in this list yet." rows={[]} />
        </Panel>
      </div>
    </div>
  );
}
