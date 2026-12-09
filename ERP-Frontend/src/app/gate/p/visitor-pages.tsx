"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { schoolFetch } from "@/lib/school-api";
import { API_BASE, getAuthHeaders } from "@/lib/api";
import { Panel, useAction } from "@/components/admin/dash";
import { ErrorBanner, useLoad } from "@/components/admin/ui";
import { AadhaarInput } from "@/components/admin/aadhaar-input";
import { SearchSelect } from "@/components/ui/search-select";
import { Head } from "../../teacher/t/head";
import { Loading, day } from "../../teacher/t/dash-pages";
import { useGate } from "../context";
import { StepStrip } from "./strip";
import { Avatar, Done, Field, Status, Table, Tile, Tiles, dash, initials, input, name, pill, post, primary, printCard, solid } from "./ui";
import { useFlash } from "@/components/admin/toast";

export type VisitorTab = "check-in" | "in-campus" | "visitor-register" | "watch-list";
interface Expected { source: "visitor" | "appointment"; id: string; name: string; mobile: string; meeting: string; host_id: string; time: string; purpose: string; details: string; pass_code: string; status: string }
interface Desk { date: string; time: string; purposes: string[]; id_types: string[]; staff: { id: string; name: string; department: string }[]; next_badge: string; expected: Expected[] }
interface Visit { id: string; visit_date: string; name: string; mobile: string; company: string; purpose: string; details: string; meeting: string; in_time: string | null; out_time: string | null; status: string; party: number; vehicle_no: string; badge: string; has_photo: boolean; id_masked: string; overstaying?: boolean }

const BLANK = { name: "", mobile: "", purpose: "", details: "", host_id: "", id_type: "Aadhaar", id_last4: "", company: "", vehicle_no: "", party: "1" };

// ═════════════ the photo: shrunk in the browser to a small JPEG before it is sent ═════════════
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("The photo could not be read."))), "image/jpeg", 0.85));
}
async function sendPhoto(id: string, photo: Blob) {
  const headers = { ...((await getAuthHeaders()) as Record<string, string>), "Content-Type": "image/jpeg" };
  const res = await fetch(`${API_BASE}/gate/visitors/${id}/photo`, { method: "POST", headers, body: photo });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Could not upload the photo.");
}
const photoUrl = (id: string) => schoolFetch<{ url: string }>(`/gate/visitors/${id}/photo`).then((r) => r.url, () => undefined);

async function printBadge(school: string, v: Visit) {
  printCard(school, "Visitor badge", v.badge || "Visitor", [["Visitor", v.name], ["Company", v.company], ["Purpose", v.purpose], ["Meeting", v.meeting], ["ID", v.id_masked], ["People", String(v.party)], ["Date", day(v.visit_date)], ["In", v.in_time ?? ""]], v.has_photo ? await photoUrl(v.id) : undefined);
}

// ═════════════ check in ═════════════
function CheckIn() {
  const { school, refreshBadges } = useGate();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Desk>("/gate/visitors/desk"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  const [f, setF] = useState(BLANK); const [expected, setExpected] = useState<Expected | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null); const [preview, setPreview] = useState(""); const picker = useRef<HTMLInputElement>(null);
  const [warn, setWarn] = useState(false); const [other, setOther] = useState(false);
  const [done, setDone] = useFlash(""); const [photoError, setPhotoError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const set = (k: keyof typeof BLANK) => (e: { target: { value: string } }) => { setF((was) => ({ ...was, [k]: e.target.value })); if (k === "name" || k === "mobile") { setWarn(false); setOther(false); } };
  const clear = () => { setF(BLANK); setExpected(null); setPhoto(null); setPreview(""); setWarn(false); setOther(false); setPhotoError(""); };
  const take = async (file?: File) => {
    if (!file) return;
    setPhotoError("");
    try { const b = await shrink(file); setPhoto(b); setPreview(URL.createObjectURL(b)); } catch { setPhotoError("That picture could not be read. Take another."); }
  };
  const arrived = (e: Expected) => {
    setDone(""); setExpected(e);
    setF({ ...BLANK, name: e.name, mobile: e.mobile, purpose: x?.purposes.includes(e.purpose) ? e.purpose : "Other", details: e.details || (x?.purposes.includes(e.purpose) ? "" : e.purpose), host_id: e.host_id || x?.staff.find((s) => s.name === e.meeting)?.id || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const purpose = f.purpose || (x?.purposes.includes("Parent meeting") ? "Parent meeting" : x?.purposes[0] ?? "");
  const host = f.host_id || x?.staff[0]?.id || "";
  const save = async (e: FormEvent) => {
    e.preventDefault(); setDone(""); setPhotoError("");
    let made: { id: string; badge: string; meeting: string; in_time: string } | null = null;
    const ok = await act.run(async () => {
      try {
        made = await post("/gate/visitors/check-in", { ...f, purpose, host_id: host, party: Number(f.party), expected: expected ? { source: expected.source, id: expected.id } : undefined, not_listed_person: other || undefined });
      } catch (err) {
        if (err instanceof Error && /possible watch list match/i.test(err.message)) setWarn(true);
        throw err;
      }
    });
    const m = made as { id: string; badge: string; meeting: string; in_time: string } | null;
    if (!ok || !m) return;
    let url: string | undefined;
    if (photo) { try { await sendPhoto(m.id, photo); url = await photoUrl(m.id); } catch (err) { setPhotoError(`Checked in, but the photo was not saved: ${err instanceof Error ? err.message : "upload failed"}`); } }
    const idLine = `${f.id_type} ••${f.id_last4}`;
    printCard(school.name, "Visitor badge", m.badge, [["Visitor", f.name], ["Company", f.company], ["Purpose", purpose], ["Meeting", m.meeting], ["ID", idLine], ["People", f.party], ["Date", day(x?.date)], ["In", m.in_time]], url);
    const why = photoError; clear(); setPhotoError(why);
    setDone(`${f.name} checked in with badge ${m.badge}. ${m.meeting} has been told.`);
  };
  return (
    <div data-report>
      <Head title="Check In" subtitle="Register a visitor at the gate. The portal checks the watch list, gives a numbered badge and tells the person they're meeting." />
      <StepStrip active="register" />
      <Done text={done} />
      <ErrorBanner message={error || act.error || photoError} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <form onSubmit={save} data-noprint="">
            <Panel title="New visitor" sub={`${day(x.date)} · ${x.time}`} right={expected ? <button type="button" className={pill} onClick={clear}>Clear</button> : undefined}>
              <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-5">
                <Field label="Full name"><input className={input} required minLength={2} maxLength={80} value={f.name} onChange={set("name")} /></Field>
                <Field label="Mobile"><input className={input} required type="tel" placeholder="+91" maxLength={20} value={f.mobile} onChange={set("mobile")} /></Field>
                <Field label="Purpose"><select className={input} value={purpose} onChange={set("purpose")}>{x.purposes.map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label={purpose === "Other" ? "Reason for the visit *" : "Remarks on purpose"}><input className={input} required={purpose === "Other"} minLength={purpose === "Other" ? 2 : undefined} maxLength={200} placeholder="For example, collecting TC, delivery" value={f.details} onChange={set("details")} /></Field>
                <Field label="To meet"><SearchSelect className={input} aria-label="To meet" value={host} onChange={set("host_id")}>{x.staff.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.department}</option>)}</SearchSelect></Field>
                <Field label="ID shown"><select className={input} value={f.id_type} onChange={set("id_type")}>{x.id_types.map((p) => <option key={p}>{p}</option>)}</select></Field>
                <Field label={f.id_type === "Aadhaar" ? "Aadhaar number" : "Last 4 digits of ID"}>{f.id_type === "Aadhaar" ? <AadhaarInput required last4={f.id_last4} onLast4={(x) => setF((was) => ({ ...was, id_last4: x }))} /> : <input className={input} required maxLength={4} pattern="\d{4}|[A-Za-z0-9]{3}" title="Only the last 4 digits" placeholder="Only the last 4" autoComplete="off" value={f.id_last4} onChange={set("id_last4")} />}</Field>
                <Field label="Company / organisation"><input className={input} maxLength={80} placeholder="Optional" value={f.company} onChange={set("company")} /></Field>
                <Field label="Vehicle number"><input className={input} maxLength={20} placeholder="Optional" value={f.vehicle_no} onChange={set("vehicle_no")} /></Field>
                <Field label="People with them"><input className={input} required type="number" min={1} max={50} value={f.party} onChange={set("party")} /></Field>
                <div>
                  <span className="mb-1 block text-[12.5px] font-medium text-slate-900">Photo</span>
                  <span className="flex items-center gap-2">
                    {preview && <span role="img" aria-label="Visitor photo" className="h-12 w-12 rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${preview})` }} />}
                    <button type="button" className={pill} onClick={() => picker.current?.click()}>{preview ? "Retake" : "Take photo"}</button>
                  </span>
                  <input ref={picker} type="file" accept="image/jpeg,image/png" capture="user" className="hidden" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
                </div>
              </div>
              {warn && <label className="flex items-center gap-2 border-t border-slate-100 px-4 py-3 text-[13px] text-slate-900"><input type="checkbox" className="accent-[#0294CE]" checked={other} onChange={(e) => setOther(e.target.checked)} />I checked the ID: this is not the person on the watch list</label>}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
                <p className="text-[13px] text-slate-900">Badge <b className="text-[17px]">{x.next_badge || "none free"}</b></p>
                <button type="submit" className={primary} disabled={act.busy || !x.next_badge || (warn && !other)}>Check in and print badge</button>
              </div>
            </Panel>
          </form>
          <Table title="Expected today" noun="visitors" exportName="expected-visitors" empty="Nobody else is expected today." search={false} head={["Visitor", "To meet", "Time", "Purpose", "Pass code", "Status", ""]}
            rows={x.expected.map((e) => ({ key: e.id, find: e.name, out: [e.name, e.meeting, e.time, e.purpose, e.pass_code, e.status], cells: [name(e.name, e.mobile), dash(e.meeting), dash(e.time), name(e.purpose, e.details), dash(e.pass_code), <Status key="s" s={e.status} />, <button key="b" type="button" className={solid} onClick={() => arrived(e)}>Arrived</button>] }))} />
        </div>
      )}
    </div>
  );
}

// ═════════════ in campus ═════════════
interface Campus { items: Visit[]; in_campus: number; people: number; overstaying: number; today: number; since: string; badges_free: number; badges: number }
function InCampus({ find }: { find?: string }) {
  const { school, refreshBadges } = useGate();
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<Campus>("/gate/visitors/inside"), []);
  const act = useAction(() => { reload(); refreshBadges(); });
  return (
    <div data-report>
      <Head title="In Campus" subtitle="Visitors inside the school now. Check them out when they leave and collect the badge." />
      <StepStrip active="badge" />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Tiles>
            <Tile label="In campus" value={x.in_campus} sub={`${x.people} ${x.people === 1 ? "person" : "people"}`} />
            <Tile label="Overstaying" value={x.overstaying} sub="More than 2 hours" />
            <Tile label="Visitors today" value={x.today} sub={x.since ? `Checked in since ${x.since}` : "None yet"} />
            <Tile label="Badges free" value={x.badges_free} sub={`Of ${x.badges}`} />
          </Tiles>
          <Table title="In campus now" noun="visitors" exportName="visitors-in-campus" empty="No visitors inside." initialSearch={find} head={["Badge", "Visitor", "Purpose", "Meeting", "In at", "Status", ""]}
            rows={x.items.map((v) => { const state = v.overstaying ? "Overstaying" : "In campus"; return { key: v.id, find: `${v.badge} ${v.name} ${v.mobile} ${v.company} ${v.purpose} ${v.meeting}`, out: [v.badge, v.name, v.purpose, v.meeting, v.in_time, state], cells: [dash(v.badge),
              <span key="v" className="flex items-center gap-2.5"><Avatar text={initials(v.name)} />{name(v.name, [v.mobile, v.company].filter(Boolean).join(" · "))}</span>, name(v.purpose, v.details), dash(v.meeting), v.visit_date === new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) ? dash(v.in_time) : `${day(v.visit_date)} ${v.in_time ?? ""}`, <Status key="s" s={state} />,
              <span key="a" className="flex justify-end gap-1.5"><button type="button" className={pill} onClick={() => void printBadge(school.name, v)}>Badge</button><button type="button" className={solid} disabled={act.busy} onClick={() => void act.run(() => post(`/gate/visitors/${v.id}/check-out`))}>Check out</button></span>] }; })} />
        </div>
      )}
    </div>
  );
}

// ═════════════ register ═════════════
function Register({ find }: { find?: string }) {
  const { data: x, error, loading } = useLoad(() => schoolFetch<{ purposes: string[]; items: Visit[] }>("/gate/visitors/register"), []);
  return (
    <div data-report>
      <Head title="Visitor Register" subtitle="Every visit with time in and out. Search by name, mobile or organisation." />
      <StepStrip active="badge" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table title="Visitor register" noun="visits" exportName="visitor-register" empty="No visits yet." initialSearch={find} filter={{ all: "All purposes", options: x.purposes }} head={["Date", "Visitor", "Purpose", "Met", "In", "Out", "ID"]}
        rows={x.items.map((v) => ({ key: v.id, group: v.purpose, find: `${v.name} ${v.mobile} ${v.company}`, out: [day(v.visit_date), v.name, v.purpose, v.meeting, v.in_time, v.out_time ?? v.status, v.id_masked], cells: [day(v.visit_date), name(v.name, v.mobile), name(v.purpose, v.details), dash(v.meeting), dash(v.in_time), v.status === "Checked in" ? <Status key="s" s="In campus" /> : dash(v.out_time), dash(v.id_masked)] }))} />}
    </div>
  );
}

// ═════════════ watch list ═════════════
interface Watch { id: string; name: string; mobile: string; reason: string; status: string; added_on: string }
function WatchList() {
  const { data: x, error, loading, reload } = useLoad(() => schoolFetch<{ items: Watch[] }>("/gate/watch-list"), []);
  const act = useAction(reload);
  const blank = { name: "", mobile: "", reason: "" }; const [f, setF] = useState(blank); const [done, setDone] = useFlash("");
  const add = async (e: FormEvent) => { e.preventDefault(); setDone(""); if (await act.run(() => post("/gate/watch-list", f))) { setDone(`${f.name} is waiting for the Principal's approval.`); setF(blank); } };
  return (
    <div data-report>
      <Head title="Watch List" subtitle="People who must not be let in, or must not pick up students. The check-in desk warns you automatically." />
      <StepStrip active="register" />
      <Done text={done} />
      <ErrorBanner message={error || act.error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <Table title="Watch list" noun="people" exportName="watch-list" empty="Nobody is on the watch list." search={false} head={["Name", "Mobile", "Reason", "Added", "Status"]}
            rows={x.items.map((w) => ({ key: w.id, find: w.name, out: [w.name, w.mobile, w.reason, day(w.added_on), w.status], cells: [name(w.name), dash(w.mobile), w.reason, day(w.added_on), <Status key="s" s={w.status} />] }))} />
          <form onSubmit={add} data-noprint="">
            <Panel title="Add to watch list" sub="Principal's approval needed">
              <div className="space-y-3 px-4 py-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Field label="Name"><input className={input} required minLength={2} maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
                  <Field label="Mobile"><input className={input} type="tel" maxLength={20} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></Field>
                </div>
                <Field label="Reason"><input className={input} required minLength={3} maxLength={200} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
              </div>
              <div className="flex justify-end border-t border-slate-100 px-4 py-3"><button type="submit" className={primary} disabled={act.busy}>Add</button></div>
            </Panel>
          </form>
        </div>
      )}
    </div>
  );
}

export function VisitorPage({ tab }: { tab: VisitorTab }) {
  const find = useSearchParams().get("q") ?? undefined;
  if (tab === "check-in") return <CheckIn />;
  if (tab === "in-campus") return <InCampus key={find} find={find} />;
  if (tab === "visitor-register") return <Register key={find} find={find} />;
  return <WatchList />;
}
