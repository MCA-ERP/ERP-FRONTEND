"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { Panel } from "@/components/admin/dash";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head } from "../../teacher/t/head";
import { Empty, Loading } from "../../teacher/t/dash-pages";
import { AllocateDialog, type Ask } from "./allocate";
import { ResidentDialog } from "./resident";
import { Buttons, Done, Field, Info, Status, StepStrip, Table, Tile, Tiles, card, dash, input, inr, note, num, pill, post, primary, redLine, solid, useDesk, useFind } from "./ui";

interface Person { name: string; phone: string }
interface HostelCard { id: string; name: string; gender: string; rooms: number; floors: number; beds: number; blocked: number; occupied: number; usable: number; free: number; pct: number; warden: Person; night_warden: Person; facilities: string }
interface Cards { items: HostelCard[]; types: { name: string; beds: number | null; ac: boolean; for_classes: string; fee_per_year: number | null; rooms: number }[]; mess: { name: string; per_month: number | null }[] }
const person = (p: Person) => (p.name ? <><b className="font-semibold text-slate-900">{p.name}</b>{p.phone ? ` · ${p.phone}` : ""}</> : "Not assigned");

// ═════════════ hostels ═════════════
export function Hostels({ go }: { go: (tab: string, extra?: Record<string, string>) => void }) {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Cards>("/hostel/hostels"), []);
  const [ask, setAsk] = useState<Ask | null>(null); const [done, setDone] = useState("");
  return (
    <div data-report>
      <Head title="Hostels" subtitle="The hostels with wardens, capacity and how full they are." />
      <StepStrip active="hostels" />
      <ErrorBanner message={error} />
      {done && <Done text={done} />}
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          {!x.items.length && <div className={card}><Empty text="No hostels yet. The School Admin adds them under Hostel Setup." /></div>}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {x.items.map((h) => (
              <Panel key={h.id} title={h.name} sub={h.gender ? `${h.gender} hostel` : "Boys or girls not set"}>
                <div className="space-y-3 p-4">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <Tile label="Rooms" value={num(h.rooms)} sub={`${h.floors} floor${h.floors === 1 ? "" : "s"}`} />
                    <Tile label="Beds" value={num(h.beds)} sub={h.blocked ? `${h.blocked} blocked` : "All usable"} />
                    <Tile label="Occupied" value={num(h.occupied)} sub={`${h.pct}% full`} />
                    <Tile label="Free beds" value={num(h.free)} sub="Ready to allocate" />
                  </div>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-[#e3eef6]" aria-hidden="true"><span className="block h-full rounded-full bg-[#0294CE]" style={{ width: `${Math.min(100, h.pct)}%` }} /></span>
                  <dl><Info k="Warden" v={person(h.warden)} /><Info k="Night warden" v={person(h.night_warden)} /><Info k="Facilities" v={dash(h.facilities)} /></dl>
                  <Buttons><button type="button" className={pill} onClick={() => go("floor-plan", { hostel: h.id })}>Floor plan</button><button type="button" className={solid} disabled={!h.free} onClick={() => { setDone(""); setAsk({ hostel_id: h.id }); }}>Allocate a bed</button></Buttons>
                </div>
              </Panel>
            ))}
          </div>
          <Table title="Room types and fees" noun="types" exportName="hostel-room-types" search={false} empty="No room types yet. They appear when a hostel is added." head={["Room type", "Beds", "AC", "For", "Hostel fee a year", "Rooms"]}
            rows={x.types.map((t) => ({ key: t.name, find: t.name, out: [t.name, t.beds, t.ac ? "Yes" : "No", t.for_classes, t.fee_per_year, t.rooms], cells: [<b key="n" className="font-semibold text-slate-900">{t.name}</b>, dash(t.beds), t.ac ? "Yes" : "No", dash(t.for_classes), inr(t.fee_per_year), t.rooms] }))} />
          {x.mess.length > 0 && <p className={note}>Mess is charged separately each month: {x.mess.map((m) => `${m.name} ${m.per_month === null ? "(not set)" : inr(m.per_month)}`).join(", ")}.</p>}
        </div>
      )}
      <AllocateDialog ask={ask} onClose={() => setAsk(null)} onDone={setDone} reload={reload} />
    </div>
  );
}

// ═════════════ floor plan ═════════════
interface BedBox { id: string; label: string; state: "Vacant" | "Occupied" | "Blocked"; student_id: string; student: string; class_label: string }
interface RoomBox { id: string; code: string; type: string; blocked: boolean; beds: BedBox[] }
interface Plan { hostels: { id: string; name: string; gender: string; floors: { id: string; sort: number; building: string; free: number; rooms: RoomBox[] }[] }[] }
const SQUARE = { Vacant: "border border-[#7cc6e8] bg-[#dff1fa]", Occupied: "bg-[#0294CE]", Blocked: "bg-slate-300" } as const;

/** One room: who is in each bed, give out a free one, and block the room for repairs or open it again. */
function RoomDialog({ room, onClose, reload, onDone }: { room: (RoomBox & { hostel: string }) | null; onClose: () => void; reload: () => void; onDone: (text: string) => void }) {
  const act = useDesk(reload);
  const [ask, setAsk] = useState<Ask | null>(null); const [resident, setResident] = useState("");
  const used = room?.beds.filter((b) => b.state === "Occupied").length ?? 0;
  const block = () => void act.say(async () => { await schoolFetch(`/hostel/rooms/${room!.id}`, json("PATCH", { maintenance: !room!.blocked })); return ""; }).then((ok) => { if (ok) { onDone(room!.blocked ? `${room!.code} is open again.` : `${room!.code} is blocked for repairs. Its beds can't be allocated.`); onClose(); } });
  return (
    <>
      <Modal open={!!room && !ask && !resident} title={room ? `Room ${room.code}` : ""} onClose={onClose}>
        {room && <div className="space-y-3">
          <ErrorBanner message={act.error} />
          <dl><Info k="Hostel" v={room.hostel} /><Info k="Type" v={room.type} /><Info k="Beds" v={`${used} / ${room.beds.length} used`} /></dl>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{room.beds.map((b) => (
            <li key={b.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
              <span className="w-24 font-mono text-[12px]">{b.label}</span>
              <span className="min-w-0 flex-1 truncate">{b.student ? `${b.student} · ${b.class_label}` : "—"}</span>
              <Status s={b.state} />
              {b.state === "Occupied" && <button type="button" className={pill} onClick={() => setResident(b.student_id)}>Resident</button>}
              {b.state === "Vacant" && <button type="button" className={solid} onClick={() => setAsk({ bed_id: b.id })}>Allocate</button>}
            </li>
          ))}</ul>
          <Buttons>{room.blocked ? <button type="button" className={solid} disabled={act.busy} onClick={block}>Back in use</button> : <button type="button" className={redLine} disabled={act.busy || used > 0} title={used ? "Move the students out of this room first" : undefined} onClick={block}>Block for repairs</button>}</Buttons>
        </div>}
      </Modal>
      <AllocateDialog ask={ask} onClose={() => setAsk(null)} onDone={(t) => { onDone(t); onClose(); }} reload={reload} />
      <ResidentDialog id={resident} onClose={() => { setResident(""); onClose(); }} reload={reload} onDone={onDone} />
    </>
  );
}

export function FloorPlan() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Plan>("/hostel/floor-plan"), []);
  const [pick, setPick] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("hostel") ?? ""));
  const [open, setOpen] = useState(""); const [done, setDone] = useState("");
  const h = x?.hostels.find((y) => y.id === pick) ?? x?.hostels[0];
  const room = h?.floors.flatMap((f) => f.rooms).find((r) => r.id === open);
  return (
    <div>
      <Head title="Floor Plan" subtitle="Every room and bed at a glance. Click a room to see who is in it or allocate a free bed." />
      <StepStrip active="hostels" />
      <ErrorBanner message={error} />
      {done && <Done text={done} />}
      <Loading on={loading && !x} />
      {x && (h ? (
        <div className="space-y-4">
          <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-3 py-2.5`}>
            <label className="flex items-center gap-2 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] px-3 py-1.5 text-[13px] text-slate-600">Hostel
              <select className="bg-transparent font-semibold text-slate-900 outline-none" value={h.id} onChange={(e) => setPick(e.target.value)}>{x.hostels.map((y) => <option key={y.id} value={y.id}>{y.name}{y.gender ? ` · ${y.gender}` : ""}</option>)}</select>
            </label>
            <span className="flex gap-4 text-[12px] text-slate-600">{(["Vacant", "Occupied", "Blocked"] as const).map((s) => <span key={s} className="flex items-center gap-2"><span className={`h-2.5 w-3.5 rounded-sm ${SQUARE[s]}`} aria-hidden="true" />{s}</span>)}</span>
          </div>
          {h.floors.map((f) => (
            <Panel key={f.id} title={`Floor ${f.sort}`} sub={`${f.building ? `${f.building} · ` : ""}${f.rooms.length} room${f.rooms.length === 1 ? "" : "s"} · ${f.free} bed${f.free === 1 ? "" : "s"} free`}>
              <div className="flex flex-wrap gap-2 p-4">
                {f.rooms.map((r) => (
                  <button key={r.id} type="button" onClick={() => { setDone(""); setOpen(r.id); }} aria-label={`Room ${r.code}, ${r.beds.filter((b) => b.state === "Vacant").length} beds free${r.blocked ? ", blocked" : ""}`} className={`w-[100px] rounded-xl border border-slate-200 px-2.5 py-2 text-left hover:border-[#41afda] ${r.blocked ? "bg-slate-50 text-slate-400" : "bg-white"}`}>
                    <span className="block font-mono text-[12px] font-bold">{r.code}</span>
                    <span className={`block truncate text-[11.5px] ${r.blocked ? "text-slate-400" : "text-[#026f9b]"}`}>{r.type}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1">{r.beds.map((b) => <span key={b.id} className={`h-2 w-3 rounded-sm ${SQUARE[b.state]}`} title={`${b.label} · ${b.student || b.state}`} />)}</span>
                  </button>
                ))}
              </div>
            </Panel>
          ))}
          {!h.floors.length && <div className={card}><Empty text="This hostel has no rooms yet. Add them under Add Rooms." /></div>}
        </div>
      ) : <div className={card}><Empty text="No hostels yet. The School Admin adds them under Hostel Setup." /></div>)}
      <RoomDialog room={room && h ? { ...room, hostel: h.name } : null} onClose={() => setOpen("")} reload={reload} onDone={setDone} />
    </div>
  );
}

// ═════════════ add rooms ═════════════
export function AddRooms() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Cards>("/hostel/hostels"), []);
  const act = useDesk(reload);
  const [f, setF] = useState({ hostel_id: "", floor: "", room_type: "", count: "" });
  const save = (e: FormEvent) => {
    e.preventDefault();
    void act.say(async () => {
      const r = await post<{ codes: string[] }>("/hostel/rooms", { hostel_id: f.hostel_id || x!.items[0].id, floor: Number(f.floor), room_type: f.room_type || x!.types[0].name, count: Number(f.count) });
      return `Added ${r.codes.length} room${r.codes.length === 1 ? "" : "s"}: ${r.codes.join(", ")}.`;
    }).then((ok) => ok && setF({ ...f, floor: "", count: "" }));
  };
  return (
    <div>
      <Head title="Add Rooms" subtitle="Add rooms to a hostel, for example after a new floor or wing is ready." />
      <StepStrip active="hostels" />
      <ErrorBanner message={error || act.error} />
      {act.done && <Done text={act.done} />}
      <Loading on={loading && !x} />
      {x && (x.items.length && x.types.length ? (
        <Panel title="Add rooms">
          <form onSubmit={save} className="p-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Hostel"><select className={input} value={f.hostel_id || x.items[0].id} onChange={(e) => setF({ ...f, hostel_id: e.target.value })}>{x.items.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></Field>
              <Field label="Floor"><input className={input} type="number" min={1} max={10} required value={f.floor} onChange={(e) => setF({ ...f, floor: e.target.value })} /></Field>
              <Field label="Room type"><select className={input} value={f.room_type || x.types[0].name} onChange={(e) => setF({ ...f, room_type: e.target.value })}>{x.types.map((t) => <option key={t.name}>{t.name}</option>)}</select></Field>
              <Field label="How many rooms"><input className={input} type="number" min={1} max={30} required value={f.count} onChange={(e) => setF({ ...f, count: e.target.value })} /></Field>
            </div>
            <Buttons><button type="submit" className={primary} disabled={act.busy}>Add rooms</button></Buttons>
          </form>
        </Panel>
      ) : <div className={card}><Empty text="The School Admin adds the first hostel and its room types under Hostel Setup." /></div>)}
    </div>
  );
}

// ═════════════ rooms ═════════════
interface RoomRow extends RoomBox { hostel: string; floor: number; used: number; total: number; residents: string; status: string }
export function Rooms() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: RoomRow[] }>("/hostel/rooms"), []);
  const [open, setOpen] = useState(""); const [done, setDone] = useState(""); const find = useFind();
  const items = x?.items ?? [];
  return (
    <div data-report>
      <Head title="Rooms" subtitle="All rooms with type, beds and status. Block a room for repairs and its beds can't be allocated." />
      <StepStrip active="rooms" />
      <ErrorBanner message={error} />
      {done && <Done text={done} />}
      <Loading on={loading && !x} />
      {x && <Table key={find} title="Rooms" noun="rooms" exportName="hostel-rooms" initialSearch={find} empty="No rooms yet." head={["Room", "Hostel", "Floor", "Type", "Beds", "Residents", "Status", ""]}
        filters={[{ all: "Both hostels", options: [...new Set(items.map((r) => r.hostel))] }, { all: "All", options: [...new Set(items.map((r) => r.status))] }]}
        rows={items.map((r) => ({ key: r.id, find: `${r.code} ${r.hostel} ${r.type} ${r.residents} ${r.status}`, tags: [r.hostel, r.status], out: [r.code, r.hostel, r.floor, r.type, `${r.used} / ${r.total} used`, r.residents, r.status], cells: [r.code, r.hostel, r.floor, r.type, `${r.used} / ${r.total} used`, dash(r.residents), <Status key="s" s={r.status} />, <button key="o" type="button" className={pill} onClick={() => { setDone(""); setOpen(r.id); }}>Open</button>] }))} />}
      <RoomDialog room={items.find((r) => r.id === open) ?? null} onClose={() => setOpen("")} reload={reload} onDone={setDone} />
    </div>
  );
}

// ═════════════ beds ═════════════
interface BedRow { id: string; label: string; hostel: string; type: string; cot: string; locker: string; student_id: string; student: string; class_name: string; status: string }
export function Beds() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ counts: { beds: number; occupied: number; vacant: number; blocked: number }; items: BedRow[] }>("/hostel/beds"), []);
  const [ask, setAsk] = useState<Ask | null>(null); const [resident, setResident] = useState(""); const [done, setDone] = useState(""); const find = useFind();
  const items = x?.items ?? [];
  const cot = (b: BedRow) => [b.cot, b.locker].filter(Boolean).join(" · ");
  return (
    <div data-report>
      <Head title="Beds" subtitle="Every bed with its cot and locker number and who sleeps there." />
      <StepStrip active="beds" />
      <ErrorBanner message={error} />
      {done && <Done text={done} />}
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="Beds" value={num(x.counts.beds)} sub="All hostels" />
            <Tile label="Occupied" value={num(x.counts.occupied)} />
            <Tile label="Vacant" value={num(x.counts.vacant)} sub="Ready to allocate" />
            <Tile tone="red" label="Blocked" value={num(x.counts.blocked)} sub="Room under maintenance" />
          </Tiles>
          <Table key={find} title="Beds" noun="beds" exportName="hostel-beds" initialSearch={find} empty="No beds yet." head={["Bed", "Hostel", "Room type", "Cot · Locker", "Resident", "Status", ""]}
            filters={[{ all: "Both hostels", options: [...new Set(items.map((b) => b.hostel))] }, { all: "All", options: ["Occupied", "Vacant", "Blocked"] }]}
            rows={items.map((b) => ({ key: b.id, find: `${b.label} ${b.hostel} ${b.type} ${cot(b)} ${b.student} ${b.status}`, tags: [b.hostel, b.status], out: [b.label, b.hostel, b.type, cot(b), b.student ? `${b.student} · ${b.class_name}` : "", b.status],
              cells: [b.label, b.hostel, b.type, dash(cot(b)), b.student ? <span key="r"><b className="font-semibold text-slate-900">{b.student}</b> <span className="text-slate-500">{b.class_name}</span></span> : "—", <Status key="s" s={b.status} />,
                b.status === "Occupied" ? <button key="a" type="button" className={pill} onClick={() => { setDone(""); setResident(b.student_id); }}>Resident</button> : b.status === "Vacant" ? <button key="a" type="button" className={solid} onClick={() => { setDone(""); setAsk({ bed_id: b.id }); }}>Allocate</button> : null] }))} />
        </div>
      )}
      <AllocateDialog ask={ask} onClose={() => setAsk(null)} onDone={setDone} reload={reload} />
      <ResidentDialog id={resident} onClose={() => setResident("")} reload={reload} onDone={setDone} />
    </div>
  );
}
