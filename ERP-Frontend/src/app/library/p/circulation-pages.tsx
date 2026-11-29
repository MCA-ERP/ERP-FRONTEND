"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { json } from "@/lib/admin-api";
import { schoolFetch } from "@/lib/school-api";
import { ErrorBanner, Modal, useLoad } from "@/components/admin/ui";
import { Head, redBtn } from "../../teacher/t/head";
import { Loading } from "../../teacher/t/dash-pages";
import { Row } from "../../school/s/dash-pages";
import { printHtml } from "../../school/s/fo-pages";
import { Barcode, svgText } from "../../school/s/library-pages2";
import { useLibrary } from "../context";
import { goTo } from "./menu-config";
import { Buttons, DeskCard, L, ReturnCard, ScanBox, Tries, findCopy, useDesk, useExamples, type Found } from "./desk";
import { Done, Status, StepStrip, Table, card, day, initials, inr, name, note, pill, post, solid, useFind } from "./ui";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ═════════════ members and their cards ═════════════
interface Member { id: string; code: string; name: string; type: string; group: string; allowed: number; out: number; overdue: number; fines_due: number; days: number; valid_until: string; status: string }
interface Members { rules: { students: string; staff: number; days_student: number; days_staff: number }; items: Member[] }
const useMembers = (kind: string) => useLoad(() => schoolFetch<Members>(`${L}/members/${kind}`), [kind]);
const useKind = () => { const [kind, setKind] = useState<"Student" | "Staff">(useSearchParams().get("kind") === "Staff" ? "Staff" : "Student"); return [kind, setKind] as const; };
/** "2026–27", from the day the card runs out (31 March). */
const cardYear = (until: string) => { const y = Number(until.slice(0, 4)); return `${y - 1}–${String(y).slice(2)}`; };

function Card({ m, school }: { m: Member; school: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-start justify-between gap-2 bg-[#026f9b] px-3 py-2 text-white"><b className="text-[12.5px] leading-tight">{school}</b><span className="shrink-0 text-right text-[11px] leading-tight">Library card · {cardYear(m.valid_until)}</span></div>
      <div className="flex gap-3 px-3 py-2">
        <span aria-hidden="true" className="grid h-12 w-11 shrink-0 place-items-center rounded-lg bg-[#dceff9] text-[13px] font-bold text-[#026f9b]">{initials(m.name)}</span>
        <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11.5px]">
          <dt className="text-slate-500">Name</dt><dd className="text-right font-semibold text-slate-900">{m.name}</dd>
          <dt className="text-slate-500">{m.type === "Staff" ? "Role" : "Class"}</dt><dd className="text-right text-slate-900">{m.group || "—"}</dd>
          <dt className="text-slate-500">Borrow</dt><dd className="text-right text-slate-900">{m.allowed} book{m.allowed === 1 ? "" : "s"} · {m.days} days</dd>
        </dl>
      </div>
      <div className="px-3 pb-2 text-center"><Barcode text={m.code} /><p className="mt-0.5 text-[11.5px] text-slate-900">{m.code}</p></div>
    </div>
  );
}
function printCards(list: Member[], school: string) {
  const one = (m: Member) => `<div class="c"><div class="h"><b>${esc(school)}</b><span>Library card · ${cardYear(m.valid_until)}</span></div><table><tr><td>Name</td><td><b>${esc(m.name)}</b></td></tr><tr><td>${m.type === "Staff" ? "Role" : "Class"}</td><td>${esc(m.group || "—")}</td></tr><tr><td>Borrow</td><td>${m.allowed} books · ${m.days} days</td></tr></table>${svgText(m.code)}<p>${esc(m.code)}</p></div>`;
  printHtml(`<!doctype html><html><head><meta charset="utf-8"><title>Library cards</title><style>*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:11px Arial;margin:10mm}.g{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.c{border:1px solid #bbb;border-radius:8px;overflow:hidden;break-inside:avoid;text-align:center}.h{background:#026f9b;color:#fff;display:flex;justify-content:space-between;padding:6px 10px;text-align:left}table{width:100%;padding:6px 10px;text-align:left}td:last-child{text-align:right}svg{padding:0 10px;box-sizing:border-box}p{margin:2px 0 8px}</style></head><body><div class="g">${list.map(one).join("")}</div></body></html>`);
}

interface Detail extends Member { blocked_reason: string; loans: { id: string; acc_no: string; book: string; issued_on: string; due_on: string; status: string }[]; fines: { id: string; code: string; reason: string; book: string; amount: number }[] }
function MemberDialog({ id, desk, close }: { id: string; desk: ReturnType<typeof useDesk>; close: () => void }) {
  const router = useRouter();
  const { data: m, error, loading, reload } = useLoad(() => schoolFetch<Detail>(`${L}/member/${id}`), [id]);
  if (loading && !m) return <Loading on />;
  if (!m) return <ErrorBanner message={error || "Not found."} />;
  const toggle = () => void desk.say(async () => { const status = m.status === "Active" ? "Blocked" : "Active"; await schoolFetch(`${L}/members/${m.id}`, json("PATCH", { status })); return `${m.name} is now ${status.toLowerCase()}.`; }).then((ok) => ok && reload());
  return (
    <div className="space-y-3">
      <ErrorBanner message={desk.error} />
      <dl><Row k="Card" v={m.code} /><Row k={m.type === "Staff" ? "Role" : "Class"} v={m.group || "—"} /><Row k="Books out" v={`${m.out} of ${m.allowed}`} /><Row k="Valid until" v={day(m.valid_until)} /><Row k="Status" v={m.status} /></dl>
      {m.loans.length > 0 && <ul className="divide-y divide-slate-100 border-t border-slate-100">{m.loans.map((l) => <li key={l.id} className="flex items-center gap-3 py-2 text-[13px]"><span className="flex-1">{name(l.book, `Acc. ${l.acc_no} · due ${day(l.due_on)}`)}</span><Status s={l.status} /></li>)}</ul>}
      {m.fines.length > 0 && <ul className="divide-y divide-slate-100 border-t border-slate-100">{m.fines.map((f) => <li key={f.id} className="flex items-center gap-3 py-2 text-[13px]"><span className="flex-1">{name(`${f.code} · ${f.reason}`, f.book)}</span><b>{inr(f.amount)}</b></li>)}</ul>}
      <Buttons><button type="button" className={pill} onClick={close}>Close</button><button type="button" className={pill} disabled={desk.busy} onClick={toggle}>{m.status === "Active" ? "Block" : "Unblock"}</button><button type="button" className={solid} onClick={() => router.push(`${goTo("issue", "desk")}&q=${encodeURIComponent(m.code)}`)}>Issue books</button></Buttons>
    </div>
  );
}

export function MembersPage() {
  const find = useFind(); const { school } = useLibrary();
  const [kind, setKind] = useKind();
  const { data: x, error, loading, reload } = useMembers(kind);
  const desk = useDesk(reload);
  const [open, setOpen] = useState<Member | null>(null); const [showing, setShowing] = useState<Member | null>(null);
  const r = x?.rules;
  return (
    <div data-report>
      <Head title="Members" subtitle={r ? `Every student and staff member is a library member with a card. Students borrow ${r.students} books for ${r.days_student} days; staff ${r.staff} for ${r.days_staff} days.` : "Every student and staff member is a library member with a card."} />
      <StepStrip active="members" />
      <div data-noprint="" className={`${card} mb-4 p-4`}><label className="inline-flex items-center gap-3 rounded-full border border-[#c0e4f3] bg-[#f3f9fd] py-1 pl-4 pr-2 text-[13px] text-[#026f9b]">Members<select aria-label="Members" className="bg-transparent py-1 font-medium text-slate-900 outline-none" value={kind} onChange={(e) => setKind(e.target.value === "Staff" ? "Staff" : "Student")}><option>Student</option><option>Staff</option></select></label></div>
      <Done text={desk.done} />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && <Table key={`${kind}${find}`} initialSearch={find} title={`${kind} members`} noun="members" exportName={`library-${kind.toLowerCase()}-members`} empty="No members yet." head={["Member", "Books out", "Overdue", "Fines due", "Status", ""]}
        rows={x.items.map((m) => ({ key: m.id, find: `${m.name} ${m.group} ${m.code} ${m.status}`, out: [`${m.name} · ${m.code}`, `${m.out} / ${m.allowed}`, m.overdue, m.fines_due || "—", m.status], cells: [name(m.name, [m.group, m.code].filter(Boolean).join(" · ")), `${m.out} / ${m.allowed}`, m.overdue ? <b key="o">{m.overdue}</b> : 0, m.fines_due ? inr(m.fines_due) : "—", <Status key="s" s={m.status} />, <span key="a" className="flex gap-1.5"><button type="button" className={pill} onClick={() => setOpen(m)}>Open</button><button type="button" className={pill} onClick={() => setShowing(m)}>Card</button></span>] }))} />}
      <Modal open={!!open} title={open?.name ?? ""} onClose={() => setOpen(null)}>{open && <MemberDialog id={open.id} desk={desk} close={() => setOpen(null)} />}</Modal>
      <Modal open={!!showing} title={showing ? `Library card · ${showing.name}` : ""} onClose={() => setShowing(null)}>{showing && <div className="space-y-3"><Card m={showing} school={school.name} /><Buttons><button type="button" className={pill} onClick={() => setShowing(null)}>Close</button><button type="button" className={solid} onClick={() => printCards([showing], school.name)}>Print card</button></Buttons></div>}</Modal>
    </div>
  );
}

const SHOWN = 8;
export function LibraryCards() {
  const { school } = useLibrary();
  const [kind] = useKind();
  const { data: x, error, loading } = useMembers(kind);
  const list = (x?.items ?? []).slice(0, SHOWN);
  return (
    <div>
      <Head title="Library Cards" subtitle="Library cards carry a barcode of the card number. Scan it at the desk instead of typing the name." />
      <StepStrip active="members" />
      <ErrorBanner message={error} />
      <Loading on={loading && !x} />
      {x && (
        <div className="space-y-4">
          <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-3 py-3`}><span className="text-[12px] text-slate-500">{list.length ? `Showing the first ${list.length} ${kind.toLowerCase()} cards` : "No members yet."}</span><button type="button" className={solid} disabled={!list.length} onClick={() => printCards(list, school.name)}>Print these cards</button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{list.map((m) => <Card key={m.id} m={m} school={school.name} />)}</div>
        </div>
      )}
    </div>
  );
}

// ═════════════ issue desk ═════════════
export function IssueDesk() {
  const find = useFind();
  const examples = useExamples();
  const [q, setQ] = useState(find); const [book, setBook] = useState("");
  const [member, setMember] = useState<Detail | null>(null); const [matches, setMatches] = useState<{ id: string; name: string; group: string; code: string }[]>([]);
  const desk = useDesk(() => undefined);
  const load = async (id: string) => setMember(await schoolFetch<Detail>(`${L}/member/${id}`));
  const search = (text: string) => void desk.say(async () => {
    const r = await schoolFetch<{ member: Detail | null; matches: typeof matches }>(`${L}/find-member?q=${encodeURIComponent(text.trim())}`);
    setMember(r.member); setMatches(r.matches);
    if (!r.member && !r.matches.length) throw new Error("No member matches that card or name.");
    return "";
  });
  const pick = (id: string) => void desk.say(async () => { setMatches([]); await load(id); return ""; });
  const issue = () => void desk.say(async () => { const r = await post<{ due: string }>(`${L}/issues`, { acc_no: book, member_id: member!.id }); setBook(""); await load(member!.id); return `Issued. Due back ${day(r.due)}.`; });
  const due = member ? new Date(Date.parse(`${examples.data?.date ?? new Date().toISOString().slice(0, 10)}T00:00:00Z`) + member.days * 86400000).toISOString().slice(0, 10) : "";
  return (
    <div>
      <Head title="Issue Desk" subtitle="Scan the member's card, then scan each book. The due date is set by the member's loan period." />
      <StepStrip active="issue" />
      <Done text={desk.done} />
      <ErrorBanner message={examples.error || desk.error} />
      <DeskCard title="Issue desk" sub={examples.data ? day(examples.data.date) : undefined}>
        <p className="text-[12.5px] font-semibold text-slate-900">1 · Member</p>
        {!member ? (
          <>
            <ScanBox label="Member card or name" placeholder="Scan card or type name, e.g. LC-20260140" value={q} onChange={setQ} onFind={() => search(q)} busy={desk.busy} />
            <Tries items={(examples.data?.members ?? []).map((m) => ({ key: m.id, label: m.name }))} pick={pick} />
            {matches.length > 0 && <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{matches.map((m) => <li key={m.id}><button type="button" className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] hover:bg-slate-50" onClick={() => pick(m.id)}>{name(m.name, `${m.group} · ${m.code}`)}<span className="text-[#026f9b]">Choose</span></button></li>)}</ul>}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
              <span className="flex-1 text-[13px]">{name(member.name, `${[member.group, member.code].filter(Boolean).join(" · ")} · ${member.out} of ${member.allowed} books${member.fines_due ? ` · ${inr(member.fines_due)} unpaid` : ""}`)}</span>
              <Status s={member.status} />
              <button type="button" className={pill} onClick={() => { setMember(null); setQ(""); setBook(""); }}>Change member</button>
            </div>
            {member.blocked_reason ? <p className="rounded-xl border border-[#f1d9a6] bg-[#fff8e6] px-3.5 py-2.5 text-[12.5px] text-slate-800">{member.blocked_reason}</p> : (
              <>
                <p className="text-[12.5px] font-semibold text-slate-900">2 · Books</p>
                <ScanBox label="Book barcode or accession number" placeholder="Scan barcode or type accession no." value={book} onChange={setBook} onFind={issue} busy={desk.busy} button="Issue" solidButton />
                <p className="text-[11.5px] text-slate-500">Due back {day(due)} · {member.days} days</p>
              </>
            )}
            {member.loans.length > 0 && <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{member.loans.map((l) => <li key={l.id} className="flex items-center gap-3 px-3 py-2 text-[13px]"><span className="flex-1">{name(l.book, `Acc. ${l.acc_no} · due ${day(l.due_on)}`)}</span><Status s={l.status} /></li>)}</ul>}
          </>
        )}
      </DeskCard>
    </div>
  );
}

// ═════════════ on loan ═════════════
interface Loan { id: string; acc_no: string; book: string; member: string; group: string; code: string; kind: string; issued_on: string; due_on: string; returned_on: string | null; status: string; condition: string; days_late: number }
const who = (l: { member: string; group: string; code: string }) => name(l.member, [l.group, l.code].filter(Boolean).join(" · "));
export function OnLoan() {
  const find = useFind();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Loan[] }>(`${L}/loans`), []);
  const desk = useDesk(reload);
  const [found, setFound] = useState<Found | null>(null);
  const open = (l: Loan) => void desk.say(async () => { setFound(await findCopy(l.acc_no)); return ""; });
  const renew = (l: Loan) => void desk.say(async () => { const r = await post<{ due: string }>(`${L}/issues/${l.id}/renew`); return `${l.book} renewed. New due date ${day(r.due)}.`; });
  return (
    <div data-report>
      <Head title="On Loan" subtitle="Every book out of the library right now, soonest due first." />
      <StepStrip active="issue" />
      <Done text={desk.done} />
      <ErrorBanner message={error || (found ? "" : desk.error)} />
      <Loading on={loading && !data} />
      {data && <Table initialSearch={find} title="On loan" noun="books" exportName="library-on-loan" empty="No books are out." head={["Acc. no.", "Book", "Member", "Issued", "Due", "Status", ""]} filter={{ all: "All", options: ["Overdue", "Due soon", "On loan"] }}
        rows={data.items.map((l) => ({ key: l.id, group: l.status, find: `${l.acc_no} ${l.book} ${l.member} ${l.group} ${l.code} ${l.status}`, out: [l.acc_no, l.book, l.member, day(l.issued_on), day(l.due_on), l.status], cells: [l.acc_no, l.book, who(l), day(l.issued_on), day(l.due_on), <Status key="s" s={l.status} />, <span key="a" className="flex gap-1.5"><button type="button" className={pill} disabled={desk.busy} onClick={() => open(l)}>Return</button>{l.status !== "Overdue" && <button type="button" className={pill} disabled={desk.busy} onClick={() => renew(l)}>Renew</button>}</span>] }))} />}
      <Modal open={!!found?.loan} title="Return a book" onClose={() => setFound(null)}>{found?.loan && <ReturnCard key={found.loan.id} found={found} desk={desk} done={() => setFound(null)} />}</Modal>
    </div>
  );
}

// ═════════════ return desk ═════════════
export function ReturnDesk() {
  const find = useFind();
  const examples = useExamples();
  const desk = useDesk(examples.reload);
  const [code, setCode] = useState(find); const [found, setFound] = useState<Found | null>(null);
  const search = (text: string) => { setCode(text); void desk.say(async () => { setFound(null); setFound(await findCopy(text)); return ""; }); };
  return (
    <div>
      <Head title="Return Desk" subtitle="Scan the book being returned. Late days and any fine are worked out on the spot." />
      <StepStrip active="returns" />
      <Done text={desk.done} />
      <ErrorBanner message={examples.error || (found?.loan ? "" : desk.error)} />
      <DeskCard title="Return desk" sub={examples.data ? day(examples.data.date) : undefined}>
        <ScanBox label="Book barcode or accession number" placeholder="Scan barcode or type accession no." value={code} onChange={setCode} onFind={() => search(code)} busy={desk.busy} />
        <Tries items={(examples.data?.books ?? []).map((b) => ({ key: b.acc_no, label: `${b.acc_no} · ${b.title}` }))} pick={search} />
        {found?.loan && <ReturnCard key={found.loan.id} found={found} desk={desk} done={() => { setFound(null); setCode(""); }} />}
        {found && !found.loan && <p className={note}>{found.book.title} (Acc. {found.copy.accession_no}) is not out. It is marked {found.copy.status.toLowerCase()}.</p>}
      </DeskCard>
    </div>
  );
}

// ═════════════ overdue ═════════════
interface Late { id: string; acc_no: string; book: string; member: string; group: string; code: string; due_on: string; days_late: number; fine: number; contact: { name: string; phone: string } }
interface Reminded { reminded: number; staff: number; staff_missed: number; staff_skipped: number; already: number; no_parent: number; texted: number }
const remindedText = (r: Reminded) => [
  `${r.reminded} parent${r.reminded === 1 ? "" : "s"} and ${r.staff} staff member${r.staff === 1 ? "" : "s"} reminded${r.texted ? `, ${r.texted} texts queued` : ""}.`,
  r.already ? `${r.already} already reminded today.` : "", r.no_parent ? `${r.no_parent} have no parent on record.` : "",
  r.staff_missed ? `${r.staff_missed} staff could not be reached (texts are not set up): tell them directly.` : "",
  r.staff_skipped ? `Staff reminders need a database update (migration 129).` : "",
].filter(Boolean).join(" ");
export function Overdue() {
  const find = useFind();
  const { data, error, loading, reload } = useLoad(() => schoolFetch<{ items: Late[] }>(`${L}/overdue`), []);
  const desk = useDesk(reload);
  const items = data?.items ?? [];
  const remind = (ids?: string[]) => void desk.say(async () => remindedText(await post<Reminded>(`${L}/reminders`, { kind: "overdue", ...(ids ? { issue_ids: ids } : {}) })));
  return (
    <div data-report>
      <Head title="Overdue" subtitle="Overdue books with the fine building up. Reminders go to students' parents and to staff directly." action={<button type="button" className={redBtn} disabled={desk.busy || !items.length} onClick={() => remind()}>Send reminders ({items.length})</button>} />
      <StepStrip active="returns" />
      <Done text={desk.done} />
      <ErrorBanner message={error || desk.error} />
      <Loading on={loading && !data} />
      {data && <Table initialSearch={find} title="Overdue" noun="books" exportName="library-overdue" empty="No books are overdue." head={["Book", "Member", "Due", "Days late", "Fine so far", "Contact", ""]}
        rows={items.map((l) => ({ key: l.id, find: `${l.acc_no} ${l.book} ${l.member} ${l.group} ${l.contact.name}`, out: [`${l.book} ${l.acc_no}`, l.member, day(l.due_on), l.days_late, l.fine, `${l.contact.name} ${l.contact.phone}`.trim()], cells: [<span key="b">{l.book} <span className="text-slate-500">{l.acc_no}</span></span>, who(l), day(l.due_on), <b key="d" className="text-[#ac2c28]">{l.days_late}</b>, inr(l.fine), l.contact.name || l.contact.phone ? name(l.contact.name || "—", l.contact.phone) : "—", <button key="r" type="button" className={pill} disabled={desk.busy} onClick={() => remind([l.id])}>Remind</button>] }))} />}
    </div>
  );
}

export function ReturnHistory() {
  const find = useFind();
  const { data, error, loading } = useLoad(() => schoolFetch<{ items: Loan[] }>(`${L}/returns`), []);
  return (
    <div data-report>
      <Head title="Return History" subtitle="Returned books, newest first." />
      <StepStrip active="returns" />
      <ErrorBanner message={error} />
      <Loading on={loading && !data} />
      {data && <Table initialSearch={find} title="Returns" noun="returns" exportName="library-returns" empty="No books have been returned yet." head={["Returned", "Book", "Member", "Issued", "Result", "Condition"]}
        rows={data.items.map((l) => ({ key: l.id, find: `${l.acc_no} ${l.book} ${l.member} ${l.group} ${l.code}`, out: [day(l.returned_on), `${l.book} ${l.acc_no}`, l.member, day(l.issued_on), l.days_late ? `Late ${l.days_late} days` : "On time", l.condition], cells: [day(l.returned_on), <span key="b">{l.book} <span className="text-slate-500">{l.acc_no}</span></span>, who(l), day(l.issued_on), l.days_late ? <span key="r"><Status s="Late" /> <span className="text-[12px] text-slate-500">{l.days_late} day{l.days_late === 1 ? "" : "s"}</span></span> : <Status key="r" s="On time" />, <Status key="c" s={l.condition || "Good"} />] }))} />}
    </div>
  );
}
