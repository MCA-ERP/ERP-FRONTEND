"use client";

import { useState } from "react";
import { Award, FlaskConical, Heart, Images, Trophy } from "lucide-react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, Modal, inputCls } from "@/components/admin/ui";
import { Head, whiteBtn } from "../../teacher/t/head";
import { useParent } from "../context";
import { ChildBar, DataTable, Empty, Loaded, Note, Pairs, Status, Tiles, bluePill, bold, dmy, inr, pill, row, useChildPath, useGet } from "./kit";
import { sendFile } from "./send-file";
import { SearchSelect } from "@/components/ui/search-select";

const field = `${inputCls} !py-1.5 text-[12.5px]`;
const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(todayIso())) / 86400000);

// ═════════════ photo gallery ═════════════
interface Album { id: string; title: string; event: string; album_date: string; audience: string; photo_count: number; caption: string }
const COVERS: [RegExp, typeof Images, string][] = [
  [/sport|meet|athlet/i, Trophy, "from-[#8fe38f] to-[#3fcc9c]"], [/science|lab|exhibit/i, FlaskConical, "from-[#8ee3cf] to-[#459bd1]"],
  [/teacher|children|family/i, Heart, "from-[#c98fe8] to-[#cc3fa0]"], [/prize|award|ceremony|investiture/i, Award, "from-[#97a6e8] to-[#7a3fcc]"],
];
export function PhotoGallery() {
  const { child } = useParent();
  const r = useGet<{ albums: Album[] }>("/parent/events");
  return (
    <>
      <Head title="Albums" subtitle={`Photos from school events and class activities for ${child?.first_name ?? "your child"}'s class.`} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(d) => {
          const mine = d.albums.filter((a) => a.audience === "Whole school" || a.audience.toLowerCase() === (child?.class_label ?? "").toLowerCase());
          return !mine.length ? <Empty>No albums have been published yet.</Empty> : (
            <>
              <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">{mine.map((a) => { const [, Icon, tone] = COVERS.find(([re]) => re.test(`${a.title} ${a.event}`)) ?? [null, Images, "from-[#e3c28f] to-[#b5cc3f]"]; return (
                <li key={a.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className={`grid h-32 place-items-center bg-gradient-to-br ${tone}`}><Icon className="size-10 text-white" strokeWidth={1.5} aria-hidden="true" /></div>
                  <div className="p-3"><h2 className="text-[13px] font-bold text-slate-900">{a.title}</h2><p className="mt-0.5 text-[11.5px] text-slate-500">{dmy(a.album_date)} · {a.photo_count} photos · {a.audience}</p>{a.caption && <p className="mt-1 text-[11.5px] text-slate-600">{a.caption}</p>}</div>
                </li>
              ); })}</ul>
              <Note>The school records each album&apos;s details; the photos themselves are not yet stored in this app.</Note>
            </>
          );
        }}</Loaded>
      </div>
    </>
  );
}

// ═════════════ school bus ═════════════
interface Crew { name: string; mobile: string | null }
interface Bus {
  allocated: boolean; status: string; route: { name: string; area: string; at_school: string; departure: string }; stop: { name: string; pickup: string; drop: string } | null; stops: { name: string; pickup: string; drop: string; mine: boolean }[];
  vehicle: { name: string; reg_no: string; type: string } | null; driver: (Crew & { police: string }) | null; attendant: (Crew & { first_aid?: boolean | null }) | null; share_location: boolean; trips: { type: string; status: string; started: string; ended: string; delay: number; stops_done: number }[];
  extra: null | { date: string; distance_km: number | null; minutes: number | null; vehicle: { seats: number | null; model: string; gps: string; fitness_until: string | null } | null; driver: { licence_until: string | null; experience: number | null } | null; manager: Crew | null; updates: { id: string; type: string; message: string; time: string }[]; alerts: { time: string; alert: string }[]; rules: { away: number; reach: boolean; late: boolean; off: boolean }; can_save: boolean };
}
const NO_BUS = "Your child is not using the school bus. To ask for it, send a Transport Change under Requests.";
function BusPage({ title, subtitle, refresh = false, children }: { title: string; subtitle: (b: Bus | null) => string; refresh?: boolean; children: (b: Bus, reload: () => void) => React.ReactNode }) {
  const r = useGet<Bus>(useChildPath("/parent/bus"));
  return (
    <>
      <Head title={title} subtitle={subtitle(r.data?.allocated ? r.data : null)} action={refresh ? <button type="button" className={whiteBtn} onClick={r.reload}>Refresh</button> : undefined} />
      <div className="space-y-4">
        <ChildBar />
        <Loaded r={r}>{(b) => (!b.allocated ? <Empty>{NO_BUS}</Empty> : <>{b.status !== "Active" && <Note tone="amber">A transport change is waiting with the transport office.</Note>}{children(b, r.reload)}</>)}</Loaded>
      </div>
    </>
  );
}
export function BusRoute() {
  const { child } = useParent();
  return (
    <BusPage title="Bus Route Details" subtitle={(b) => `${child?.first_name ?? "Your child"}${b ? ` travels on ${b.route.name}` : "'s school bus"}. Pickup and drop times are for regular school days.`}>{(b) => (
      <>
        <Tiles items={[{ label: "Route", value: b.route.name, sub: b.vehicle?.reg_no ?? b.route.area }, { label: "Pickup", value: b.stop?.pickup || "—", sub: b.stop?.name ?? "No stop chosen" }, { label: "Drop", value: b.stop?.drop || "—", sub: b.stop?.name }, { label: "Distance", value: b.extra?.distance_km ? `${b.extra.distance_km} km` : "—", sub: b.extra?.minutes ? `About ${b.extra.minutes} minutes` : undefined }]} />
        <DataTable title={`Stops on ${b.route.name}`} sub={`${b.stops.length} stops`} name="bus-stops" head={[{ h: "Stop" }, { h: "Morning pickup" }, { h: "Afternoon drop" }]}
          rows={b.stops.map((s) => row([s.name, s.pickup, s.drop], [<span key="s">{bold(s.name)}{s.mine && <span className="ml-2 rounded-full border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600">{child?.first_name}&apos;s stop</span>}</span>, s.pickup || "—", s.drop || "—"]))} />
      </>
    )}</BusPage>
  );
}
const Call = ({ p, who }: { p: Crew | null; who: string }) => (p?.mobile ? <a href={`tel:${p.mobile.replace(/[^+\d]/g, "")}`} className={`${pill} inline-block`}>Call {who}</a> : undefined);
export function DriverInfo() {
  return (
    <BusPage title="Driver Information" subtitle={(b) => `Who drives and looks after the children${b ? ` on ${b.route.name}` : ""}.`}>{(b) => (
      <>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Driver" sub={b.route.name} right={<Call p={b.driver} who="driver" />}><div className="p-4">{b.driver ? <Pairs rows={[["Name", b.driver.name], ["Mobile", b.driver.mobile ?? "Not shared"], ["Licence", b.extra?.driver?.licence_until ? `Valid till ${dmy(b.extra.driver.licence_until)}` : "—"], ["Experience", b.extra?.driver?.experience ? `${b.extra.driver.experience} years` : "—"], ["Police verification", <Status key="p" value={b.driver.police} />]]} /> : <p className="text-[13px] text-slate-400">Not assigned yet.</p>}</div></Panel>
          <Panel title="Attendant" sub={b.route.name} right={<Call p={b.attendant} who="attendant" />}><div className="p-4">{b.attendant ? <Pairs rows={[["Name", b.attendant.name], ["Mobile", b.attendant.mobile ?? "Not shared"], ["First aid trained", b.attendant.first_aid ? "Yes" : "—"]]} /> : <p className="text-[13px] text-slate-400">Not assigned yet.</p>}</div></Panel>
        </div>
        <Panel title="Vehicle"><div className="p-4"><Pairs rows={[["Bus", b.vehicle ? [b.vehicle.reg_no, b.extra?.vehicle?.model || b.vehicle.type, b.extra?.vehicle?.seats ? `${b.extra.vehicle.seats} seats` : ""].filter(Boolean).join(" · ") : "Not assigned yet"], ["GPS", b.extra?.vehicle?.gps ?? "—"], ["Fitness certificate", b.extra?.vehicle?.fitness_until ? `Valid till ${dmy(b.extra.vehicle.fitness_until)}` : "—"], ["Transport manager", b.extra?.manager ? [b.extra.manager.name, b.extra.manager.mobile].filter(Boolean).join(" · ") : "—"]]} /></div></Panel>
      </>
    )}</BusPage>
  );
}
/** Today's running trip and the stops in the order it visits them. */
const progress = (b: Bus) => { const trip = b.trips.find((t) => !t.ended) ?? b.trips[b.trips.length - 1]; const order = trip?.type === "Afternoon" ? [...b.stops].reverse() : b.stops; return { trip, order, done: trip?.stops_done ?? 0 }; };
function Line({ b }: { b: Bus }) {
  const { order, done, trip } = progress(b);
  return (
    <ol className="flex overflow-x-auto px-4 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{order.map((s, i) => { const reached = !!trip && i < done; return (
      <li key={s.name} className="min-w-[7rem] flex-1 text-center">
        <span className="relative flex items-center"><span className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : reached ? "bg-[#026f9b]" : "bg-slate-200"}`} /><span className={`size-3.5 rounded-full border-2 ${reached ? "border-[#026f9b] bg-[#026f9b]" : trip && i === done ? "border-[#026f9b] bg-[#f8ecd6]" : "border-slate-300 bg-white"}`} /><span className={`h-0.5 flex-1 ${i === order.length - 1 ? "opacity-0" : i < done - 1 ? "bg-[#026f9b]" : "bg-slate-200"}`} /></span>
        <span className={`mt-1.5 block text-[12px] font-bold ${s.mine ? "text-[#026f9b]" : "text-slate-900"}`}>{s.name}</span><span className="block text-[11px] text-slate-500">{(trip?.type === "Afternoon" ? s.drop : s.pickup) || "—"}</span>
      </li>
    ); })}</ol>
  );
}
export function VehicleTracking() {
  return (
    <BusPage title="Vehicle Tracking" refresh subtitle={(b) => `Where ${b ? `the ${b.route.name} bus` : "the bus"} is today, from the stops it has reached.`}>{(b) => {
      if (!b.share_location) return <Empty>The school does not share trip progress.</Empty>;
      const { trip, order, done } = progress(b);
      const next = trip && !trip.ended ? order[done] : undefined;
      const time = (s?: { pickup: string; drop: string }) => (s ? (trip?.type === "Afternoon" ? s.drop : s.pickup) : "");
      return (
        <>
          <Tiles items={[{ label: "Bus", value: trip ? (trip.ended ? "Trip finished" : trip.status) : "No trip yet", sub: trip ? `${trip.type} trip${trip.delay ? ` · ${trip.delay} min late` : ""}` : "Today" }, { label: "Next stop", value: next?.name ?? "—", sub: next ? `Due ${time(next)}` : undefined }, { label: "Your stop", value: b.stop?.name ?? "—", sub: b.stop ? `Due ${time(b.stop)}` : undefined }]} />
          <Panel title="Trip progress" sub={b.route.name}><Line b={b} /></Panel>
          <Note>This shows the stops the bus has been marked at; it is not a live map.</Note>
        </>
      );
    }}</BusPage>
  );
}
export function DriverUpdates() {
  const { child } = useParent();
  return (
    <BusPage title="Driver Updates" refresh subtitle={(b) => `Messages about ${child?.first_name ?? "your child"}'s bus today.${b?.stop ? ` The stop is ${b.stop.name}.` : ""}`}>{(b) => (!b.extra?.updates.length ? <Note>No updates yet today.</Note> : (
      <DataTable title="Updates today" sub={`${b.extra.updates.length} updates`} name="driver-updates" head={[{ h: "Time" }, { h: "Type" }, { h: "Message" }]} rows={b.extra.updates.map((u) => row([u.time, u.type, u.message], [bold(u.time), <Status key="t" value={u.type} />, u.message]))} />
    ))}</BusPage>
  );
}
export function BusAlerts() {
  const { child } = useParent();
  return (
    <BusPage title="Bus Alerts" refresh subtitle={(b) => (b ? `${b.route.name}${b.vehicle ? ` (${b.vehicle.reg_no})` : ""}${b.stop ? `, stop ${b.stop.name}` : ""}.` : "Choose when to be told about the bus.")}>{(b, reload) => (
      <>
        <Panel title={b.route.departure ? `Bus leaves school at ${b.route.departure}` : "Today's trip"}><Line b={b} /></Panel>
        {b.extra && <Rules key={JSON.stringify(b.extra.rules)} extra={b.extra} name={child?.first_name ?? "your child"} reload={reload} />}
        <DataTable title="Bus alerts today" sub={`${b.extra?.alerts.length ?? 0} alerts`} name="bus-alerts" head={[{ h: "Time" }, { h: "Alert" }]} empty="No alert yet today." rows={(b.extra?.alerts ?? []).map((a) => row([a.time, a.alert], [a.time, bold(a.alert)]))} />
      </>
    )}</BusPage>
  );
}
function Rules({ extra, name, reload }: { extra: NonNullable<Bus["extra"]>; name: string; reload: () => void }) {
  const [v, setV] = useState(extra.rules);
  const [done, setDone] = useState("");
  const act = useAction(reload);
  const tick = (k: "reach" | "late" | "off", label: string) => <label className="flex items-center gap-2.5 text-[13px] text-slate-900"><input type="checkbox" className="size-4 accent-[#0294CE]" checked={v[k]} onChange={(e) => { setV({ ...v, [k]: e.target.checked }); setDone(""); }} />{label}</label>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); void act.run(async () => { await schoolFetch("/parent/bus/alerts", json("PUT", v)); setDone("Saved."); }); }}>
      <Panel title="When to alert me">
        <ErrorBanner message={act.error} />
        <div className="space-y-3 p-4">
          <label className="block text-[12.5px] font-medium text-slate-900">Bus is … away<SearchSelect className={`${field} mt-1 !w-48`} value={v.away} onChange={(e) => { setV({ ...v, away: Number(e.target.value) }); setDone(""); }}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} {n === 1 ? "stop" : "stops"}</option>)}</SearchSelect></label>
          {tick("reach", "When the bus reaches my stop")}{tick("late", "If the bus is more than 10 minutes late")}{tick("off", `When ${name} gets off (card tap)`)}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-4 py-3"><span role="status" className="mr-auto text-[12.5px] text-slate-600">{done || "Your choices are saved for when the school switches on bus alerts."}</span><button type="submit" className={bluePill} disabled={act.busy || !extra.can_save}>Save</button></div>
      </Panel>
    </form>
  );
}

// ═════════════ health ═════════════
interface Health {
  record: { blood_group: string; allergies: string; conditions: string } | null; blood_group: string; vaccines: { vaccine: string; status: string }[];
  screenings: { id: string; screened_on: string; height_cm: number | null; weight_kg: number | null; vision: string; checkup: string }[];
  medicines: { id: string; medicine: string; dose_when: string; until: string; status: string }[]; updates: { id: string; code: string; kind: string; details: string; sent_on: string; status: string }[];
}
const useHealth = () => useGet<Health>(useChildPath("/parent/health"));
const bmi = (h: number | null, w: number | null) => (h && w ? (Number(w) / (h / 100) ** 2).toFixed(1) : "—");
function HealthPage({ title, subtitle, children }: { title: string; subtitle: (name: string) => string; children: (h: Health, reload: () => void) => React.ReactNode }) {
  const { child } = useParent();
  const r = useHealth();
  return (<><Head title={title} subtitle={subtitle(child?.first_name ?? "your child")} /><div className="space-y-4"><ChildBar /><Loaded r={r}>{(d) => children(d, r.reload)}</Loaded></div></>);
}
export const HeightWeight = () => (
  <HealthPage title="Height & Weight" subtitle={(n) => `${n}'s height and weight measured at school health check-ups.`}>{(d) => { const last = d.screenings.find((s) => s.height_cm || s.weight_kg); return (
    <>
      <Tiles items={[{ label: "Height", value: last?.height_cm ? `${last.height_cm} cm` : "—", sub: last ? `Measured ${dmy(last.screened_on)}` : "No check-up yet" }, { label: "Weight", value: last?.weight_kg ? `${last.weight_kg} kg` : "—" }, { label: "BMI", value: bmi(last?.height_cm ?? null, last?.weight_kg ?? null), sub: "A school doctor reads this for the child's age" }]} />
      <DataTable title="Height and weight" sub={`${d.screenings.length} check-ups`} name="height-weight" search head={[{ h: "Date" }, { h: "Height (cm)" }, { h: "Weight (kg)" }, { h: "BMI" }, { h: "Check-up" }, { h: "Eyesight" }]} empty="No check-up has been recorded."
        rows={d.screenings.map((s) => row([s.screened_on, s.height_cm ?? "—", s.weight_kg ?? "—", bmi(s.height_cm, s.weight_kg), s.checkup, s.vision], [bold(dmy(s.screened_on)), s.height_cm ?? "—", s.weight_kg ?? "—", bmi(s.height_cm, s.weight_kg), s.checkup || "—", s.vision || "—"]))} />
    </>
  ); }}</HealthPage>
);
export const BloodGroup = () => (
  <HealthPage title="Blood Group" subtitle={(n) => `Blood group on record for ${n}.`}>{(d) => { const g = d.record?.blood_group || d.blood_group; return !g ? <Empty>No blood group is on record. Please give it to the school office.</Empty> : (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4"><span className="grid size-20 place-items-center rounded-full bg-[#fce0df] text-2xl font-bold text-[#ac2c28]">{g}</span><div><h2 className="text-lg font-bold text-slate-900">Blood group {g}</h2><p className="text-[12.5px] text-slate-500">From the school&apos;s health record. Tell the school office if this is wrong.</p></div></div>
  ); }}</HealthPage>
);
const Updates = ({ d, kind }: { d: Health; kind: string }) => { const list = d.updates.filter((u) => u.kind === kind); return list.length ? <DataTable title="Sent to the school nurse" sub={`${list.length} sent`} head={[{ h: "Number" }, { h: "Details" }, { h: "Sent" }, { h: "Status" }]} rows={list.map((u) => row([u.code, u.details, u.sent_on, u.status], [bold(u.code), u.details, dmy(u.sent_on), <Status key="s" value={u.status} />]))} /> : null; };
function SendHealth({ kind, title, reload }: { kind: "Medical note" | "Vaccination card"; title: string; reload: () => void }) {
  const { child } = useParent();
  const note = kind === "Medical note";
  const [details, setDetails] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState("");
  const act = useAction(reload);
  const clear = () => { setDetails(""); setFile(null); setRound((n) => n + 1); };
  const send = () => act.run(async () => {
    if (!note && !file) throw new Error("Choose the card or certificate.");
    const x = await schoolFetch<{ id: string; code: string }>("/parent/health/updates", json("POST", { student_id: child?.id, kind, details: note ? details : "Vaccination card" }));
    const proof = file ? await sendFile(`/parent/health/updates/${x.id}/file`, file).then(() => "", (e: Error) => ` The file was not attached: ${e.message}`) : "";
    clear(); setDone(`${x.code} sent to the school nurse.${proof}`);
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); setDone(""); void send(); }}>
      <Panel title={title}>
        <ErrorBanner message={act.error} />
        <div className="space-y-3.5 p-4">
          {note && <label className="block text-[12.5px] font-medium text-slate-900">What&apos;s changed<textarea required minLength={3} maxLength={300} placeholder="New allergy, medicine, condition or doctor's advice" className={`${field} mt-1 min-h-20`} value={details} onChange={(e) => setDetails(e.target.value)} /></label>}
          <label className="block text-[12.5px] font-medium text-slate-900">{note ? "Doctor's note" : "Card or certificate"}<input key={round} type="file" accept="application/pdf,image/png,image/jpeg" className={`${field} mt-1`} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        </div>
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-4 py-3">{done && <span role="status" className="mr-auto text-[13px] font-semibold text-emerald-700">{done}</span>}<button type="button" className={pill} onClick={() => { clear(); setDone(""); }}>Discard</button><button type="submit" className={bluePill} disabled={act.busy || !child}>{note ? "Send to school nurse" : "Upload"}</button></div>
      </Panel>
    </form>
  );
}
export const MedicalNotes = () => (
  <HealthPage title="Medical Notes" subtitle={(n) => `Medical notes the school keeps for ${n}. The school nurse sees these.`}>{(d, reload) => {
    const items: [string, string][] = [["Allergy", d.record?.allergies || "None recorded"], ["Condition", d.record?.conditions || "None recorded"], ["Medication", d.medicines.filter((m) => m.status !== "Stopped" && m.until >= todayIso()).map((m) => `${m.medicine} (${m.dose_when}, till ${dmy(m.until)})`).join("; ") || "None"]];
    return (<><DataTable title="Medical notes" sub={`${items.length} notes`} name="medical-notes" head={[{ h: "Type" }, { h: "Details" }]} rows={items.map(([t, v]) => row([t, v], [bold(t), v]))} /><SendHealth kind="Medical note" title="Update medical notes" reload={reload} /><Updates d={d} kind="Medical note" /></>);
  }}</HealthPage>
);
const SCHEDULE: Record<string, string> = { BCG: "Birth", "Hepatitis B": "Birth, 6 and 14 weeks", Polio: "6, 10 and 14 weeks", MMR: "9 and 15 months", Typhoid: "2 years, booster every 3 years", "Tdap booster": "10 years" };
export const Vaccinations = () => (
  <HealthPage title="Vaccination Records" subtitle={(n) => `Vaccinations on record for ${n}. Upload the card from your doctor to update it.`}>{(d, reload) => (
    <><DataTable title="Vaccination records" sub={`${d.vaccines.length} vaccines`} name="vaccinations" search head={[{ h: "Vaccine" }, { h: "Usually given" }, { h: "Status" }]} empty="No vaccination has been recorded." rows={d.vaccines.map((v) => row([v.vaccine, SCHEDULE[v.vaccine] ?? "", v.status], [bold(v.vaccine), SCHEDULE[v.vaccine] ?? "—", <Status key="s" value={v.status} />]))} /><SendHealth kind="Vaccination card" title="Upload vaccination card" reload={reload} /><Updates d={d} kind="Vaccination card" /></>
  )}</HealthPage>
);

// ═════════════ library ═════════════
interface Issue { id: string; title: string; author: string; accession: string; renewals: number; issued_on: string; due_on: string; returned_on: string; status: string }
interface Library { member: { code: string; valid_until: string; status: string } | null; issues: Issue[]; reservations: { id: string; code: string; title: string; date: string; status: string }[]; fines: { id: string; code: string; reason: string; amount: number; fined_on: string; status: string; book: string; was_due: string }[]; rules: { per_day: number; days: number; renewals: number } }
const useLibrary = () => useGet<Library>(useChildPath("/parent/library"));
const out = (d: Library) => d.issues.filter((i) => !i.returned_on && i.status !== "Returned");
const bookState = (i: Issue) => (i.status === "Overdue" || i.status === "Lost" ? i.status : daysTo(i.due_on) <= 3 ? "Due soon" : "Issued");
function LibraryPage({ title, subtitle, children }: { title: string; subtitle: (name: string, d: Library | null) => string; children: (d: Library, reload: () => void) => React.ReactNode }) {
  const { child } = useParent();
  const r = useLibrary();
  return (<><Head title={title} subtitle={subtitle(child?.first_name ?? "your child", r.data)} /><div className="space-y-4"><ChildBar /><Loaded r={r}>{(d) => (!d.member ? <Empty>Your child is not a library member yet.</Empty> : children(d, r.reload))}</Loaded></div></>);
}
export function IssuedBooks() {
  const [view, setView] = useState<Issue | null>(null);
  return (
    <>
      <LibraryPage title="Issued Books" subtitle={(n) => `Library books ${n} has borrowed.`}>{(d) => <DataTable title="Issued books" sub={`${out(d).length} books`} name="issued-books" search head={[{ h: "Book" }, { h: "Author" }, { h: "Issued" }, { h: "Due" }, { h: "Status" }]} empty="No book is out."
        rows={out(d).map((i) => row([i.title, i.author, i.issued_on, i.due_on, bookState(i)], [bold(i.title), i.author, dmy(i.issued_on), dmy(i.due_on), <Status key="s" value={bookState(i)} />], <button type="button" className={pill} onClick={() => setView(i)}>View details</button>))} />}</LibraryPage>
      {view && <Modal open title={view.title} onClose={() => setView(null)}><Pairs rows={[["Author", view.author], ["Accession no.", view.accession || "—"], ["Issued", dmy(view.issued_on)], ["Due", dmy(view.due_on)], ["Status", <Status key="s" value={bookState(view)} />]]} /></Modal>}
    </>
  );
}
const fineRate = (d: Library | null) => (d?.rules?.per_day ? inr(d.rules.per_day) : "");
export function BookDueDates() {
  const { child } = useParent();
  const [done, setDone] = useState("");
  const act = useAction(() => undefined);
  return (
    <LibraryPage title="Due Dates" subtitle={(_, d) => `Return or renew books before the due date${fineRate(d) ? ` to avoid a fine of ${fineRate(d)} a day` : ""}.`}>{(d, reload) => { const list = [...out(d)].sort((a, b) => a.due_on.localeCompare(b.due_on)); return (
      <>
        <ErrorBanner message={act.error} />
        {done && <Note tone="green">{done}</Note>}
        <DataTable title="Due dates" sub={`${list.length} books`} name="book-due-dates" search head={[{ h: "Due" }, { h: "In" }, { h: "Book" }, { h: "Renewed" }]} empty="No book is out."
          rows={list.map((i) => {
            const n = daysTo(i.due_on); const left = n === 0 ? "Today" : n === 1 ? "Tomorrow" : n > 0 ? `${n} days` : `${-n} days late`;
            const again = i.renewals ? (i.renewals === 1 ? "Once" : `${i.renewals} times`) : "No";
            return row([i.due_on, n, i.title, again], [bold(dmy(i.due_on)), <span key="l" className={n < 0 ? "text-[#ac2c28]" : ""}>{left}</span>, i.title, again],
              n < 0 ? <span className="text-[12px] text-[#026f9b]">Return to the library</span>
                : i.renewals < (d.rules?.renewals ?? 0) ? <button type="button" className={pill} disabled={act.busy} onClick={() => { setDone(""); void act.run(async () => { const x = await schoolFetch<{ due: string }>(`/parent/library/issues/${i.id}/renew?child=${child?.id}`, json("POST", {})); setDone(`"${i.title}" renewed. It is now due ${dmy(x.due)}.`); reload(); }); }}>Renew {d.rules.days} days</button>
                : <span className="text-[12px] text-slate-500">No renewals left</span>);
          })} />
      </>
    ); }}</LibraryPage>
  );
}
export const FineDetails = () => (
  <LibraryPage title="Fine Details" subtitle={(n, d) => `Late return fines for ${n}.${fineRate(d) ? ` Fines are ${fineRate(d)} a day per book.` : ""}`}>{(d) => {
    const per = d.rules?.per_day ?? 0;
    // a late book still out has no fine record yet: it is worked out from the days so far
    const growing = out(d).filter((i) => daysTo(i.due_on) < 0).map((i) => ({ key: i.id, book: i.title, was_due: i.due_on, amount: -daysTo(i.due_on) * per, status: "Building up" }));
    const items = [...growing, ...d.fines.map((f) => ({ key: f.id, book: f.book || f.reason, was_due: f.was_due || f.fined_on, amount: f.amount, status: f.status }))];
    const total = (list: { amount: number }[]) => list.reduce((n, x) => n + x.amount, 0);
    return (
      <>
        <Note>A fine keeps growing until the book is returned, and is paid at the library desk.</Note>
        <Tiles items={[{ label: "Fine building up", value: inr(total(growing)), sub: `${growing.length} overdue ${growing.length === 1 ? "book" : "books"}` }, ...(items.some((x) => x.status === "Pending") ? [{ label: "To pay", value: inr(total(items.filter((x) => x.status === "Pending"))), tone: "amber" as const }] : []), { label: "Paid", value: inr(total(items.filter((x) => x.status === "Paid"))), tone: "green" }]} />
        <DataTable title="Fine details" sub={`${items.length} fines`} name="library-fines" search head={[{ h: "Book" }, { h: "Was due" }, { h: "Fine" }, { h: "Status" }]} empty="No fines."
          rows={items.map((x) => row([x.book, x.was_due, x.amount, x.status], [bold(x.book), x.was_due ? dmy(x.was_due) : "—", inr(x.amount), <Status key="s" value={x.status} />], ["Building up", "Pending"].includes(x.status) ? <span className="text-[12px] text-[#026f9b]">Pay at the library{x.status === "Building up" ? " when returning the book" : ""}</span> : undefined))} />
        {!!d.reservations.length && <DataTable title="Reservations" sub={`${d.reservations.length} books`} head={[{ h: "Number" }, { h: "Book" }, { h: "Reserved" }, { h: "Status" }]} rows={d.reservations.map((x) => row([x.code, x.title, x.date, x.status], [bold(x.code), x.title, dmy(x.date), <Status key="s" value={x.status} />]))} />}
      </>
    );
  }}</LibraryPage>
);
