"use client";

import Link from "next/link";
import { useState } from "react";
import { qs } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { BarRows, Panel, SimpleTable, num } from "@/components/admin/dash";
import { Chip, Tag, Tiles } from "@/components/admin/dash-ui";
import { ExportPrint } from "@/components/admin/export-print";
import { ErrorBanner, Modal, btnPrimary, inputCls, useDebounced, useLoad } from "@/components/admin/ui";
import { WheelDatePicker } from "@/components/ui/wheel-date-picker";
import { PageBar, type YearOpt } from "./page-bar";
import { PlatformNotices } from "./notices";
import { SearchSelect } from "@/components/ui/search-select";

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
interface DayFigures { recorded: number; present: number; absent: number; late: number; leave: number; pct: number | null; not_marked: string[]; by_class: { label: string; pct: number | null }[] }
interface FeeFigures { collected: number; annual: number; overdue: number; overdue_students: number; pct: number | null; by_month: { label: string; total: number }[] }
interface Overview extends YearData {
  students: { total: number; active: number; boys: number; girls: number }; staff: { total: number }; attention: { key: string; title: string; sub: string; href: string }[];
  attendance: DayFigures | null; teachers: { marked: number; present: number; on_leave: number }; fees: FeeFigures | null; open_admissions: number | null;
  coming_up: { id: string; title: string; event_date: string; kind: string; audience: string }[];
}
const STEP_LINK: Record<string, string> = { year: "/school/setup?tab=years", grades: "/school/setup?tab=grades", sections: "/school/setup?tab=sections", subjects: "/school/setup?tab=subjects", students: "/school/students" };
const money = (n: number) => (n >= 10_000_000 ? `₹${(n / 10_000_000).toFixed(2)}Cr` : n >= 100_000 ? `₹${(n / 100_000).toFixed(1)}L` : `₹${n.toLocaleString("en-IN")}`);
const percent = (v: number | null) => (v === null ? "—" : `${v}%`);
const classBars = (rows: { label: string; pct: number | null }[]) => rows.filter((r) => r.pct !== null).map((r): [string, number] => [r.label, r.pct as number]);

export type MainTab = "school-overview" | "kpi-cards";
export function MainDashboard({ tab }: { tab: MainTab }) {
  return tab === "kpi-cards" ? <KpiCards /> : <SchoolOverview />;
}

function SchoolOverview() {
  const { year, setYear } = useYear();
  const { data, error, loading } = useLoad(() => schoolFetch<Overview>(`/school/dashboard/overview${qs({ year })}`), [year]);
  const a = data?.attendance, f = data?.fees, t = data?.teachers;
  return (
    <div data-report>
      <PlatformNotices />
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name="school-overview" />
      <Tiles items={[
        { label: "Students", value: loading ? "…" : num(data?.students.total ?? 0), sub: "Whole school" },
        { label: "Present today", value: a?.recorded ? num(a.present) : "—", sub: !data ? "" : !a ? "Not in your plan" : a.recorded ? `${percent(a.pct)} of those marked` : "Attendance not marked today" },
        { label: "Fees collected", value: f ? money(f.collected) : "—", sub: !data ? "" : !f ? "Not available for your role or plan" : f.annual ? `${percent(f.pct)} of ${money(f.annual)}` : "No fee plans yet" },
        { label: "Staff present", value: `${t?.marked ? num(t.present) : "—"} of ${num(data?.staff.total ?? 0)}`, sub: !t ? "" : t.marked ? `${num(t.on_leave)} on leave today` : "Staff attendance not marked today" },
        { label: "Open admissions", value: data?.open_admissions ?? "—", sub: data && data.open_admissions === null ? "Not in your plan" : "Applications in progress" },
      ]} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="Attendance today by class" sub="% present" right={<Link href="/school/dashboard/attendance-overview" className={small}>Attendance</Link>}>
          {a && classBars(a.by_class).length ? <BarRows rows={classBars(a.by_class)} format={(n) => `${n}%`} /> : <Empty text={loading ? "Loading…" : NO_ATTENDANCE} />}
        </Panel>
        <Panel title="Needs your attention">
          {!data?.attention.length ? <Empty text={loading ? "Loading…" : "Nothing needs your attention."} /> : (
            <ul className="divide-y divide-slate-100">
              {data.attention.map((x) => (
                <li key={x.key} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#f8ecd6] text-sm font-bold text-[#8a5a0b]" aria-hidden="true">!</span>
                  <div className="min-w-0 flex-1"><p className="text-[13.5px] font-medium text-slate-900">{x.title}</p><p className="text-xs text-slate-500">{x.sub}</p></div>
                  <Link href={STEP_LINK[x.key] ?? x.href} className={small}>Start</Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Fee collection" sub="₹, this academic year">
          {f?.by_month.length ? <BarRows rows={f.by_month.map((m): [string, number] => [m.label, m.total])} format={money} /> : <Empty text={loading ? "Loading…" : "Fees have not been recorded yet."} />}
        </Panel>
        <Panel title="Coming up">
          {!data?.coming_up.length ? <Empty text={loading ? "Loading…" : "Nothing is scheduled yet."} /> : (
            <ul className="divide-y divide-slate-100">{data.coming_up.map((e) => <li key={e.id} className="flex items-center gap-3 px-5 py-3"><div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-medium text-slate-900">{e.title}</p><p className="text-xs text-slate-500">{e.kind} · {e.audience}</p></div><span className="shrink-0 text-xs text-slate-500">{day(e.event_date)}</span></li>)}</ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function KpiCards() {
  const { year, setYear } = useYear();
  const { data, error, loading } = useLoad(() => schoolFetch<YearData & { items: { label: string; value: number | null; note: string }[] }>(`/school/dashboard/kpis${qs({ year })}`), [year]);
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name="kpi-cards" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[#dceff9] px-4 py-3.5"><p className="text-xs text-slate-700">On track</p><p className="mt-0.5 text-[26px] font-bold text-slate-900">—</p><p className="text-xs text-slate-700">No targets are set yet</p></div>
        <div className="rounded-2xl bg-[#d9efe8] px-4 py-3.5"><p className="text-xs text-slate-700">Recorded</p><p className="mt-0.5 text-[26px] font-bold text-slate-900">{data ? `${data.items.filter((k) => k.value !== null).length} of ${data.items.length}` : "—"}</p><p className="text-xs text-slate-700">Measures with records this year</p></div>
      </div>
      {loading && !data && <Empty text="Loading…" />}
      <div className="mt-4 grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))" }}>
        {(data?.items ?? []).map((k) => (
          <div key={k.label} className="flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[13px] text-slate-600">{k.label}</p>
            <p className="text-2xl font-bold text-slate-900">{percent(k.value)}</p>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#dceff9]"><div className="h-full rounded-full bg-[#0294CE]" style={{ width: `${Math.min(100, k.value ?? 0)}%` }} /></div>
            <p className="text-xs text-slate-500">{k.note}</p>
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
        <Panel title="Students" sub={`${num(rows.length)} students`}>
          <div className="flex flex-wrap gap-2.5 border-b border-slate-100 p-4">
            <input className={`${inputCls} max-w-xs`} placeholder="Search students" aria-label="Search students" value={search} onChange={(e) => setSearch(e.target.value)} />
            <SearchSelect className={`${inputCls} max-w-[10rem]`} aria-label="Class" value={grade} onChange={(e) => setGrade(e.target.value)}><option value="">All classes</option>{(data?.grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</SearchSelect>
            <select className={`${inputCls} max-w-[10rem]`} aria-label="Gender" value={gender} onChange={(e) => setGender(e.target.value)}><option value="">All genders</option><option value="male">Male</option><option value="female">Female</option></select>
          <ExportPrint name={`students-${tab}`} head={["Student name", "Admission no.", "Class", "Gender", "Father", "Mobile", "Status"]} rows={rows.map((r) => [r.name, r.registration_no, r.class_section, r.gender, r.father, r.mobile, r.status])} /></div>
          <SimpleTable head={[{ h: "Student name" }, { h: "Class" }, { h: "Gender" }, { h: "Father" }, { h: "Mobile" }, { h: "Attendance" }, { h: "Fee due" }, { h: "Status" }, { h: "" }]} empty={loading ? "Loading…" : "No students."}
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
interface StaffData { today: { marked: number; present: number; on_leave: number }; stats: { total: number; teaching: number; non_teaching: number; ratio: number | null }; by_role: { label: string; value: number }[]; list: StaffRow[]; sample_of: number }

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
        { label: "Total staff", value: num(s?.total ?? 0), sub: data?.today.marked ? `Present today: ${num(data.today.present)}` : "Attendance not marked today" },
        { label: "Teaching", value: num(s?.teaching ?? 0), sub: s?.ratio ? `Student · teacher ratio 1 : ${s.ratio}` : "Student · teacher ratio —" },
        { label: "Non-teaching", value: num(s?.non_teaching ?? 0), sub: "Admin, accounts, transport, support" },
        { label: "On leave today", value: data ? num(data.today.on_leave) : "—", sub: "Approved leave" },
      ]} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="By role" sub={`Sample of ${num(data?.sample_of ?? 0)}`}><BarRows rows={(data?.by_role ?? []).map((c): [string, number] => [c.label, c.value])} /></Panel>
        <Panel title="By qualification"><Empty text="Qualifications are not recorded yet." /></Panel>
      </div>
      <div className="mt-5">
        <Panel title="Staff" sub={`${num(rows.length)} staff`}>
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
          <ExportPrint name={`staff-${tab}`} head={["Name", "Designation", "Type", "Mobile", "Joined", "Status"]} rows={rows.map((r) => [r.name, r.designation, r.type, r.mobile, day(r.joined), r.status])} /></div>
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
interface AttendanceData extends YearData {
  date: string; day: DayFigures;
  sections: { section: string; students: number; marked: boolean; present: number; pct: number | null; marked_by: string }[];
  months: { key: string; month: string; pct: number | null; days: number }[];
  long_absent: { id: string; days: number; name: string; class_label: string }[];
}
const todayIn = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const ALL_MONTHS = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];

export function AttendanceOverview({ tab }: { tab: AttendanceTab }) {
  const { year, setYear } = useYear();
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [date, setDate] = useState(todayIn);
  const [months, setMonths] = useState<string[]>([]);
  const [view, setView] = useState<AttendanceData["sections"][number] | null>(null);
  const { data, error, loading } = useLoad(() => schoolFetch<AttendanceData>(`/school/dashboard/attendance${qs({ year, date })}`), [year, date]);
  const sections = (data?.sections ?? []).filter((x) => (!search.trim() || x.section.toLowerCase().includes(search.trim().toLowerCase())) && (!sectionFilter || x.section === sectionFilter));
  const chosen = (data?.months ?? []).filter((m) => !months.length || months.includes(m.month));
  const d = data?.day;
  const isToday = date === todayIn();
  const picker = <><WheelDatePicker value={date} max={todayIn()} required onChange={(e) => setDate(e.target.value || todayIn())} className={`${inputCls} max-w-[12rem]`} aria-label="Attendance date" />{!isToday && <button type="button" className={small} onClick={() => setDate(todayIn())}>Reset to today</button>}</>;
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name={`attendance-${tab}`} />
      {tab === "today" && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3"><span className="text-sm font-medium text-slate-700">Date</span>{picker}</div>
          <Tiles items={[
            { label: "Present", value: d?.recorded ? num(d.present) : "—", sub: d?.recorded ? `${percent(d.pct)} of those marked` : NOT_YET },
            { label: "Absent", value: d?.recorded ? num(d.absent) : "—", sub: d?.recorded ? `${num(d.leave)} on approved leave` : NOT_YET },
            { label: "Late", value: d?.recorded ? num(d.late) : "—", sub: d?.recorded ? "Counted as present" : NOT_YET },
            { label: "Classes not marked", value: d ? num(d.not_marked.length) : "—", sub: d?.not_marked.slice(0, 3).join(", ") || (d ? "All marked" : "") },
          ]} />
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel title="Present by class" sub="%">{d && classBars(d.by_class).length ? <BarRows rows={classBars(d.by_class)} format={(n) => `${n}%`} /> : <Empty text={loading ? "Loading…" : NO_ATTENDANCE} />}</Panel>
            <Panel title="Absent 3+ days in a row">
              {!data?.long_absent.length ? <Empty text={loading ? "Loading…" : "Nobody."} /> : <ul className="divide-y divide-slate-100">{data.long_absent.map((x) => <li key={x.id} className="flex items-center gap-3 px-5 py-3"><div className="min-w-0 flex-1"><Link href={`/school/students/student-profile?studentId=${x.id}`} className="block truncate text-[13.5px] font-medium text-[#026f9b] hover:underline">{x.name}</Link><p className="text-xs text-slate-500">{x.class_label}</p></div><span className="shrink-0 text-xs font-semibold text-[#ac2c28]">{x.days} days</span></li>)}</ul>}
            </Panel>
          </div>
        </>
      )}
      {tab === "class-wise" && (
        <Panel title="Class-wise" sub={`${num(sections.length)} sections`}>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 p-4">
            <input className={`${inputCls} max-w-xs`} placeholder="Search sections" aria-label="Search sections" value={search} onChange={(e) => setSearch(e.target.value)} />
            <SearchSelect className={`${inputCls} max-w-[12rem]`} aria-label="Filter by section" value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
              <option value="">All sections</option>
              {(data?.sections ?? []).map((x) => <option key={x.section} value={x.section}>{x.section}</option>)}
            </SearchSelect>
            {picker}
          <ExportPrint name="class-wise-attendance" head={["Section", "Students", "Present", "%", "Marked by", "Status"]} rows={sections.map((x) => [x.section, x.students, x.marked ? x.present : "—", percent(x.pct), x.marked_by || "—", x.marked ? "Marked" : "Not marked"])} /></div>
          <SimpleTable head={[{ h: "Section" }, { h: "Students" }, { h: "Present" }, { h: "%" }, { h: "Marked by" }, { h: "Status" }, { h: "" }]} empty={loading ? "Loading…" : "No sections yet."}
            rows={sections.map((x) => [<b key="s" className="font-semibold text-slate-900">{x.section}</b>, x.students, x.marked ? x.present : "—", percent(x.pct), x.marked_by || "—", <Chip key="c" tone={x.marked ? "good" : "mute"}>{x.marked ? "Marked" : "Not marked"}</Chip>, <button key="v" type="button" className={small} onClick={() => setView(x)}>View details</button>])} />
        </Panel>
      )}
      {tab === "monthly" && (
        <>
          <Panel title="Monthly attendance" sub={data?.year?.name}>{chosen.some((m) => m.pct !== null) ? <BarRows rows={chosen.filter((m) => m.pct !== null).map((m): [string, number] => [m.month, m.pct as number])} format={(n) => `${n}%`} /> : <Empty text={loading ? "Loading…" : NO_ATTENDANCE} />}</Panel>
          <div className="mt-5">
            <Panel title="By month" sub={months.length ? `${months.length} month${months.length === 1 ? "" : "s"} selected` : "All months"} right={<ExportPrint name="monthly-attendance" head={["Month", "Average", "Working days"]} rows={chosen.map((m) => [m.month, percent(m.pct), m.days])} />}>
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="mb-2 text-xs font-medium text-slate-600">Select months to show (leave blank for all):</p>
                <div className="flex flex-wrap gap-2">
                  {ALL_MONTHS.map((m) => { const on = months.includes(m); return <button key={m} type="button" aria-pressed={on} onClick={() => setMonths(on ? months.filter((x) => x !== m) : [...months, m])} className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${on ? "bg-[#0294ce] text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-[#41afda]"}`}>{m}</button>; })}
                </div>
                {months.length > 0 && <button type="button" className={`mt-2 ${small} text-[#ac2c28]`} onClick={() => setMonths([])}>Clear selection</button>}
              </div>
              <SimpleTable head={[{ h: "Month" }, { h: "Average" }, { h: "Working days" }]} empty={months.length ? "Nothing recorded in those months." : "Nothing recorded yet."} rows={chosen.map((m) => [<b key="m" className="font-semibold text-slate-900">{m.month}</b>, percent(m.pct), m.days])} />
            </Panel>
          </div>
        </>
      )}
      <Modal open={!!view} title={view?.section ?? ""} onClose={() => setView(null)}>{view && <><dl><Row k="Date" v={day(date)} /><Row k="Students" v={view.students} /><Row k="Present" v={view.marked ? view.present : "—"} /><Row k="Attendance" v={percent(view.pct)} /><Row k="Marked by" v={view.marked_by || "—"} /><Row k="Status" v={view.marked ? "Marked" : "Not marked"} /></dl><Footer on={() => setView(null)} /></>}</Modal>
    </div>
  );
}

// ═════════════ Admission overview ═════════════
type AdmissionTab = "enquiries" | "applications" | "approved" | "rejected";
interface AdmissionRow { id: string; code: string; child: string; class_sought: string; parent: string; mobile: string; source: string; date: string; status: string; counsellor?: string; raw?: string }
interface AdmissionData extends YearData { available: boolean; names: boolean; rejected: number; funnel: { enquiries: number; applications: number; tested: number; approved: number; admitted: number }; enquiries: AdmissionRow[]; applications: AdmissionRow[] }
const LIST: Record<AdmissionTab, [string, string[]]> = {
  enquiries: ["Admission enquiries", ["Enquiry no.", "Child name", "Class sought", "Parent", "Mobile", "Source", "Counsellor", "Date", "Status"]],
  applications: ["Applications", ["Application no.", "Child name", "Class sought", "Parent", "Mobile", "Source", "Applied on", "Status"]],
  approved: ["Applications", ["Application no.", "Child name", "Class sought", "Parent", "Mobile", "Source", "Applied on", "Status"]],
  rejected: ["Applications", ["Application no.", "Child name", "Class sought", "Parent", "Mobile", "Source", "Applied on", "Status"]],
};
const OK = ["Approved", "Fee paid", "Registered", "Allocated"];

export function AdmissionOverview({ tab }: { tab: AdmissionTab }) {
  const { year, setYear } = useYear();
  const [search, setSearch] = useState("");
  const { data, error, loading } = useLoad(() => schoolFetch<AdmissionData>(`/school/dashboard/admissions${qs({ year })}`), [year]);
  const f = data?.funnel;
  const [title, head] = LIST[tab];
  const share = (a: number, b: number, of: string) => (b ? `${Math.round((a / b) * 100)}% of ${of}` : "None yet");
  const source = tab === "enquiries" ? data?.enquiries ?? [] : (data?.applications ?? []).filter((r) => (tab === "approved" ? OK.includes(r.raw ?? "") : tab === "rejected" ? r.raw === "Rejected" : true));
  const rows = source.filter((r) => !search.trim() || Object.values(r).join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const values = rows.map((r) => [r.code, r.child, r.class_sought, r.parent, r.mobile || "—", r.source, ...(tab === "enquiries" ? [r.counsellor || "—"] : []), day(r.date), r.status]);
  return (
    <div data-report>
      <ErrorBanner message={error} />
      <PageBar years={asOpts(data?.years ?? [])} year={data?.year?.id ?? ""} onYear={setYear} name={`admission-${tab}`} />
      <Tiles items={[
        { label: "Enquiries", value: num(f?.enquiries ?? 0), sub: "This academic year" },
        { label: "Applications", value: num(f?.applications ?? 0), sub: share(f?.applications ?? 0, f?.enquiries ?? 0, "enquiries") },
        { label: "Approved", value: num(f?.approved ?? 0), sub: share(f?.approved ?? 0, f?.applications ?? 0, "applications") },
        { label: "Rejected", value: num(data?.rejected ?? 0), sub: share(data?.rejected ?? 0, f?.applications ?? 0, "applications") },
        { label: "Admitted", value: num(f?.admitted ?? 0), sub: "Fee paid and class allocated" },
      ]} />
      <div className="mt-5"><Panel title="Admission funnel" sub={data?.year?.name}>
        <BarRows rows={[["Enquiries", f?.enquiries ?? 0], ["Applications", f?.applications ?? 0], ["Tested / interviewed", f?.tested ?? 0], ["Approved", f?.approved ?? 0], ["Admitted", f?.admitted ?? 0]]} />
      </Panel></div>
      <div className="mt-5">
        <Panel title={title} sub={`${num(rows.length)} records`}>
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4"><input className={`${inputCls} max-w-xs`} placeholder={`Search ${title.toLowerCase()}`} aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} /><ExportPrint name={`admission-${tab}`} head={head} rows={values} /></div>
          <SimpleTable head={head.map((h) => ({ h }))} empty={loading ? "Loading…" : data && !data.available ? "Admissions are not part of your school's plan." : data && !data.names ? "The list is shown to the admissions team." : "Nothing in this list yet."} rows={values} />
        </Panel>
      </div>
    </div>
  );
}
